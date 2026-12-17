import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { apply, inject, name } from '../index.js'

function invoke(handler, { method = 'GET', url = '/api/opencode-go-pulse/usage', peer = { principal: { kind: 'owner' } } } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {}
    let body = ''
    const response = {
      statusCode: 200,
      setHeader(key, value) { headers[key.toLowerCase()] = value },
      end(chunk) {
        if (chunk !== undefined) body += chunk
        let json = null
        try { json = body === '' ? null : JSON.parse(body) } catch {}
        resolve({ status: this.statusCode, headers, body, json })
      },
    }
    Promise.resolve(handler({ method, url, headers: {} }, response, peer)).catch(reject)
  })
}

test('Host plugin registers one owner-only route and serves sanitized usage', async () => {
  assert.equal(name, 'opencode-go-pulse')
  assert.deepEqual(inject, ['webServer'])
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ogp-route-'))
  let seenAuthorization = null
  const server = createServer((request, response) => {
    seenAuthorization = request.headers.authorization
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({
      usage: {
        rolling: { status: 'ok', percent: 11, resetsAt: '2026-12-18T01:24:07.000Z' },
        weekly: { status: 'ok', percent: 4, resetsAt: '2026-12-21T00:00:00.000Z' },
        monthly: { status: 'ok', percent: 2, resetsAt: '2027-01-17T20:19:08.000Z' },
      },
    }))
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const port = server.address().port
  const effects = []
  let route = null
  const ctx = {
    get(service) {
      if (service !== 'credentials') return undefined
      return {
        resolve: async reference => reference === 'OPENCODE_GO_API_KEY'
          ? { value: 'oc_route_secret', source: 'test' }
          : undefined,
      }
    },
    effect(factory) {
      effects.push(factory())
    },
    webServer: {
      register(value) {
        route = value
        return () => { if (route === value) route = null }
      },
    },
  }
  try {
    apply(ctx, {
      dataDir: dir,
      endpoint: `http://127.0.0.1:${port}/usage`,
      timeoutMs: 2_000,
      cacheTtlMs: 5_000,
      pollIntervalMs: 30_000,
    })
    assert.equal(route.kind, 'exact')
    assert.equal(route.path, '/api/opencode-go-pulse/usage')
    assert.equal(route.auth, 'required')

    const forbidden = await invoke(route.handler, { peer: { principal: { kind: 'guest' } } })
    assert.equal(forbidden.status, 403)
    assert.equal(forbidden.json.error.code, 'forbidden')

    const method = await invoke(route.handler, { method: 'POST' })
    assert.equal(method.status, 405)
    assert.equal(method.headers.allow, 'GET')

    const first = await invoke(route.handler)
    assert.equal(first.status, 200)
    assert.equal(first.headers['content-type'], 'application/json; charset=utf-8')
    assert.equal(first.headers['cache-control'], 'no-store')
    assert.equal(first.json.ok, true)
    assert.equal(first.json.windows.rolling.percent, 11)
    assert.equal(first.json.source, 'live')
    assert.equal(seenAuthorization, 'Bearer oc_route_secret')
    assert.equal(first.body.includes('oc_route_secret'), false)

    const cached = await invoke(route.handler)
    assert.equal(cached.json.source, 'cache')
    const fresh = await invoke(route.handler, { url: '/api/opencode-go-pulse/usage?fresh=1' })
    assert.equal(fresh.json.source, 'live')
  } finally {
    for (const dispose of effects) {
      if (typeof dispose === 'function') dispose()
    }
    await new Promise(resolve => server.close(resolve))
    await rm(dir, { recursive: true, force: true })
  }
})
