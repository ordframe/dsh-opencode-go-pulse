import { PLUGIN_ID, resolveConfig, ROUTE_PATH } from './src/config.js'
import { PulseService } from './src/service.js'

export const name = PLUGIN_ID
export const inject = ['webServer']

function sendJson(res, status, payload) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.setHeader('x-content-type-options', 'nosniff')
  res.end(JSON.stringify(payload))
}

/**
 * Host half. Registers one owner-only, same-origin JSON route. The browser
 * never sees the API key; only the normalized quota readings cross the wire.
 */
export function apply(ctx, config = {}) {
  const resolved = resolveConfig(config, process.env)
  const logger = ctx.logger
  const service = new PulseService({
    config: resolved,
    logger,
    resolveKey: async (reference) => {
      const credentials = ctx.get('credentials')
      if (credentials !== undefined && typeof credentials.resolve === 'function') {
        try {
          const value = await credentials.resolve(reference)
          if (value !== undefined && typeof value.value === 'string' && value.value !== '') return value
        } catch {
          // Fall through to the live environment only when the seam cannot
          // answer. The service maps a persistently unreadable seam to an error.
        }
      }
      const ambient = process.env[reference]
      return typeof ambient === 'string' && ambient !== '' ? { value: ambient, source: 'process-env' } : undefined
    },
  })

  ctx.effect(() => () => service.dispose(), 'opencode-go-pulse: service')
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: ROUTE_PATH,
    auth: 'required',
    handler: async (req, res, peer) => {
      if (peer?.principal.kind !== 'owner') {
        sendJson(res, 403, { ok: false, error: { code: 'forbidden', message: 'Owner access required.' } })
        return
      }
      if (req.method !== 'GET') {
        res.statusCode = 405
        res.setHeader('allow', 'GET')
        res.end()
        return
      }
      let fresh = false
      try {
        fresh = new URL(String(req.url), 'http://localhost').searchParams.get('fresh') === '1'
      } catch {
        // A malformed query simply means "use the cache".
      }
      try {
        sendJson(res, 200, await service.getUsage({ fresh }))
      } catch {
        sendJson(res, 500, { ok: false, error: { code: 'internal-error', message: 'Usage could not be read.' } })
      }
    },
  }), `opencode-go-pulse: GET ${ROUTE_PATH}`)
}
