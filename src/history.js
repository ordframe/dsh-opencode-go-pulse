import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { WINDOW_KEYS } from './usage-api.js'

const HISTORY_VERSION = 1
const ACCOUNT_PATTERN = /^[a-f0-9]{16}$/
const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

/**
 * Stable, non-reversible account handle for local history. The key itself is
 * never written to disk; switching keys starts a fresh history.
 */
export function accountFingerprint(apiKey) {
  return createHash('sha256')
    .update('dsh-opencode-go-pulse\0')
    .update(apiKey)
    .digest('hex')
    .slice(0, 16)
}

function emptySeries() {
  return { rolling: [], weekly: [], monthly: [] }
}

function cloneSeries(series) {
  const copy = {}
  for (const key of WINDOW_KEYS) copy[key] = (series[key] ?? []).map(([time, percent]) => [time, percent])
  return copy
}

function cleanPoints(value) {
  if (!Array.isArray(value)) return []
  const points = []
  for (const item of value) {
    if (!Array.isArray(item) || item.length !== 2) continue
    const [time, percent] = item
    if (!Number.isFinite(time) || !Number.isFinite(percent) || time < 0 || percent < 0) continue
    if (points.length > 0 && time <= points[points.length - 1][0]) {
      // Keep the newest reading at an identical timestamp.
      if (time === points[points.length - 1][0]) points[points.length - 1] = [time, percent]
      continue
    }
    points.push([time, percent])
  }
  return points
}

function validStoredState(raw) {
  if (raw === null || typeof raw !== 'object') return null
  if (raw.version !== HISTORY_VERSION || !ACCOUNT_PATTERN.test(raw.account)) return null
  if (raw.series === null || typeof raw.series !== 'object') return null
  const series = {}
  for (const key of WINDOW_KEYS) series[key] = cleanPoints(raw.series[key])
  return {
    version: HISTORY_VERSION,
    account: raw.account,
    updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
    series,
  }
}

/**
 * Summarize the current monotonic run of one series. This reports what was
 * actually observed locally; it deliberately makes no exhaustion forecast.
 */
export function analyzeSeries(input) {
  const points = cleanPoints(input)
  if (points.length === 0) {
    return { state: 'insufficient', delta: 0, spanMs: 0, ratePerHour: null, samples: 0 }
  }
  // A drop means the quota window rolled over. Only the newest run is relevant.
  let start = points.length - 1
  while (start > 0 && points[start][1] >= points[start - 1][1]) start -= 1
  const cycle = points.slice(start)
  const first = cycle[0]
  const last = cycle[cycle.length - 1]
  const spanMs = last[0] - first[0]
  if (cycle.length < 2 || spanMs <= 0) {
    return { state: 'insufficient', delta: 0, spanMs: 0, ratePerHour: null, samples: cycle.length }
  }
  const delta = last[1] - first[1]
  if (delta <= 0) {
    return { state: 'flat', delta: 0, spanMs, ratePerHour: 0, samples: cycle.length }
  }
  return {
    state: 'rising',
    delta,
    spanMs,
    ratePerHour: delta / (spanMs / HOUR_MS),
    samples: cycle.length,
  }
}

/**
 * Small append-only observation log under the plugin's own storage folder.
 * A point is stored when a window's percent changes, plus an unchanged
 * heartbeat every ten minutes so flat periods still have a visible trend.
 */
export class HistoryStore {
  constructor({
    filePath,
    now = Date.now,
    retentionDays = 45,
    maxPoints = 5_000,
    heartbeatMs = 10 * 60_000,
    onError,
  }) {
    this.filePath = filePath
    this.now = now
    this.retentionMs = retentionDays * DAY_MS
    this.maxPoints = maxPoints
    this.heartbeatMs = heartbeatMs
    this.onError = onError
    this.loaded = false
    this.state = null
    this.account = null
    this.writeChain = Promise.resolve()
    this.writeSequence = 0
  }

  async load() {
    if (this.loaded) return
    this.loaded = true
    try {
      const text = await readFile(this.filePath, 'utf8')
      this.state = validStoredState(JSON.parse(text))
      this.account = this.state?.account ?? null
    } catch {
      // Missing, unreadable, or malformed local history is not an error for
      // live usage; it simply starts a new observation log.
      this.state = null
      this.account = null
    }
  }

  async record(account, usage) {
    await this.load()
    const time = Number.isFinite(usage.fetchedAt) ? usage.fetchedAt : this.now()
    if (this.state === null || this.account !== account) {
      this.account = account
      this.state = {
        version: HISTORY_VERSION,
        account,
        updatedAt: time,
        series: emptySeries(),
      }
    }
    const state = this.state
    const cutoff = time - this.retentionMs
    for (const key of WINDOW_KEYS) {
      const rawPercent = usage.windows[key].percent
      const percent = Math.round(rawPercent * 100) / 100
      let points = state.series[key]
      const last = points[points.length - 1]
      if (last === undefined) {
        points.push([time, percent])
      } else if (time < last[0]) {
        // Ignore an out-of-order observation rather than corrupting the trend.
      } else if (time === last[0]) {
        if (percent < last[1]) points.splice(0, points.length, [time, percent])
        else points[points.length - 1] = [time, percent]
      } else if (percent < last[1]) {
        // The window rolled over; begin a fresh current-cycle curve.
        points.splice(0, points.length, [time, percent])
      } else if (percent > last[1] || time - last[0] >= this.heartbeatMs) {
        points.push([time, percent])
      }
      points = points.filter(([stamp]) => stamp >= cutoff).slice(-this.maxPoints)
      state.series[key] = points
    }
    state.updatedAt = time
    await this.persist(state)
    return cloneSeries(state.series)
  }

  async persist(state) {
    const text = JSON.stringify(state)
    const write = async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true, mode: 0o700 })
      const suffix = `${process.pid}-${this.writeSequence++}`
      const temporary = `${this.filePath}.${suffix}.tmp`
      await writeFile(temporary, text, { encoding: 'utf8', mode: 0o600 })
      await rename(temporary, this.filePath)
    }
    const run = this.writeChain.then(write)
    this.writeChain = run.catch(() => {})
    try {
      await run
    } catch (error) {
      try {
        this.onError?.(error)
      } catch {
        // A diagnostics callback must not break live usage.
      }
    }
  }
}
