import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

const ROLLING_RESET = '2026-12-18T01:24:07.000Z'
const WEEKLY_RESET = '2026-12-21T00:00:00.000Z'
const MONTHLY_RESET = '2027-01-17T20:19:08.000Z'
const ROLLING_RESET_MS = Date.parse(ROLLING_RESET)

function usage({ rolling = {}, weekly = {}, monthly = {}, meta = {} } = {}) {
  const makeWindow = (change, defaultReset) => {
    const resetsAt = change.resetsAt ?? defaultReset
    return {
      percent: change.percent ?? 0,
      status: change.status ?? 'ok',
      resetsAt,
      resetsAtMs: Date.parse(resetsAt),
      trend: { state: 'insufficient', delta: 0, spanMs: 0 },
      series: [],
    }
  }
  return {
    ok: true,
    source: 'live',
    fetchedAt: ROLLING_RESET_MS,
    windows: {
      rolling: makeWindow(rolling, ROLLING_RESET),
      weekly: makeWindow(weekly, WEEKLY_RESET),
      monthly: makeWindow(monthly, MONTHLY_RESET),
    },
    meta: {
      pollIntervalMs: 60_000,
      cacheTtlMs: 60_000,
      historyDays: 45,
      warnPercent: 75,
      criticalPercent: 90,
      ...meta,
    },
  }
}

function rollingEvent(kind, percent, resetsAt = ROLLING_RESET) {
  return { window: 'rolling', kind, percent, resetsAt, resetsAtMs: Date.parse(resetsAt) }
}

function plain(value) {
  return JSON.parse(JSON.stringify(value))
}

let enginePromise

// client.js is the hand-authored browser bundle and has no build step. Load
// its factory into a VM with stubbed React modules, then exercise the exported
// pure helpers and AlertEngine exactly as the browser runs them.
async function loadClient(globals = {}) {
  const source = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  let entry
  const context = {
    window: { __ModuleLoader__: { load(value) { entry = value } } },
  }
  for (const key of Object.keys(globals)) {
    if (key === 'window') continue
    Object.defineProperty(context, key, Object.getOwnPropertyDescriptor(globals, key))
  }
  vm.runInNewContext(source, context, { filename: 'client.js' })
  assert.ok(entry, 'client bundle registers with the module loader')
  const react = {
    createElement() {},
    Fragment: Symbol('Fragment'),
    useCallback() {},
    useEffect() {},
    useId() {},
    useMemo() {},
    useRef() {},
    useState() {},
  }
  return entry.factory(id => {
    if (id === 'react') return react
    if (id === 'react-dom') return {}
    throw new Error(`unexpected module request: ${id}`)
  })
}

async function loadAlertEngine() {
  if (enginePromise === undefined) {
    enginePromise = loadClient().then(exports => {
      assert.equal(typeof exports.AlertEngine, 'function')
      return exports.AlertEngine
    })
  }
  return enginePromise
}

function memoryStorage(initial = {}) {
  const items = new Map(Object.entries(initial))
  return {
    getItem(key) { return items.has(key) ? items.get(key) : null },
    setItem(key, value) { items.set(key, String(value)) },
    removeItem(key) { items.delete(key) },
  }
}

test('AlertEngine warns once per cycle and re-arms after falling below the warning threshold', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 82 } }))), [])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 86 } }))), [])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 74 } }))), [])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])
})

test('AlertEngine emits one critical alert per cycle and re-arms below the critical threshold', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 95 } }))), [rollingEvent('critical', 95)])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 96 } }))), [])
  // Falling below critical but staying above warning clears only the critical latch.
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 86 } }))), [])
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 95 } }))), [rollingEvent('critical', 95)])

  // The first observed reading above critical emits only the critical alert.
  const fresh = new AlertEngine()
  assert.deepEqual(plain(fresh.evaluate(usage({ rolling: { percent: 95 } }))), [rollingEvent('critical', 95)])
})

