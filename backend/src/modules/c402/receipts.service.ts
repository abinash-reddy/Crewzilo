import crypto from 'node:crypto'
import { env } from '../../config/env.js'

const ephemeralPair = crypto.generateKeyPairSync('ed25519')

/** ASN.1 header that turns a raw 32-byte Ed25519 seed into a PKCS#8 private key. */
const PKCS8_ED25519 = Buffer.from('302e020100300506032b657004220420', 'hex')

/** Reads a PEM (line breaks may be written as \\n, as hosting dashboards store them) or a base64 seed. */
export function parseSigningKey(value: string): crypto.KeyObject {
  if (value.includes('BEGIN')) return crypto.createPrivateKey(value.replace(/\\n/g, '\n'))
  const seed = Buffer.from(value.trim(), 'base64')
  if (seed.length !== 32) throw new Error('RECEIPT_SIGNING_KEY must be a PEM or a 32-byte base64 seed')
  return crypto.createPrivateKey({ key: Buffer.concat([PKCS8_ED25519, seed]), format: 'der', type: 'pkcs8' })
}

function getSigningKeys() {
  if (env.RECEIPT_SIGNING_KEY.trim()) {
    try {
      const privateKey = parseSigningKey(env.RECEIPT_SIGNING_KEY)
      const publicKey = crypto.createPublicKey(privateKey)
      return { privateKey, publicKey, keyId: 'af-ed25519-env' }
    } catch {
      // Fallback to ephemeral dev key if env value is invalid PEM
    }
  }
  return {
    privateKey: ephemeralPair.privateKey,
    publicKey: ephemeralPair.publicKey,
    keyId: 'af-ed25519-dev',
  }
}

export function getPublicJwks() {
  const { publicKey, keyId } = getSigningKeys()
  const jwk = publicKey.export({ format: 'jwk' })
  return {
    keys: [
      {
        ...jwk,
        kid: keyId,
        alg: 'EdDSA',
        use: 'sig',
      },
    ],
  }
}

export function signReceipt(payload: Record<string, unknown>) {
  const { privateKey, keyId } = getSigningKeys()
  const canonical = JSON.stringify(payload)
  const signature = crypto.sign(null, Buffer.from(canonical, 'utf8'), privateKey)
  return {
    keyId,
    payload,
    canonical,
    signatureB64: signature.toString('base64'),
  }
}

export function verifyReceipt(payload: Record<string, unknown>, signatureB64: string): boolean {
  const { publicKey } = getSigningKeys()
  const canonical = JSON.stringify(payload)
  try {
    return crypto.verify(
      null,
      Buffer.from(canonical, 'utf8'),
      publicKey,
      Buffer.from(signatureB64, 'base64')
    )
  } catch {
    return false
  }
}
