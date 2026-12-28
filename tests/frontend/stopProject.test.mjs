import assert from 'node:assert/strict'
import test from 'node:test'
import { partOf } from '../../scripts/stop-project.mjs'

const root = 'C:\\My Work\\shop'
const at = (rest) => `node "${root}\\${rest}`

test('names the parts of this project', () => {
  assert.equal(partOf(at('backend\\node_modules\\tsx\\dist\\cli.mjs" watch src/server.ts'), root), 'api')
  assert.equal(partOf('node --import file:///C:/My%20Work/shop/backend/node_modules/tsx/dist/loader.mjs src/worker.ts', root), 'worker')
  assert.equal(partOf(at('ai-engine\\.venv\\Scripts\\python.exe" -m uvicorn app.main:app --port 8000'), root), 'engine')
  assert.equal(partOf(at('node_modules\\vite\\bin\\vite.js"'), root), 'web')
})

test('leaves other projects, other ports and builds alone', () => {
  assert.equal(partOf('node "C:\\other\\node_modules\\vite\\bin\\vite.js"', root), null)
  assert.equal(partOf('node "C:\\My Work\\shop-two\\node_modules\\vite\\bin\\vite.js"', root), null)
  assert.equal(partOf(at('node_modules\\vite\\bin\\vite.js" --port 5175'), root), null)
  assert.equal(partOf(at('node_modules\\vite\\bin\\vite.js" build'), root), null)
  assert.equal(partOf(at('ai-engine\\.venv\\Scripts\\python.exe" -m uvicorn app.main:app --port 8001'), root), null)
  assert.equal(partOf(at('node_modules\\typescript\\bin\\tsc"'), root), null)
  assert.equal(partOf(null, root), null)
})