test('AlertEngine alerts on non-ok status as limit and shares the critical/limit budget', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  const limited = usage({ rolling: { percent: 10, status: 'rate-limited' } })
  assert.deepEqual(plain(engine.evaluate(limited)), [rollingEvent('limit', 10)])
  assert.deepEqual(plain(engine.evaluate(limited)), [])
  // A non-ok status shares the critical latch while it persists. The first
  // ok reading below the critical threshold re-arms it, so a later non-ok
  // report in the same cycle alerts again.
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 10, status: 'ok' } }))), [])
  assert.deepEqual(plain(engine.evaluate(limited)), [rollingEvent('limit', 10)])

  // A critical alert and a limit in the same cycle share one critical/limit slot.
  const shared = new AlertEngine()
  assert.deepEqual(plain(shared.evaluate(usage({ rolling: { percent: 95, status: 'ok' } }))), [rollingEvent('critical', 95)])
  assert.deepEqual(plain(shared.evaluate(usage({ rolling: { percent: 95, status: 'rate-limited' } }))), [])
})

test('AlertEngine ignores failed and stale payloads without consuming or resetting latches', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  const failed = {
    ok: false,
    error: { code: 'network' },
    meta: usage().meta,
    lastGood: { ...usage({ rolling: { percent: 96 } }), source: 'stale' },
  }
  const initial = JSON.stringify(engine.snapshot())
  assert.deepEqual(plain(engine.evaluate(failed)), [])
  assert.equal(JSON.stringify(engine.snapshot()), initial)
  const stale = { ...usage({ rolling: { percent: 96 } }), source: 'stale' }
  assert.deepEqual(plain(engine.evaluate(stale)), [])
  assert.equal(JSON.stringify(engine.snapshot()), initial)

  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])
  assert.deepEqual(plain(engine.evaluate(failed)), [])
  // The failed 96% lastGood did not consume the critical slot.
  assert.deepEqual(plain(engine.evaluate(usage({ rolling: { percent: 96 } }))), [rollingEvent('critical', 96)])

  // A successful cached reading is still a real reading.
  const cached = new AlertEngine()
  assert.deepEqual(
    plain(cached.evaluate({ ...usage({ rolling: { percent: 80 } }), source: 'cache' })),
    [rollingEvent('warn', 80)],
  )
})

test('AlertEngine persists cycles and latches so a reload does not re-alert', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  engine.evaluate(usage({ rolling: { percent: 80 } }))
  const saved = plain(engine.snapshot())
  assert.equal(saved.version, 1)
  assert.deepEqual(Object.keys(saved.windows.rolling).sort(), ['critical', 'cycle', 'warned'])
  assert.equal(saved.windows.rolling.cycle, ROLLING_RESET)

  const reloaded = new AlertEngine(saved)
  assert.deepEqual(plain(reloaded.evaluate(usage({ rolling: { percent: 85 } }))), [])
  assert.deepEqual(plain(reloaded.evaluate(usage({ rolling: { percent: 95 } }))), [rollingEvent('critical', 95)])

  // Corrupt or unknown-version state starts fresh instead of throwing.
  const corrupt = new AlertEngine({ version: 1, windows: { rolling: { cycle: 42, warned: 'yes', critical: null } } })
  assert.deepEqual(plain(corrupt.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])
  const wrongVersion = new AlertEngine({ version: 2, windows: saved.windows })
  assert.deepEqual(plain(wrongVersion.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])
})

test('AlertEngine treats a changed resetsAt as a new cycle for that window', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  engine.evaluate(usage({ rolling: { percent: 80 } }))
  const nextReset = '2026-12-19T01:00:00.000Z'
  assert.deepEqual(
    plain(engine.evaluate(usage({ rolling: { percent: 80, resetsAt: nextReset } }))),
    [rollingEvent('warn', 80, nextReset)],
  )
  assert.deepEqual(
    plain(engine.evaluate(usage({ rolling: { percent: 80, resetsAt: nextReset } }))),
    [],
  )

  // A new cycle below the thresholds does not alert.
  const quiet = new AlertEngine()
  quiet.evaluate(usage({ rolling: { percent: 95, resetsAt: '2026-12-20T01:00:00.000Z' } }))
  assert.deepEqual(
    plain(quiet.evaluate(usage({ rolling: { percent: 10, resetsAt: '2026-12-21T01:00:00.000Z' } }))),
    [],
  )
})

