import assert from 'node:assert/strict'
import path from 'node:path'
import test from 'node:test'
import { DEFAULTS, resolveConfig } from '../src/config.js'

test('resolveConfig uses safe defaults and the DSH home storage folder', () => {
  const config = resolveConfig(undefined, { DSH_HOME: 'C:\\Users\\tester\\.dsh' })
  assert.equal(config.endpoint, DEFAULTS.endpoint)
  assert.equal(config.endpoint, 'https://opencode.ai/inference/go/v1/usage')
  assert.equal(config.apiKeyEnv, 'OPENCODE_GO_API_KEY')
  assert.equal(config.timeoutMs, 15_000)
  assert.equal(config.cacheTtlMs, 60_000)
  assert.equal(config.pollIntervalMs, 60_000)
  assert.equal(config.historyDays, 45)
  assert.equal(config.warnPercent, 75)
  assert.equal(config.criticalPercent, 90)
  assert.equal(config.dataDir, path.join('C:\\Users\\tester\\.dsh', 'storages', 'opencode-go-pulse'))
})

test('resolveConfig clamps tunables and rejects unusable strings', () => {
  const config = resolveConfig({
    endpoint: 'file:///etc/passwd',
    apiKeyEnv: '   ',
    timeoutMs: 999_999,
    cacheTtlMs: 0,
    pollIntervalMs: '5000',
    historyDays: -2,
    warnPercent: 97,
    criticalPercent: 40,
    dataDir: '  C:\\custom\\pulse  ',
  }, {})
  assert.equal(config.endpoint, DEFAULTS.endpoint)
  assert.equal(config.apiKeyEnv, DEFAULTS.apiKeyEnv)
  assert.equal(config.timeoutMs, 60_000)
  assert.equal(config.cacheTtlMs, 1_000)
  assert.equal(config.pollIntervalMs, 60_000)
  assert.equal(config.historyDays, 1)
  assert.equal(config.warnPercent, 97)
  assert.equal(config.criticalPercent, 98)
  assert.equal(config.dataDir, path.resolve('C:\\custom\\pulse'))
})

test('resolveConfig accepts explicit values', () => {
  const config = resolveConfig({
    endpoint: 'http://127.0.0.1:4321/usage',
    apiKeyEnv: 'MY_GO_KEY',
    timeoutMs: 2_500,
    cacheTtlMs: 5_000,
    pollIntervalMs: 30_000,
    historyDays: 7,
    dataDir: 'C:\\temp\\pulse-test',
  }, {})
  assert.equal(config.endpoint, 'http://127.0.0.1:4321/usage')
  assert.equal(config.apiKeyEnv, 'MY_GO_KEY')
  assert.equal(config.timeoutMs, 2_500)
  assert.equal(config.cacheTtlMs, 5_000)
  assert.equal(config.pollIntervalMs, 30_000)
  assert.equal(config.historyDays, 7)
  assert.equal(config.dataDir, path.resolve('C:\\temp\\pulse-test'))
})

test('resolveConfig allows the legacy zen endpoint as an explicit override', () => {
  const config = resolveConfig({ endpoint: 'https://opencode.ai/zen/go/v1/usage' }, {})
  assert.equal(config.endpoint, 'https://opencode.ai/zen/go/v1/usage')
})
