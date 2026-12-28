import crypto from 'node:crypto'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/apiResponse.js'

/**
 * AES-256-GCM encryption for user-managed provider credentials.
 *
 * - The master key lives outside the database (AI_CREDENTIAL_ENCRYPTION_KEY,
 *   32 bytes as base64 or 64 hex characters). There is no fallback key: when it
 *   is missing or malformed, credential storage is disabled.
 * - Every record has a fresh 96-bit IV and stores the key version, so the key
 *   can be rotated by adding a new version.
 * - Additional authenticated data binds a ciphertext to its owner and provider,
 *   so a row copied to another user or provider fails to decrypt.
 */

export interface EncryptedSecret {
  ciphertext: string
  iv: string
  authTag: string
  keyVersion: number
}

function parseKey(raw: string): Buffer | null {
  const value = raw.trim()
  if (!value) return null
  if (/^[0-9a-f]{64}$/i.test(value)) return Buffer.from(value, 'hex')
  try {
    const buf = Buffer.from(value, 'base64')
    return buf.length === 32 ? buf : null
  } catch {
    return null
  }
}

export function credentialKey(raw = env.AI_CREDENTIAL_ENCRYPTION_KEY): Buffer | null {
  return parseKey(raw)
}

export function credentialStorageEnabled(): boolean {
  return credentialKey() !== null
}

function requireKey(): Buffer {
  const key = credentialKey()
  if (!key) {
    throw new AppError(
      'Saving provider credentials is disabled: AI_CREDENTIAL_ENCRYPTION_KEY is not configured on the server',
      503,
      'CREDENTIAL_STORAGE_DISABLED'
    )
  }
  return key
}

const aad = (userId: string, provider: string) => Buffer.from(`agentforge:ai-credential:v1:${userId}:${provider}`, 'utf8')

export function encryptSecret(plaintext: string, userId: string, provider: string): EncryptedSecret {
  const key = requireKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  cipher.setAAD(aad(userId, provider))
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    keyVersion: env.AI_CREDENTIAL_KEY_VERSION,
  }
}

export function decryptSecret(secret: EncryptedSecret, userId: string, provider: string): string {
  const key = requireKey()
  if (secret.keyVersion !== env.AI_CREDENTIAL_KEY_VERSION) {
    // Only one key version is loaded at a time; older rows must be re-saved after rotation.
    throw new AppError('This credential was encrypted with a retired key; save it again', 409, 'CREDENTIAL_KEY_ROTATED')
  }
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(secret.iv, 'base64'))
    decipher.setAAD(aad(userId, provider))
    decipher.setAuthTag(Buffer.from(secret.authTag, 'base64'))
    return Buffer.concat([decipher.update(Buffer.from(secret.ciphertext, 'base64')), decipher.final()]).toString('utf8')
  } catch {
    throw new AppError('Stored credential could not be decrypted', 500, 'CREDENTIAL_DECRYPT_FAILED')
  }
}

/** Last four characters only, e.g. "…a1B2". Never more of the key. */
export function keyHint(plaintext: string): string {
  return `…${plaintext.slice(-4)}`
}