test('AlertEngine uses configured thresholds, falls back safely, and ignores malformed windows', async () => {
  const AlertEngine = await loadAlertEngine()
  const configured = new AlertEngine()
  const meta = { warnPercent: 60, criticalPercent: 85 }
  assert.deepEqual(
    plain(configured.evaluate(usage({ rolling: { percent: 65 }, meta }))),
    [rollingEvent('warn', 65)],
  )
  assert.deepEqual(
    plain(configured.evaluate(usage({ rolling: { percent: 86 }, meta }))),
    [rollingEvent('critical', 86)],
  )

  const fallback = new AlertEngine()
  const invalidMeta = usage({
    rolling: { percent: 80 },
    meta: { warnPercent: 'nope', criticalPercent: null },
  })
  assert.deepEqual(plain(fallback.evaluate(invalidMeta)), [rollingEvent('warn', 80)])

  const malformed = new AlertEngine()
  const withoutPercent = usage()
  withoutPercent.windows.rolling = { status: 'ok', resetsAt: ROLLING_RESET, resetsAtMs: ROLLING_RESET_MS }
  assert.deepEqual(plain(malformed.evaluate(withoutPercent)), [])
  const withoutReset = usage({ rolling: { percent: 80 } })
  delete withoutReset.windows.rolling.resetsAt
  delete withoutReset.windows.rolling.resetsAtMs
  assert.deepEqual(plain(malformed.evaluate(withoutReset)), [])
})

test('AlertEngine events carry only window, kind, percent, and reset data', async () => {
  const AlertEngine = await loadAlertEngine()
  const engine = new AlertEngine()
  const body = usage({ rolling: { percent: 96 } })
  body.apiKey = 'secret-key'
  body.account = 'fingerprint'
  body.endpoint = 'https://example.test/usage'
  body.windows.rolling.series = [[ROLLING_RESET_MS, 96]]
  body.windows.rolling.apiKey = 'window-secret'
  const events = plain(engine.evaluate(body))
  assert.deepEqual(events, [rollingEvent('critical', 96)])
  assert.deepEqual(Object.keys(events[0]).sort(), ['kind', 'percent', 'resetsAt', 'resetsAtMs', 'window'])
  const serialized = JSON.stringify(events)
  for (const value of ['secret-key', 'fingerprint', 'example.test', 'window-secret']) {
    assert.equal(serialized.includes(value), false)
  }
})

test('AlertEngine hydration shares latches across tabs without emitting a duplicate', async () => {
  const AlertEngine = await loadAlertEngine()
  const tabA = new AlertEngine()
  assert.deepEqual(plain(tabA.evaluate(usage({ rolling: { percent: 80 } }))), [rollingEvent('warn', 80)])

  const tabB = new AlertEngine()
  tabB.hydrate(plain(tabA.snapshot()))
  assert.deepEqual(plain(tabB.evaluate(usage({ rolling: { percent: 82 } }))), [])

  tabB.hydrate(null)
  assert.deepEqual(plain(tabB.evaluate(usage({ rolling: { percent: 82 } }))), [rollingEvent('warn', 82)])
})

test('readAlertsPreference is off by default and only the explicit on flag enables it', async () => {
  const storage = memoryStorage()
  const api = await loadClient({ localStorage: storage })
  assert.equal(api.readAlertsPreference(), false)
  storage.setItem(api.ALERT_PREFERENCE_KEY, 'true')
  assert.equal(api.readAlertsPreference(), false)
  api.writeAlertsPreference(true)
  assert.equal(storage.getItem(api.ALERT_PREFERENCE_KEY), '1')
  assert.equal(api.readAlertsPreference(), true)
  api.writeAlertsPreference(false)
  assert.equal(storage.getItem(api.ALERT_PREFERENCE_KEY), '0')
  assert.equal(api.readAlertsPreference(), false)
  storage.removeItem(api.ALERT_PREFERENCE_KEY)
  assert.equal(api.readAlertsPreference(), false)
})

