// Payment side screen maths: ADA parsing and the ledger's capture split.
// The split must match backend ledger.service captureHold exactly.
import assert from 'node:assert/strict'
import test, { after, before } from 'node:test'
import { startVite } from './helpers.mjs'

let vite
let split

before(async () => {
  vite = await startVite()
  split = await vite.ssrLoadModule('/src/features/payments/utils/runSplit.ts')
})

after(async () => {
  await vite?.close()
})

test('adaToLovelace accepts up to 6 decimals and rejects everything else', () => {
  assert.equal(split.adaToLovelace('2'), 2_000_000)
  assert.equal(split.adaToLovelace(' 2.5 '), 2_500_000)
  assert.equal(split.adaToLovelace('0.000001'), 1)
  assert.equal(split.adaToLovelace('1.2345678'), null)
  assert.equal(split.adaToLovelace('0'), null)
  assert.equal(split.adaToLovelace('-1'), null)
  assert.equal(split.adaToLovelace('1e3'), null)
  assert.equal(split.adaToLovelace('abc'), null)
  assert.equal(split.adaToLovelace(''), null)
})

test('splitRun floors the fee and gives the developer the rest', () => {
  assert.deepEqual(split.splitRun(2_000_000, 2000), { lovelace: 2_000_000, platformFee: 400_000, developerShare: 1_600_000 })
  // 1,000,001 * 20% = 200,000.2 -> the fraction stays with the developer
  assert.deepEqual(split.splitRun(1_000_001, 2000), { lovelace: 1_000_001, platformFee: 200_000, developerShare: 800_001 })
  assert.deepEqual(split.splitRun(999, 0), { lovelace: 999, platformFee: 0, developerShare: 999 })
})

test('the two parts always add back up to the payment', () => {
  for (const lovelace of [1, 7, 999_999, 1_000_000, 3_333_333, 123_456_789]) {
    for (const bps of [0, 1, 250, 2000, 5000]) {
      const s = split.splitRun(lovelace, bps)
      assert.equal(s.platformFee + s.developerShare, lovelace)
      assert.ok(s.platformFee >= 0 && s.developerShare >= 0)
    }
  }
})

test('formatting shows whole lovelace and trims ADA', () => {
  assert.equal(split.formatLovelace(2_500_000), '2,500,000')
  assert.equal(split.formatAda(2_500_000), '2.5')
  assert.equal(split.formatAda(1), '0.000001')
})
