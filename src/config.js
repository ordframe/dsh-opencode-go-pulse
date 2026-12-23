import os from 'node:os'
import path from 'node:path'

export const PLUGIN_ID = 'opencode-go-pulse'
export const ROUTE_PATH = '/api/opencode-go-pulse/usage'

export const DEFAULTS = Object.freeze({
  endpoint: 'https://opencode.ai/inference/go/v1/usage',
  apiKeyEnv: 'OPENCODE_GO_API_KEY',
  timeoutMs: 15_000,
  cacheTtlMs: 60_000,
  pollIntervalMs: 60_000,
  historyDays: 45,
  maxHistoryPoints: 5_000,
  heartbeatMs: 10 * 60_000,
  warnPercent: 75,
  criticalPercent: 90,
})

function boundedNumber(value, fallback, min, max) {
  const number = typeof value === 'number' ? value : Number.NaN
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, Math.round(number)))
}

function nonEmptyString(value, fallback) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback
}

function validEndpoint(value, fallback) {
  if (typeof value !== 'string' || value.trim() === '') return fallback
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : fallback
  } catch {
    return fallback
  }
}

function defaultDataDir(env) {
  if (typeof env.DSH_HOME === 'string' && env.DSH_HOME.trim() !== '') {
    return path.join(env.DSH_HOME, 'storages', PLUGIN_ID)
  }
  return path.join(os.homedir(), '.dsh', 'storages', PLUGIN_ID)
}

/**
 * Resolve the row's optional config. Numeric tunables are clamped so a typo
 * cannot turn the poller or history file into an unbounded resource.
 */
export function resolveConfig(input = {}, env = process.env) {
  const config = input !== null && typeof input === 'object' ? input : {}
  const warnPercent = boundedNumber(config.warnPercent, DEFAULTS.warnPercent, 1, 98)
  const criticalPercent = boundedNumber(
    config.criticalPercent,
    DEFAULTS.criticalPercent,
    warnPercent + 1,
    100,
  )
  const dataDir = typeof config.dataDir === 'string' && config.dataDir.trim() !== ''
    ? path.resolve(config.dataDir.trim())
    : defaultDataDir(env)
  return {
    endpoint: validEndpoint(config.endpoint, DEFAULTS.endpoint),
    apiKeyEnv: nonEmptyString(config.apiKeyEnv, DEFAULTS.apiKeyEnv),
    timeoutMs: boundedNumber(config.timeoutMs, DEFAULTS.timeoutMs, 1_000, 60_000),
    cacheTtlMs: boundedNumber(config.cacheTtlMs, DEFAULTS.cacheTtlMs, 1_000, 3_600_000),
    pollIntervalMs: boundedNumber(config.pollIntervalMs, DEFAULTS.pollIntervalMs, 15_000, 3_600_000),
    historyDays: boundedNumber(config.historyDays, DEFAULTS.historyDays, 1, 365),
    maxHistoryPoints: DEFAULTS.maxHistoryPoints,
    heartbeatMs: DEFAULTS.heartbeatMs,
    warnPercent,
    criticalPercent,
    dataDir,
  }
}