test('readAlertState tolerates malformed storage and helpers survive unavailable storage', async () => {
  const storage = memoryStorage()
  const api = await loadClient({ localStorage: storage })
  for (const raw of ['{not json', 'null', '[]', '"state"', '42']) {
    storage.setItem(api.ALERT_STATE_KEY, raw)
    assert.equal(api.readAlertState(), null)
  }
  const state = { version: 1, windows: { rolling: { cycle: ROLLING_RESET, warned: true, critical: false } } }
  api.writeAlertState(state)
  assert.deepEqual(plain(api.readAlertState()), state)

  const throwing = {}
  Object.defineProperty(throwing, 'localStorage', { enumerable: true, get() { throw new Error('blocked') } })
  const blocked = await loadClient(throwing)
  assert.equal(blocked.readAlertsPreference(), false)
  assert.equal(blocked.readAlertState(), null)
  assert.doesNotThrow(() => blocked.writeAlertsPreference(true))
  assert.equal(blocked.readAlertsPreference(), true)
  assert.equal(blocked.shouldEvaluateAlertsFromStorage(true, 'visible'), true)
  assert.doesNotThrow(() => blocked.writeAlertState(state))
  assert.deepEqual(plain(blocked.readAlertState()), state)
  blocked.writeAlertsPreference(false)
  assert.equal(blocked.readAlertsPreference(), false)
  blocked.writeAlertsPreference(true)

  // A full storage accepts reads but rejects writes; the in-memory copy keeps
  // the switch and latches alive and is flushed once writes work again.
  const rows = new Map()
  const full = {
    getItem(key) { return rows.has(key) ? rows.get(key) : null },
    setItem() { throw new Error('quota') },
  }
  const fullApi = await loadClient({ localStorage: full })
  fullApi.writeAlertsPreference(true)
  fullApi.writeAlertState(state)
  assert.equal(fullApi.readAlertsPreference(), true)
  assert.deepEqual(plain(fullApi.readAlertState()), state)
  assert.equal(fullApi.shouldEvaluateAlertsFromStorage(true, 'visible'), true)

  // When localStorage becomes usable, the dirty preference and latch are
  // written back and stay consistent with the in-memory view.
  let available = false
  const recovered = memoryStorage()
  const dynamic = {}
  Object.defineProperty(dynamic, 'localStorage', {
    enumerable: true,
    get() {
      if (!available) throw new Error('blocked')
      return recovered
    },
  })
  const dynamicApi = await loadClient(dynamic)
  dynamicApi.writeAlertsPreference(true)
  dynamicApi.writeAlertState(state)
  assert.equal(dynamicApi.readAlertsPreference(), true)
  assert.deepEqual(plain(dynamicApi.readAlertState()), state)
  assert.equal(recovered.getItem(dynamicApi.ALERT_PREFERENCE_KEY), null)
  available = true
  assert.equal(dynamicApi.readAlertsPreference(), true)
  assert.equal(recovered.getItem(dynamicApi.ALERT_PREFERENCE_KEY), '1')
  assert.deepEqual(plain(dynamicApi.readAlertState()), state)
  assert.deepEqual(JSON.parse(recovered.getItem(dynamicApi.ALERT_STATE_KEY)), state)

  const bare = await loadClient()
  assert.equal(bare.readAlertsPreference(), false)
  assert.equal(bare.readAlertState(), null)
})

test('notification permission is requested only from the default state and reports both styles', async () => {
  let promptCalls = 0
  let resolvePrompt
  const pending = new Promise(resolve => { resolvePrompt = resolve })
  const notification = {
    permission: 'default',
    requestPermission() {
      promptCalls += 1
      return pending
    },
  }
  const api = await loadClient({ Notification: notification })
  const seen = []
  api.requestNotificationPermission(value => seen.push(value))
  assert.equal(promptCalls, 1)
  notification.permission = 'granted'
  resolvePrompt()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(seen, ['granted'])

  notification.permission = 'granted'
  api.requestNotificationPermission(() => { throw new Error('must not prompt when granted') })
  assert.equal(promptCalls, 1)

  notification.permission = 'denied'
  assert.equal(api.readNotificationPermission(), 'denied')
  api.requestNotificationPermission(() => { throw new Error('must not prompt when denied') })
  assert.equal(promptCalls, 1)

  const callbackNotification = {
    permission: 'default',
    requestPermission(callback) {
      this.permission = 'granted'
      callback()
    },
  }
  const callbackApi = await loadClient({ Notification: callbackNotification })
  let callbackResult = null
  callbackApi.requestNotificationPermission(value => { callbackResult = value })
  assert.equal(callbackResult, 'granted')

  const unsupported = await loadClient()
  assert.equal(unsupported.readNotificationPermission(), 'unsupported')
  let unsupportedCalls = 0
  assert.doesNotThrow(() => unsupported.requestNotificationPermission(() => { unsupportedCalls += 1 }))
  assert.equal(unsupportedCalls, 0)
})

