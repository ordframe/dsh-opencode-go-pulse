import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { PulseError } from '../src/errors.js'
import { fetchUsage, normalizeUsagePayload, USER_AGENT } from '../src/usage-api.js'

const PACKAGE = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))

const SAMPLE = {
  usage: {
    rolling: { status: 'ok', percent: 2, resetsAt: '2026-12-18T01:24:07.000Z' },
    weekly: { status: 'ok', percent: 1, resetsAt: '2026-12-21T00:00:00.000Z' },
    monthly: { status: 'ok', percent: 0, resetsAt: '2027-01-17T20:19:08.000Z' },
  },
}

test('normalizeUsagePayload keeps the three windows and parses reset times', () => {
  const result = normalizeUsagePayload(SAMPLE, 1234)
  assert.equal(result.fetchedAt, 1234)
  assert.equal(result.windows.rolling.percent, 2)
  assert.equal(result.windows.weekly.percent, 1)
  assert.equal(result.windows.monthly.percent, 0)
  assert.equal(result.windows.rolling.status, 'ok')
  assert.equal(result.windows.rolling.resetsAtMs, Date.parse('2026-12-18T01:24:07.000Z'))
  assert.equal(result.windows.weekly.resetsAt, '2026-12-21T00:00:00.000Z')
})

test('normalizeUsagePayload tolerates a missing status but rejects malformed windows', () => {
  const raw = structuredClone(SAMPLE)
  delete raw.usage.rolling.status
  assert.equal(normalizeUsagePayload(raw).windows.rolling.status, 'unknown')

  const cases = [
    null,
    {},
    { usage: null },
    { usage: { ...SAMPLE.usage, rolling: null } },
    { usage: { ...SAMPLE.usage, weekly: { status: 'ok', percent: '3', resetsAt: '2026-12-21T00:00:00Z' } } },
    { usage: { ...SAMPLE.usage, monthly: { status: 'ok', percent: -1, resetsAt: '2026-12-21T00:00:00Z' } } },
    { usage: { ...SAMPLE.usage, monthly: { status: 'ok', percent: 3, resetsAt: 'not-a-date' } } },
    { usage: { rolling: SAMPLE.usage.rolling, weekly: SAMPLE.usage.weekly } },
  ]
  for (const value of cases) {
    assert.throws(() => normalizeUsagePayload(value), error => {
      assert.ok(error instanceof PulseError)
      assert.equal(error.code, 'invalid-response')
      return true
    })
  }
})

test('fetchUsage sends the key only in the Authorization header and returns normalized usage', async () => {
  let seen
  const fetchImpl = async (url, init) => {
    seen = { url, init }
    return { ok: true, status: 200, json: async () => SAMPLE }
  }
  const result = await fetchUsage({
    apiKey: 'oc_secret_for_test',
    endpoint: 'https://example.test/usage',
    timeoutMs: 5_000,
    fetchImpl,
    now: () => 9876,
  })
  assert.equal(seen.url, 'https://example.test/usage')
  assert.equal(seen.init.method, 'GET')
  assert.equal(seen.init.redirect, 'error')
  assert.equal(seen.init.headers.Authorization, 'Bearer oc_secret_for_test')
  assert.equal(seen.init.headers.Accept, 'application/json')
  assert.equal(seen.init.headers['User-Agent'], USER_AGENT)
  assert.ok(seen.init.signal instanceof AbortSignal)
  assert.equal(result.fetchedAt, 9876)
})

test('USER_AGENT is derived from the package name and version', () => {
  assert.equal(USER_AGENT, `${PACKAGE.name}/${PACKAGE.version}`)
  assert.notEqual(USER_AGENT, `${PACKAGE.name}/0.1.0`)
})

test('fetchUsage maps upstream statuses to stable codes without leaking the key', async () => {
  const expectations = [
    [401, 'unauthorized', /rejected/i],
    [403, 'subscription-required', /subscription/i],
    [429, 'rate-limited', /rate limit/i],
    [500, 'upstream-unavailable', /unavailable/i],
    [503, 'upstream-unavailable', /unavailable/i],
    [418, 'http-error', /418/],
  ]
  const messages = new Map()
  for (const [status, code, pattern] of expectations) {
    await assert.rejects(
      fetchUsage({
        apiKey: 'oc_do_not_leak',
        endpoint: 'https://example.test/usage',
        timeoutMs: 5_000,
        fetchImpl: async () => ({
          ok: false,
          status,
          json: async () => ({ error: { message: 'upstream-body-must-not-forward' } }),
        }),
      }),
      error => {
        assert.ok(error instanceof PulseError)
        assert.equal(error.code, code)
        assert.match(error.message, pattern)
        assert.equal(error.message.includes('oc_do_not_leak'), false)
        assert.equal(error.message.includes('upstream-body-must-not-forward'), false)
        messages.set(status, error.message)
        return true
      },
    )
  }
  assert.notEqual(messages.get(401), messages.get(403))
})

test('fetchUsage classifies transport, timeout, and malformed JSON failures', async () => {
  await assert.rejects(
    fetchUsage({
      apiKey: 'k', endpoint: 'https://example.test', timeoutMs: 1000,
      fetchImpl: async () => { throw new TypeError('fetch failed') },
    }),
    error => error.code === 'network',
  )
  await assert.rejects(
    fetchUsage({
      apiKey: 'k', endpoint: 'https://example.test', timeoutMs: 1000,
      fetchImpl: async () => { throw new DOMException('timed out', 'TimeoutError') },
    }),
    error => error.code === 'timeout',
  )
  await assert.rejects(
    fetchUsage({
      apiKey: 'k', endpoint: 'https://example.test', timeoutMs: 1000,
      fetchImpl: async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad') } }),
    }),
    error => error.code === 'invalid-response',
  )
})
