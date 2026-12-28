/**
 * Starts the hosted copy in one container: migrations and the marketplace
 * agents first, then the engine, the API and the worker. If one of the three
 * stops, all stop, and the host starts the container again.
 */
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backend = path.join(root, 'backend')
const engineDir = path.join(root, 'ai-engine')
const ENGINE_PORT = '8000'

// Each side gets only the secrets it needs: model keys never reach the API,
// database and signing keys never reach the engine.
const MODEL_KEY = /^(OPENAI|ANTHROPIC|GEMINI|NVIDIA|GROQ|OPENROUTER)_API_KEY$/
const ENGINE_VAR = /^(PATH|HOME|LANG|APP_ENV|LOG_LEVEL|PYTHON\w*|ENGINE_\w+)$/
const pick = (test) => Object.fromEntries(Object.entries(process.env).filter(([name]) => test(name)))
const engineEnv = pick((n) => MODEL_KEY.test(n) || ENGINE_VAR.test(n))
const apiEnv = { ...pick((n) => !MODEL_KEY.test(n)), AI_ENGINE_URL: `http://127.0.0.1:${ENGINE_PORT}` }

const node = (file) => spawn(process.execPath, [file], { cwd: backend, env: apiEnv, stdio: 'inherit' })
const once = (file) =>
  new Promise((done, fail) => {
    node(file).on('exit', (code) => (code === 0 ? done() : fail(new Error(`${file} ended with code ${code}`))))
  })

const running = new Map()
let stopping = false
function stop(code) {
  if (stopping) return
  stopping = true
  for (const child of running.values()) child.kill('SIGTERM')
  setTimeout(() => process.exit(code), 25_000).unref()
  Promise.all([...running.values()].map((c) => (c.exitCode === null ? new Promise((r) => c.once('exit', r)) : null))).then(() => process.exit(code))
}
function keep(name, child) {
  running.set(name, child)
  child.on('exit', (code, signal) => {
    if (!stopping) console.error(`[hosted] ${name} stopped (${signal ?? code}); restarting everything`)
    stop(1)
  })
}
process.on('SIGTERM', () => stop(0))
process.on('SIGINT', () => stop(0))

await once('dist/db/migrate.js')
await once('dist/db/seed-agents.js')
keep('engine', spawn(path.join(engineDir, '.venv/bin/python'), ['-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', ENGINE_PORT, '--no-server-header'], { cwd: engineDir, env: engineEnv, stdio: 'inherit' }))
keep('api', node('dist/server.js'))
keep('worker', node('dist/worker.js'))