test('shouldEvaluateAlerts requires enabled alerts, a visible page, and the stored preference', async () => {
  const api = await loadClient()
  assert.equal(api.shouldEvaluateAlerts(true, 'visible'), true)
  assert.equal(api.shouldEvaluateAlerts(false, 'visible'), false)
  assert.equal(api.shouldEvaluateAlerts(true, 'hidden'), false)
  assert.equal(api.shouldEvaluateAlerts(true, undefined), false)
  assert.equal(api.shouldEvaluateAlerts(undefined, 'visible'), false)

  // The in-lock gate re-reads the stored preference, not only the React ref.
  const storage = memoryStorage()
  const stored = await loadClient({ localStorage: storage })
  assert.equal(stored.shouldEvaluateAlertsFromStorage(true, 'visible'), false)
  storage.setItem(stored.ALERT_PREFERENCE_KEY, '1')
  assert.equal(stored.shouldEvaluateAlertsFromStorage(true, 'visible'), true)
  storage.setItem(stored.ALERT_PREFERENCE_KEY, '0')
  assert.equal(stored.shouldEvaluateAlertsFromStorage(true, 'visible'), false)
  assert.equal(stored.shouldEvaluateAlertsFromStorage(false, 'visible'), false)
  assert.equal(stored.shouldEvaluateAlertsFromStorage(true, 'hidden'), false)

  // With inaccessible storage the storage gate falls back to the in-memory
  // preference written by the React toggle, so alerts still evaluate.
  const throwing = {}
  Object.defineProperty(throwing, 'localStorage', { enumerable: true, get() { throw new Error('blocked') } })
  const blocked = await loadClient(throwing)
  assert.equal(blocked.shouldEvaluateAlertsFromStorage(true, 'visible'), false)
  blocked.writeAlertsPreference(true)
  assert.equal(blocked.shouldEvaluateAlertsFromStorage(true, 'visible'), true)
  assert.equal(blocked.shouldEvaluateAlertsFromStorage(true, 'hidden'), false)
  assert.equal(blocked.shouldEvaluateAlertsFromStorage(false, 'visible'), false)
})

test('alertStorageChange identifies preference, state, and full-clear storage events', async () => {
  const api = await loadClient()
  const preference = api.alertStorageChange(api.ALERT_PREFERENCE_KEY)
  assert.equal(preference.preference, true)
  assert.equal(preference.state, false)
  const state = api.alertStorageChange(api.ALERT_STATE_KEY)
  assert.equal(state.preference, false)
  assert.equal(state.state, true)
  const cleared = api.alertStorageChange(null)
  assert.equal(cleared.preference, true)
  assert.equal(cleared.state, true)
  const unrelated = api.alertStorageChange('some.other.key')
  assert.equal(unrelated.preference, false)
  assert.equal(unrelated.state, false)
})

test('runWithAlertLock runs one evaluation and falls back when Web Locks is unavailable', async () => {
  const locked = await loadClient({
    navigator: {
      locks: {
        request(name, callback) {
          assert.equal(name, 'opencode-go-pulse.alerts')
          return Promise.resolve().then(callback)
        },
      },
    },
  })
  let calls = 0
  locked.runWithAlertLock(() => { calls += 1 })
  assert.equal(calls, 0)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls, 1)

  const rejecting = await loadClient({
    navigator: { locks: { request() { return Promise.reject(new Error('locked out')) } } },
  })
  let fallbackCalls = 0
  rejecting.runWithAlertLock(() => { fallbackCalls += 1 })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(fallbackCalls, 1)

  const plainApi = await loadClient()
  let syncCalls = 0
  plainApi.runWithAlertLock(() => { syncCalls += 1 })
  assert.equal(syncCalls, 1)
})
