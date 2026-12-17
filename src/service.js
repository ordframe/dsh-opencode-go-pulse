import path from 'node:path'
import { PulseError, toPublicError } from './errors.js'
import { accountFingerprint, analyzeSeries, HistoryStore } from './history.js'
import { fetchUsage, WINDOW_KEYS } from './usage-api.js'

function emptySeries() {
  return { rolling: [], weekly: [], monthly: [] }
}

/**
 * Host-side owner of the credential lookup, the short-lived response cache,
 * and the local observation history. Nothing in the returned payload contains
 * the API key or the account fingerprint.
 */
export class PulseService {
  constructor({ config, resolveKey, fetchImpl = globalThis.fetch, now = Date.now, history, logger }) {
    this.config = config
    this.resolveKey = resolveKey
    this.fetchImpl = fetchImpl
    this.now = now
    this.logger = logger
    this.history = history ?? new HistoryStore({
      filePath: path.join(config.dataDir, 'history.json'),
      now,
      retentionDays: config.historyDays,
      maxPoints: config.maxHistoryPoints,
      heartbeatMs: config.heartbeatMs,
      onError: () => this.log('warn', 'local history could not be saved'),
    })
    this.account = null
    this.lastPayload = null
    this.inflight = null
    this.abort = undefined
    this.disposed = false
  }

  log(level, message) {
    try {
      const sink = this.logger?.[level]
      if (typeof sink === 'function') sink.call(this.logger, `opencode-go-pulse: ${message}`)
    } catch {
      // Logging is best-effort only.
    }
  }

  meta() {
    return {
      pollIntervalMs: this.config.pollIntervalMs,
      cacheTtlMs: this.config.cacheTtlMs,
      historyDays: this.config.historyDays,
      warnPercent: this.config.warnPercent,
      criticalPercent: this.config.criticalPercent,
    }
  }

  clearMemory() {
    this.abort?.abort()
    this.abort = undefined
    this.inflight = null
    this.account = null
    this.lastPayload = null
  }

  dispose() {
    this.disposed = true
    this.abort?.abort()
    this.abort = undefined
    this.inflight = null
  }

  failure(publicError, includeLastGood = true) {
    const lastGood = includeLastGood && this.lastPayload !== null
      ? { ...this.lastPayload, source: 'stale' }
      : null
    return { ok: false, error: publicError, meta: this.meta(), lastGood }
  }

  buildPayload(snapshot, series, source) {
    const windows = {}
    for (const key of WINDOW_KEYS) {
      const window = snapshot.windows[key]
      const points = (series[key] ?? []).map(([time, percent]) => [time, percent])
      windows[key] = {
        percent: window.percent,
        status: window.status,
        resetsAt: window.resetsAt,
        resetsAtMs: window.resetsAtMs,
        trend: analyzeSeries(points),
        series: points,
      }
    }
    return { ok: true, fetchedAt: snapshot.fetchedAt, source, windows, meta: this.meta() }
  }

  async getUsage({ fresh = false } = {}) {
    if (this.disposed) {
      return this.failure({ code: 'unavailable', message: 'The tracker is shutting down.' }, false)
    }
    let resolved
    try {
      resolved = await this.resolveKey(this.config.apiKeyEnv)
    } catch {
      return this.failure({ code: 'credential-error', message: 'The stored credential could not be read.' }, false)
    }
    const key = typeof resolved?.value === 'string' ? resolved.value.trim() : ''
    if (key === '') {
      this.clearMemory()
      return this.failure({
        code: 'not-configured',
        message: `No API key is configured for ${this.config.apiKeyEnv}.`,
      }, false)
    }
    const account = accountFingerprint(key)
    if (this.account !== account) {
      this.clearMemory()
      this.account = account
    }
    const now = this.now()
    if (
      !fresh
      && this.lastPayload !== null
      && now - this.lastPayload.fetchedAt >= 0
      && now - this.lastPayload.fetchedAt < this.config.cacheTtlMs
    ) {
      return { ...this.lastPayload, source: 'cache' }
    }
    if (this.inflight !== null) return this.inflight

    const run = this.refresh(key, account).finally(() => {
      if (this.inflight === run) this.inflight = null
    })
    this.inflight = run
    return run
  }

  async refresh(key, account) {
    const controller = new AbortController()
    this.abort = controller
    try {
      const snapshot = await fetchUsage({
        apiKey: key,
        endpoint: this.config.endpoint,
        timeoutMs: this.config.timeoutMs,
        fetchImpl: this.fetchImpl,
        now: this.now,
        signal: controller.signal,
      })
      if (this.disposed || this.account !== account) {
        return this.failure({ code: 'unavailable', message: 'The tracker is shutting down.' }, false)
      }
      let series = emptySeries()
      try {
        series = await this.history.record(account, snapshot)
      } catch {
        this.log('warn', 'local history could not be recorded')
      }
      const payload = this.buildPayload(snapshot, series, 'live')
      this.lastPayload = payload
      return payload
    } catch (error) {
      if (this.disposed || this.account !== account) {
        return this.failure(toPublicError(error), false)
      }
      const failure = this.failure(toPublicError(error))
      this.log('warn', `usage request failed (${failure.error.code})`)
      return failure
    } finally {
      if (this.abort === controller) this.abort = undefined
    }
  }
}
