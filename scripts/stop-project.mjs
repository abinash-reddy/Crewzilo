/**
 * Stops this project's own API, worker, AI engine and web app, so that a fresh
 * start picks up new code and settings. Databases and other programs are never
 * touched: a process is stopped only when its command line names this folder
 * and one of the four parts on its usual port.
 *
 *   node scripts/stop-project.mjs [--list]
 */
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '..')
const plain = (text) => text.replaceAll('%20', ' ').replaceAll('\\', '/').toLowerCase()

const onPort = (command, port) => {
  const given = /--port[ =](\d+)/.exec(command)
  return !given || Number(given[1]) === port
}

/** The part of the project a command line belongs to, or null. */
export function partOf(commandLine, projectRoot = root) {
  const command = plain(commandLine ?? '')
  if (!command.includes(`${plain(projectRoot)}/`)) return null
  if (/src\/server\.ts/.test(command)) return 'api'
  if (/src\/worker\.ts/.test(command)) return 'worker'
  if (/uvicorn.* app\.main:app/.test(command) && onPort(command, 8000)) return 'engine'
  if (/vite\/bin\/vite\.js/.test(command) && !/vite\.js"? +(build|preview)/.test(command) && onPort(command, 5173)) return 'web'
  return null
}

function processes() {
  if (process.platform === 'win32') {
    const json = execFileSync(
      'powershell',
      ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | Where-Object CommandLine | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress'],
      { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    )
    return JSON.parse(json).map((p) => ({ pid: p.ProcessId, command: p.CommandLine }))
  }
  return execFileSync('ps', ['-axo', 'pid=,command='], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\n')
    .map((line) => /^\s*(\d+)\s+(.*)$/.exec(line))
    .filter(Boolean)
    .map(([, pid, command]) => ({ pid: Number(pid), command }))
}

export const projectProcesses = () =>
  processes()
    .map((p) => ({ ...p, part: partOf(p.command) }))
    .filter((p) => p.part && p.pid !== process.pid)

export function stopProject() {
  const found = projectProcesses()
  for (const { pid } of found) {
    try {
      if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
      else process.kill(pid)
    } catch {
      /* it ended together with the process that started it */
    }
  }
  return [...new Set(found.map((p) => p.part))]
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--list')) for (const p of projectProcesses()) console.log(p.part.padEnd(7), p.pid)
  else console.log(`Stopped: ${stopProject().join(', ') || 'nothing was running'}`)
}
