import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const isWin = process.platform === 'win32'

function runStep(label, command, args, cwd = root) {
  console.log(`\n=== ${label} ===`)
  const res = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: isWin && command.endsWith('.cmd'),
  })
  if (res.status !== 0) {
    console.error(`\n[check] FAILED: ${label} (exit ${res.status ?? 1})`)
    process.exit(res.status ?? 1)
  }
}

const npmCmd = isWin ? 'npm.cmd' : 'npm'
const npxCmd = isWin ? 'npx.cmd' : 'npx'

// 1. Web (Frontend)
runStep('Web: lint (oxlint)', npmCmd, ['run', 'lint'])
runStep('Web: typecheck (tsc)', npxCmd, ['tsc', '--noEmit'])
runStep('Web: unit tests', npmCmd, ['test'])

// 2. API (Backend)
runStep('API: typecheck (tsc)', npmCmd, ['--prefix', 'backend', 'run', 'typecheck'])
runStep('API: unit & integration tests', npmCmd, ['--prefix', 'backend', 'test'])

// 3. Engine (AI Engine)
const venvPy = path.join(
  root,
  'ai-engine',
  isWin ? '.venv/Scripts/python.exe' : '.venv/bin/python'
)
const pyCmd = fs.existsSync(venvPy) ? venvPy : 'python'
runStep('Engine: pytest', pyCmd, ['-m', 'pytest', '-q'], path.join(root, 'ai-engine'))

console.log('\n[check] All checks passed!')
