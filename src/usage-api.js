import { createRequire } from 'node:module'
import { PulseError } from './errors.js'

const require = createRequire(import.meta.url)
const packageJson = require('../package.json')

export const USER_AGENT = `${packageJson.name}/${packageJson.version}`
export const WINDOW_KEYS = Object.freeze(['rolling', 'weekly', 'monthly'])

function invalidResponse() {
  return new PulseError(
    'invalid-response',
    'The usage service returned a response this plugin does not understand.',
  )
}

function normalizeWindow(value) {
  if (value === null || typeof value !== 'object') throw invalidResponse()
  const percent = value.percent
  if (typeof percent !== 'number' || !Number.isFinite(percent) || percent < 0) throw invalidResponse()
  const resetsAtMs = typeof value.resetsAt === 'string' ? Date.parse(value.resetsAt) : Number.NaN
  if (!Number.isFinite(resetsAtMs)) throw invalidResponse()
  const status = typeof value.status === 'string' && value.status.trim() !== ''
    ? value.status.trim().toLowerCase()
    : 'unknown'
  return {
    percent,
    status,
    resetsAt: new Date(resetsAtMs).toISOString(),
    resetsAtMs,
  }
}

/**
 * Validate and detach the three quota windows from the upstream envelope.
 * Accepts the documented `{ usage: { rolling, weekly, monthly } }` shape only.
 */
export function normalizeUsagePayload(raw, fetchedAt = Date.now()) {
  if (raw === null || typeof raw !== 'object') throw invalidResponse()
  const usage = raw.usage
  if (usage === null || typeof usage !== 'object') throw invalidResponse()
  const windows = {}
  for (const key of WINDOW_KEYS) {
    windows[key] = normalizeWindow(usage[key])
  }
  return { fetchedAt, windows }
}

/**
 * Call the official OpenCode Go usage endpoint with the resolved API key.
 * The key exists only in this request's Authorization header.
 */
export async function fetchUsage({
  apiKey,
  endpoint,
  timeoutMs,
  fetchImpl = globalThis.fetch,
  now = Date.now,
  signal,
}) {
  if (typeof fetchImpl !== 'function') {
    throw new PulseError('network', 'No HTTP client is available for the usage request.')
  }
  const timeoutSignal = AbortSignal.timeout(timeoutMs)
  const requestSignal = signal === undefined ? timeoutSignal : AbortSignal.any([signal, timeoutSignal])
  let response
  try {
    response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'User-Agent': USER_AGENT,
      },
      signal: requestSignal,
      redirect: 'error',
    })
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new PulseError('timeout', 'The usage service did not answer in time.')
    }
    throw new PulseError('network', 'The usage service could not be reached.')
  }
  if (!response.ok) {
    if (response.status === 401) {
      throw new PulseError('unauthorized', 'The usage service rejected the API key.')
    }
    if (response.status === 403) {
      throw new PulseError(
        'subscription-required',
        'This API key is not covered by an active OpenCode Go subscription.',
      )
    }
    if (response.status === 429) {
      throw new PulseError('rate-limited', 'The usage service is temporarily rate limiting reads.')
    }
    if (response.status >= 500) {
      throw new PulseError('upstream-unavailable', 'The usage service is temporarily unavailable.')
    }
    throw new PulseError('http-error', `The usage service answered with HTTP ${response.status}.`)
  }
  let raw
  try {
    raw = await response.json()
  } catch (error) {
    if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
      throw new PulseError('timeout', 'The usage service did not answer in time.')
    }
    throw invalidResponse()
  }
  return normalizeUsagePayload(raw, now())
}
