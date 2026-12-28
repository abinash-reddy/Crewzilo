// Shared harness for frontend unit tests (node:test, no extra dependencies).
// Modules are loaded through Vite's SSR loader so `@/` aliases and
// `import.meta.env` resolve exactly as in the app; browser globals are stubbed.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export function installBrowserGlobals() {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  }
  globalThis.document = { cookie: '' }
  return store
}

export async function startVite() {
  return createServer({
    root,
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
}

/** JSON Response in the backend's success envelope. */
export function ok(data, { status = 200, meta } = {}) {
  return new Response(JSON.stringify({ success: true, data, ...(meta ? { meta } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** JSON Response in the backend's error envelope. */
export function fail(status, code, message, details) {
  return new Response(
    JSON.stringify({ success: false, error: { code, message, ...(details ? { details } : {}) } }),
    { status, headers: { 'Content-Type': 'application/json' } }
  )
}

/**
 * Replaces global fetch with a router: `routes` maps "METHOD /path" (path
 * after /api/v1, query stripped) to a handler returning a Response.
 * Every call is recorded in `calls`.
 */
export function mockFetch(routes) {
  const calls = []
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input))
    const method = (init.method ?? 'GET').toUpperCase()
    const apiPath = url.pathname.replace(/^\/api\/v1/, '')
    const headers = new Headers(init.headers)
    calls.push({ method, path: apiPath, search: url.search, headers, body: init.body })
    const handler = routes[`${method} ${apiPath}`]
    if (!handler) return fail(404, 'NOT_FOUND', `No mock for ${method} ${apiPath}`)
    return handler({ url, headers, body: init.body ? JSON.parse(init.body) : undefined, calls })
  }
  return calls
}
