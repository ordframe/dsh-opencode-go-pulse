import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  accountFingerprint,
  analyzeSeries,
  HistoryStore,
} from '../src/history.js'

const BASE = Date.parse('2026-12-17T20:00:00.000Z')

function usage(time, rolling, weekly, monthly) {
  return {
    fetchedAt: time,
    windows: {
      rolling: { percent: rolling, status: 'ok', resetsAt: '', resetsAtMs: 0 },
      weekly: { percent: weekly, status: 'ok', resetsAt: '', resetsAtMs: 0 },
      monthly: { percent: monthly, status: 'ok', resetsAt: '', resetsAtMs: 0 },
    },
  }
}

async function withTempDir(run) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ogp-test-'))
  try {
    await run(dir)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('accountFingerprint is stable, short, and never contains the key', () => {
  const a = accountFingerprint('oc_first_secret')
  const b = accountFingerprint('oc_second_secret')
  assert.match(a, /^[a-f0-9]{16}$/)
  assert.equal(a, accountFingerprint('oc_first_secret'))
  assert.notEqual(a, b)
  assert.equal(a.includes('oc_first_secret'), false)
})

test('analyzeSeries distinguishes empty, baseline, flat, and rising runs', () => {
  assert.equal(analyzeSeries([]).state, 'insufficient')
  assert.equal(analyzeSeries([[1000, 2]]).state, 'insufficient')

  const flat = analyzeSeries([[1000, 2], [601_000, 2]])
  assert.equal(flat.state, 'flat')
  assert.equal(flat.delta, 0)
  assert.equal(flat.ratePerHour, 0)
  assert.equal(flat.spanMs, 600_000)

  const rising = analyzeSeries([[1000, 1], [601_000, 1], [1_201_000, 3]])
  assert.equal(rising.state, 'rising')
  assert.equal(rising.delta, 2)
  assert.equal(rising.spanMs, 1_200_000)
  assert.equal(rising.ratePerHour, 6)
  assert.equal(rising.samples, 3)
})

test('analyzeSeries only uses the current run after a quota rollover', () => {
  const trend = analyzeSeries([[0, 8], [1000, 9], [2000, 0], [3000, 0], [4000, 1]])
  assert.equal(trend.state, 'rising')
  assert.equal(trend.delta, 1)
  assert.equal(trend.spanMs, 2000)
  assert.equal(trend.samples, 3)
  assert.equal(trend.ratePerHour, 1800)
})

test('HistoryStore records changes, unchanged heartbeats, and resets', async () => {
  await withTempDir(async dir => {
    const filePath = path.join(dir, 'nested', 'history.json')
    const store = new HistoryStore({ filePath, heartbeatMs: 600_000, retentionDays: 45 })
    const account = accountFingerprint('oc_secret_value')

    let series = await store.record(account, usage(BASE, 2, 1, 0))
    assert.deepEqual(series.rolling, [[BASE, 2]])
    assert.deepEqual(series.weekly, [[BASE, 1]])

    // No change one minute later: no point yet.
    series = await store.record(account, usage(BASE + 60_000, 2, 1, 0))
    assert.equal(series.rolling.length, 1)

    // Unchanged heartbeat at ten minutes adds a flat anchor.
    series = await store.record(account, usage(BASE + 600_000, 2, 1, 0))
    assert.deepEqual(series.rolling, [[BASE, 2], [BASE + 600_000, 2]])
    assert.equal(analyzeSeries(series.rolling).state, 'flat')

    // A changed reading is stored immediately.
    series = await store.record(account, usage(BASE + 660_000, 3, 1, 0))
    assert.deepEqual(series.rolling, [[BASE, 2], [BASE + 600_000, 2], [BASE + 660_000, 3]])
    assert.equal(analyzeSeries(series.rolling).state, 'rising')
    assert.equal(series.weekly.length, 2)

    // A lower reading starts a fresh curve for that window only.
    series = await store.record(account, usage(BASE + 720_000, 0, 1, 0))
    assert.deepEqual(series.rolling, [[BASE + 720_000, 0]])
    assert.equal(series.weekly.length, 2)

    const text = await readFile(filePath, 'utf8')
    assert.equal(text.includes('oc_secret_value'), false)
    const stored = JSON.parse(text)
    assert.equal(stored.version, 1)
    assert.equal(stored.account, account)
    assert.deepEqual(stored.series.rolling, [[BASE + 720_000, 0]])
  })
})

test('HistoryStore reloads its own file and starts fresh for another account', async () => {
  await withTempDir(async dir => {
    const filePath = path.join(dir, 'history.json')
    const accountA = accountFingerprint('oc_key_a')
    const accountB = accountFingerprint('oc_key_b')
    const first = new HistoryStore({ filePath })
    await first.record(accountA, usage(BASE, 4, 2, 0))
    await first.record(accountA, usage(BASE + 60_000, 5, 2, 0))

    const second = new HistoryStore({ filePath })
    const resumed = await second.record(accountA, usage(BASE + 120_000, 6, 2, 0))
    assert.deepEqual(resumed.rolling, [[BASE, 4], [BASE + 60_000, 5], [BASE + 120_000, 6]])

    const switched = await second.record(accountB, usage(BASE + 180_000, 1, 0, 0))
    assert.deepEqual(switched.rolling, [[BASE + 180_000, 1]])
    assert.deepEqual(switched.weekly, [[BASE + 180_000, 0]])
  })
})

test('HistoryStore tolerates corrupt history and enforces retention bounds', async () => {
  await withTempDir(async dir => {
    const filePath = path.join(dir, 'history.json')
    await writeFile(filePath, '{not valid json', 'utf8')
    const store = new HistoryStore({ filePath, retentionDays: 1, maxPoints: 3, heartbeatMs: 60_000 })
    const account = accountFingerprint('oc_key')
    let series = await store.record(account, usage(BASE, 0, 0, 0))
    assert.deepEqual(series.rolling, [[BASE, 0]])

    for (let index = 1; index <= 4; index += 1) {
      series = await store.record(account, usage(BASE + index * 3_600_000 * 8, index, 0, 0))
    }
    assert.ok(series.rolling.length <= 3)
    assert.deepEqual(series.rolling[series.rolling.length - 1], [BASE + 4 * 28_800_000, 4])
    const stored = JSON.parse(await readFile(filePath, 'utf8'))
    const oldest = stored.series.rolling[0][0]
    assert.ok(oldest >= stored.updatedAt - 86_400_000)
  })
})

test('HistoryStore reports persist failures without throwing into live usage', async () => {
  await withTempDir(async dir => {
    // The target path is a directory, so the atomic rename cannot succeed.
    const filePath = path.join(dir, 'occupied')
    const { mkdir } = await import('node:fs/promises')
    await mkdir(filePath)
    const errors = []
    const store = new HistoryStore({ filePath, onError: error => errors.push(error) })
    const account = accountFingerprint('oc_key')
    const series = await store.record(account, usage(BASE, 2, 1, 0))
    assert.deepEqual(series.rolling, [[BASE, 2]])
    assert.ok(errors.length >= 1)
  })
})
