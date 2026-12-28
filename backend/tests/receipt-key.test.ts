import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { test } from 'node:test'
import { parseSigningKey } from '../src/modules/c402/receipts.service.js'

const publicX = (key: crypto.KeyObject) => crypto.createPublicKey(key).export({ format: 'jwk' }).x

test('a base64 seed gives the same signing key on every start', () => {
  const seed = crypto.randomBytes(32).toString('base64')
  const key = parseSigningKey(seed)
  assert.equal(key.asymmetricKeyType, 'ed25519')
  assert.equal(publicX(key), publicX(parseSigningKey(seed)))
  const data = Buffer.from('receipt')
  assert.ok(crypto.verify(null, data, crypto.createPublicKey(key), crypto.sign(null, data, key)))
})

test('a PEM is read with real or written-out line breaks', () => {
  const { privateKey } = crypto.generateKeyPairSync('ed25519')
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString().trim()
  assert.equal(publicX(parseSigningKey(pem)), publicX(privateKey))
  assert.equal(publicX(parseSigningKey(pem.replace(/\n/g, '\\n'))), publicX(privateKey))
})

test('anything else is refused', () => {
  assert.throws(() => parseSigningKey('too-short'), /32-byte/)
})
