import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { resolveConfig } from '../src/config.js'
import { accountFingerprint } from '../src/history.js'
import { PulseService } from '../src/service.js'

const BASE = Date.parse('2026-12-17T20:00:00.000Z')

function upstream(rolling = 2, weekly = 1, monthly = 0) {
  return {
    usage: {
      rolling: { status: 'ok', percent: rolling, resetsAt: '2026-12-18T01:24:07.000Z' },
      weekly: { status: 'ok', percent: weekly, resetsAt: '2026-12-21T00:00:00.000Z' },
      monthly: { status: 'ok', percent: monthly, resetsAt: '2027-01-17T20:19:08.000Z' },
    },
  }
}

function okResponse(payload) {
  return { ok: true, status: 200, json: async () => payload }
}

async function withService(run, overrides = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ogp-service-'))
  const clock = { value: BASE }
  let key = 'oc_live_test_key'
  const calls = []
  let responder = async () => okResponse(upstream())
  const config = resolveConfig({
    dataDir: dir,
    cacheTtlMs: 60_000,
    pollIntervalMs: 30_000,
    timeoutMs: 5_000,
    endpoint: 'https://example.test/usage',
  }, {})
  const service = new PulseService({
    config,
    now: () => clock.value,
    resolveKey: overrides.resolveKey ?? (async () => key === '' ? undefined : { value: key, source: 'test' }),
    fetchImpl: async (url, init) => {
      calls.push({ url, init, time: clock.value })
      return responder(url, init)
    },
    history: overrides.history,
    logger: overrides.logger,
  })
  try {
    await run({
      dir, clock, calls, service,
      setKey: value => { key = value },
      setResponder: value => { responder = value },
    })
  } finally {
    service.dispose()
    await rm(dir, { recursive: true, force: true })
  }
}

test('PulseService returns live usage, hides the key, caches, and bypasses with fresh', async () => {
  await withService(async ({ clock, calls, service, dir }) => {
    const first = await service.getUsage()
    assert.equal(first.ok, true)
    assert.equal(first.source, 'live')
    assert.equal(first.fetchedAt, BASE)
    assert.equal(first.windows.rolling.percent, 2)
    assert.equal(first.windows.rolling.trend.state, 'insufficient')
    assert.deepEqual(first.windows.rolling.series, [[BASE, 2]])
    assert.equal(first.meta.pollIntervalMs, 30_000)
    assert.equal(calls.length, 1)

    const serialized = JSON.stringify(first)
    assert.equal(serialized.includes('oc_live_test_key'), false)
    assert.equal(serialized.includes(accountFingerprint('oc_live_test_key')), false)

    clock.value += 30_000
    const cached = await service.getUsage()
    assert.equal(cached.source, 'cache')
    assert.equal(calls.length, 1)

    // Ten minutes in, a fresh read records the unchanged heartbeat anchor.
    clock.value = BASE + 600_000
    const fresh = await service.getUsage({ fresh: true })
    assert.equal(fresh.source, 'live')
    assert.equal(calls.length, 2)
    assert.deepEqual(fresh.windows.rolling.series, [[BASE, 2], [BASE + 600_000, 2]])
    assert.equal(fresh.windows.rolling.trend.state, 'flat')

    clock.value = BASE + 661_000
    const next = await service.getUsage()
    assert.equal(next.source, 'live')
    assert.equal(calls.length, 3)
    const stored = JSON.parse(await readFile(path.join(dir, 'history.json'), 'utf8'))
    assert.equal(stored.account, accountFingerprint('oc_live_test_key'))
    assert.equal(JSON.stringify(stored).includes('oc_live_test_key'), false)
  })
})

test('PulseService explains a missing key without calling upstream', async () => {
  await withService(async ({ calls, service }) => {
    const result = await service.getUsage()
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'not-configured')
    assert.equal(result.lastGood, null)
    assert.equal(calls.length, 0)
  }, { resolveKey: async () => undefined })
})

