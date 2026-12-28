/**
 * Starts everything an agent run needs, in one terminal: databases, API,
 * worker, AI engine and the web app. Parts that already run are left alone.
 * Ctrl+C stops only what this script started.
 *
 *   npm run dev:all
 *   npm run restart    stops this project's old copies first, so new code and settings are used
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { stopProject } from './stop-project.mjs'

const root = path.resolve(import.meta.dirname, '..')
const backend = path.join(root, 'backend')
const engine = path.join(root, 'ai-engine')
const python = path.join(engine, process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
const tsx = path.join(backend, 'node_modules/tsx/dist/cli.mjs')
const vite = path.join(root, 'node_modules/vite/bin/vite.js')

const portOpen = (port) =>
  new Promise((resolve) => {
    const socket = net.connect({ port, host: 'localhost' })
    const done = (open) => {
      socket.destroy()
      resolve(open)
    }
    socket.once('connect', () => done(true))
    socket.once('error', () => done(false))
    socket.setTimeout(1500, () => done(false))
  })

const children = []
function start(name, command, args, cwd) {
  const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
  const print = (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) if (line.trim()) console.log(`[${name}] ${line}`)
  }
  child.stdout.on('data', print)
  child.stderr.on('data', print)
  child.on('error', (err) => console.error(`[${name}] could not start: ${err.message}`))
  child.on('exit', (code) => console.log(`[${name}] stopped (exit ${code})`))
  children.push(child)
}

function stop() {
  for (const child of children) if (child.exitCode === null) child.kill()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

if (!existsSync(python)) {
  console.error('The AI engine has no Python environment yet. Create it once:')
  console.error('  cd ai-engine && python -m venv .venv && .venv/Scripts/python -m pip install -r requirements.txt')
  process.exit(1)
}

if (process.argv.includes('--fresh')) {
  const stopped = stopProject()
  console.log(stopped.length ? `Stopped the old ${stopped.join(', ')}.` : 'No old copies were running.')
  for (let i = 0; i < 20 && ((await portOpen(4000)) || (await portOpen(8000)) || (await portOpen(5173))); i++)
    await new Promise((r) => setTimeout(r, 500))
}

console.log('Starting PostgreSQL and Redis…')
const db = spawnSync('docker', ['compose', 'up', '-d', '--wait', 'postgres', 'redis'], { cwd: root, stdio: 'inherit' })
if (db.status !== 0) {
  console.error('The databases did not start. Is Docker Desktop running?')
  process.exit(1)
}

const apiRunning = await portOpen(4000)
if (apiRunning) console.log('[api] already running on port 4000')
else start('api', process.execPath, [tsx, 'watch', 'src/server.ts'], backend)

if (await portOpen(8000)) console.log('[engine] already running on port 8000')
else start('engine', python, ['-m', 'uvicorn', 'app.main:app', '--port', '8000'], engine)

// The worker has no port to check. A second one is safe: each run is claimed once.
start('worker', process.execPath, [tsx, 'src/worker.ts'], backend)

if (await portOpen(5173)) console.log('[web] already running on port 5173')
else start('web', process.execPath, [vite], root)

for (let i = 0; i < 60; i++) {
  try {
    const { data } = await (await fetch('http://localhost:4000/api/v1/health')).json()
    if (data.dependencies.aiEngine.status === 'connected' && data.queue === 'online') {
      console.log('\nReady: http://localhost:5173\n')
      break
    }
  } catch {
    /* the API is still starting */
  }
  if (i === 59) console.error('\nSomething is still not ready after a minute. Check the messages above.\n')
  await new Promise((r) => setTimeout(r, 1000))
}
