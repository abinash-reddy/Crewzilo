import assert from 'node:assert/strict'
import test from 'node:test'
import { backendModules } from '../src/modules/registry.js'

test('backend module registry defines all 20 API v1 modules', () => {
  assert.equal(backendModules.length, 20)
  const paths = backendModules.map((m) => m.routePath)
  assert.ok(paths.includes('/auth'))
  assert.ok(paths.includes('/agents'))
  assert.ok(paths.includes('/payments'))
  assert.ok(paths.includes('/billing'))
})