test('PulseService reports upstream failures and keeps the last good reading', async () => {
  await withService(async ({ clock, calls, service, setResponder }) => {
    setResponder(async () => ({ ok: false, status: 401 }))
    const failed = await service.getUsage()
    assert.equal(failed.ok, false)
    assert.equal(failed.error.code, 'unauthorized')
    assert.equal(failed.lastGood, null)
    assert.equal(failed.meta.pollIntervalMs, 30_000)
    assert.equal(JSON.stringify(failed).includes('oc_live_test_key'), false)

    setResponder(async () => ({ ok: false, status: 403 }))
    const notCovered = await service.getUsage()
    assert.equal(notCovered.ok, false)
    assert.equal(notCovered.error.code, 'subscription-required')
    assert.notEqual(notCovered.error.message, failed.error.message)
    assert.equal(JSON.stringify(notCovered).includes('oc_live_test_key'), false)

    setResponder(async () => okResponse(upstream(7, 2, 1)))
    const good = await service.getUsage()
    assert.equal(good.ok, true)
    assert.equal(good.windows.rolling.percent, 7)

    clock.value += 120_000
    setResponder(async () => { throw new TypeError('socket closed') })
    const stale = await service.getUsage({ fresh: true })
    assert.equal(stale.ok, false)
    assert.equal(stale.error.code, 'network')
    assert.equal(stale.lastGood.source, 'stale')
    assert.equal(stale.lastGood.fetchedAt, BASE)
    assert.equal(stale.lastGood.windows.rolling.percent, 7)
    assert.equal(calls.length, 4)

    clock.value += 1_000
    setResponder(async () => ({ ok: false, status: 429 }))
    const limited = await service.getUsage({ fresh: true })
    assert.equal(limited.error.code, 'rate-limited')
  })
})

test('PulseService invalidates memory and local history when the key changes', async () => {
  await withService(async ({ clock, calls, service, setKey, dir }) => {
    await service.getUsage()
    clock.value += 10_000
    setKey('oc_other_test_key')
    const rotated = await service.getUsage()
    assert.equal(rotated.ok, true)
    assert.equal(rotated.source, 'live')
    assert.equal(calls.length, 2)
    assert.deepEqual(rotated.windows.rolling.series, [[BASE + 10_000, 2]])
    const stored = JSON.parse(await readFile(path.join(dir, 'history.json'), 'utf8'))
    assert.equal(stored.account, accountFingerprint('oc_other_test_key'))

    setKey('')
    const missing = await service.getUsage()
    assert.equal(missing.error.code, 'not-configured')
    assert.equal(missing.lastGood, null)
    setKey('oc_other_test_key')
    const back = await service.getUsage()
    assert.equal(back.source, 'live')
    assert.equal(calls.length, 3)
  })
})

test('PulseService deduplicates concurrent reads', async () => {
  let release
  const gate = new Promise(resolve => { release = resolve })
  let calls = 0
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ogp-inflight-'))
  const service = new PulseService({
    config: resolveConfig({ dataDir: dir, endpoint: 'https://example.test/usage' }, {}),
    now: () => BASE,
    resolveKey: async () => ({ value: 'oc_key' }),
    fetchImpl: async () => {
      calls += 1
      await gate
      return okResponse(upstream())
    },
  })
  try {
    const first = service.getUsage()
    const second = service.getUsage({ fresh: true })
    release()
    const [a, b] = await Promise.all([first, second])
    assert.equal(calls, 1)
    assert.equal(a.ok, true)
    assert.equal(b.ok, true)
    assert.equal(a.fetchedAt, b.fetchedAt)
  } finally {
    service.dispose()
    await rm(dir, { recursive: true, force: true })
  }
})

test('PulseService still serves live usage when local history cannot be recorded', async () => {
  await withService(async ({ service }) => {
    const result = await service.getUsage()
    assert.equal(result.ok, true)
    assert.equal(result.windows.rolling.percent, 2)
    assert.deepEqual(result.windows.rolling.series, [])
  }, { history: { record: async () => { throw new Error('disk full') } } })
})

test('PulseService stops answering after dispose', async () => {
  await withService(async ({ service }) => {
    service.dispose()
    const result = await service.getUsage()
    assert.equal(result.ok, false)
    assert.equal(result.error.code, 'unavailable')
  })
})
