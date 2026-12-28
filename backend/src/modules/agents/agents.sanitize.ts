import { AppError } from '../../utils/apiResponse.js'

/**
 * Agent configuration, tool configuration and version snapshots are free-form
 * JSON written by users. Credentials must never be stored there (there is no
 * secrets vault yet) and must never be echoed back. Input containing anything
 * that looks like a credential is rejected; output is redacted as a second
 * line of defence for legacy rows.
 */

/** Keys whose (non-empty, non-boolean) value is treated as a credential. */
const SECRET_KEY =
  /(secret|passw(or)?d|passphrase|api[-_]?key|apikey|access[-_]?key|private[-_]?key|credential|auth[-_]?token|access[-_]?token|refresh[-_]?token|bearer|session[-_]?(id|token)|cookie|^token$|^authorization$)/i

/** Values that look like well-known credential formats wherever they appear. */
const SECRET_VALUE: RegExp[] = [
  /\bsk-(proj-|ant-)?[A-Za-z0-9_-]{16,}/, // OpenAI / Anthropic style keys
  /\bAKIA[0-9A-Z]{16}\b/, // AWS access key id
  /\bgh[pousr]_[A-Za-z0-9]{20,}/, // GitHub tokens
  /\bxox[abposr]-[A-Za-z0-9-]{10,}/, // Slack tokens
  /\bAIza[0-9A-Za-z_-]{30,}/, // Google API keys
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, // PEM private keys
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/, // JWTs
]

export const REDACTED = '[REDACTED]'

function isCredentialValue(value: unknown): boolean {
  return (typeof value === 'string' && value.trim().length > 0) || typeof value === 'number'
}

function looksLikeSecretString(value: string): boolean {
  return SECRET_VALUE.some((re) => re.test(value))
}

/** Path of the first credential-like entry, or null. */
export function findSecret(value: unknown, path = ''): string | null {
  if (typeof value === 'string') {
    return looksLikeSecretString(value) ? path || '(value)' : null
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      const hit = findSecret(value[i], `${path}[${i}]`)
      if (hit) return hit
    }
    return null
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const childPath = path ? `${path}.${key}` : key
      if (SECRET_KEY.test(key) && isCredentialValue(child)) return childPath
      const hit = findSecret(child, childPath)
      if (hit) return hit
    }
  }
  return null
}

/** Throws 400 SECRET_NOT_ALLOWED when the value contains a credential. */
export function assertNoSecrets(value: unknown, field: string): void {
  const hit = findSecret(value)
  if (hit) {
    throw new AppError(
      'Credentials and API keys cannot be stored in agent configuration. Remove the value and configure the integration separately.',
      400,
      'SECRET_NOT_ALLOWED',
      { field: hit === '(value)' ? field : `${field}.${hit}` }
    )
  }
}

/** Deep copy with credential-like keys and values replaced by "[REDACTED]". */
export function redactSecrets<T>(value: T): T {
  if (typeof value === 'string') {
    return (looksLikeSecretString(value) ? REDACTED : value) as T
  }
  if (Array.isArray(value)) {
    return value.map((v) => redactSecrets(v)) as T
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEY.test(key) && isCredentialValue(child) ? REDACTED : redactSecrets(child)
    }
    return out as T
  }
  return value
}

/** Replaces credential-looking substrings (not the whole text) with "[REDACTED]". */
export function redactText(text: string): string {
  let out = text
  for (const re of SECRET_VALUE) out = out.replace(new RegExp(re.source, 'g'), REDACTED)
  return out.replace(/\b(bearer)\s+[A-Za-z0-9._~+/=-]{8,}/gi, `$1 ${REDACTED}`)
}

/** Deep redaction for free-form metadata: keys by name, strings by substring. */
export function redactDeep<T>(value: T): T {
  if (typeof value === 'string') return redactText(value) as T
  if (Array.isArray(value)) return value.map((v) => redactDeep(v)) as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SECRET_KEY.test(key) && isCredentialValue(child) ? REDACTED : redactDeep(child)
    }
    return out as T
  }
  return value
}
