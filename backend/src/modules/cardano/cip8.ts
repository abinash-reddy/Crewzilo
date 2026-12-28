import crypto from 'node:crypto'
import { blake2b } from '@noble/hashes/blake2.js'
import { bech32 } from '@scure/base'

/**
 * CIP-8 / CIP-30 `signData` verification.
 *
 * A wallet proves it owns an address by signing a message with the address's
 * key. The proof is a COSE_Sign1 structure (the signature) plus a COSE_Key (the
 * Ed25519 public key), both CBOR. It is accepted only when all of these hold:
 *   1. the Ed25519 signature is valid for that public key;
 *   2. the signed payload is exactly the challenge message we issued;
 *   3. the public key hashes to the address's payment (or stake) credential;
 *   4. the address in the signed header is the address being linked;
 *   5. the address belongs to the configured network.
 */

type Cbor = number | string | boolean | null | Buffer | Cbor[] | Map<Cbor, Cbor>

const MAX_DEPTH = 16

/** Minimal CBOR reader: definite and indefinite lengths, no floats. */
export function decodeCbor(buf: Buffer): Cbor {
  let pos = 0
  const need = (n: number) => {
    if (n < 0 || pos + n > buf.length) throw new Error('CBOR: unexpected end of data')
  }
  const readLength = (info: number): number => {
    if (info < 24) return info
    const size = info === 24 ? 1 : info === 25 ? 2 : info === 26 ? 4 : info === 27 ? 8 : 0
    if (!size) throw new Error('CBOR: invalid length')
    need(size)
    const value = size === 8 ? Number(buf.readBigUInt64BE(pos)) : buf.readUIntBE(pos, size)
    pos += size
    if (!Number.isSafeInteger(value)) throw new Error('CBOR: number too large')
    return value
  }
  const atBreak = () => {
    need(1)
    if (buf[pos] !== 0xff) return false
    pos += 1
    return true
  }
  const read = (depth: number): Cbor => {
    if (depth > MAX_DEPTH) throw new Error('CBOR: nested too deeply')
    need(1)
    const head = buf[pos++]
    const major = head >> 5
    const info = head & 31
    const indefinite = info === 31
    if (major === 7) {
      if (info === 20) return false
      if (info === 21) return true
      if (info === 22 || info === 23) return null
      throw new Error('CBOR: unsupported simple value')
    }
    if (indefinite && (major < 2 || major === 6)) throw new Error('CBOR: invalid indefinite length')
    if (major === 0) return readLength(info)
    if (major === 1) return -1 - readLength(info)
    if (major === 6) {
      readLength(info) // tag number: not needed here
      return read(depth + 1)
    }
    if (major === 2 || major === 3) {
      if (indefinite) {
        const chunks: Buffer[] = []
        while (!atBreak()) {
          const chunk = read(depth + 1)
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8'))
        }
        const joined = Buffer.concat(chunks)
        return major === 2 ? joined : joined.toString('utf8')
      }
      const len = readLength(info)
      need(len)
      const slice = buf.subarray(pos, pos + len)
      pos += len
      return major === 2 ? Buffer.from(slice) : slice.toString('utf8')
    }
    const count = indefinite ? Infinity : readLength(info)
    if (major === 4) {
      const items: Cbor[] = []
      while (items.length < count && !(indefinite && atBreak())) items.push(read(depth + 1))
      return items
    }
    const map = new Map<Cbor, Cbor>()
    for (let i = 0; i < count && !(indefinite && atBreak()); i++) {
      const key = read(depth + 1)
      map.set(key, read(depth + 1))
    }
    return map
  }
  const value = read(0)
  if (pos !== buf.length) throw new Error('CBOR: trailing bytes')
  return value
}

function cborHead(major: number, len: number): Buffer {
  if (len < 24) return Buffer.from([(major << 5) | len])
  if (len < 256) return Buffer.from([(major << 5) | 24, len])
  const out = Buffer.alloc(3)
  out[0] = (major << 5) | 25
  out.writeUInt16BE(len, 1)
  return out
}
const cborBytes = (b: Buffer) => Buffer.concat([cborHead(2, b.length), b])
const cborText = (s: string) => Buffer.concat([cborHead(3, Buffer.byteLength(s)), Buffer.from(s, 'utf8')])

/** The exact bytes a COSE_Sign1 signature covers. */
export function sigStructure(protectedHeader: Buffer, payload: Buffer): Buffer {
  return Buffer.concat([
    cborHead(4, 4),
    cborText('Signature1'),
    cborBytes(protectedHeader),
    cborBytes(Buffer.alloc(0)),
    cborBytes(payload),
  ])
}

export const blake2b224 = (data: Uint8Array): Buffer => Buffer.from(blake2b(data, { dkLen: 28 }))

const isHex = (s: string) => /^(?:[0-9a-f]{2})+$/i.test(s)

/** Accepts the hex form wallets return as well as addr… / stake… text. */
export function parseAddress(input: string): Buffer {
  const text = input.trim()
  if (isHex(text)) return Buffer.from(text, 'hex')
  const { prefix, words } = bech32.decode(text as `${string}1${string}`, 200)
  if (!/^(addr|stake)(_test)?$/.test(prefix)) throw new Error('Not a Cardano address')
  return Buffer.from(bech32.fromWords(words))
}

export function formatAddress(raw: Buffer): string {
  const prefix = `${raw[0] >> 4 >= 14 ? 'stake' : 'addr'}${(raw[0] & 15) === 1 ? '' : '_test'}`
  return bech32.encode(prefix, bech32.toWords(raw), 200)
}

/** Key hashes that may sign for this address. Script credentials cannot. */
function signingKeyHashes(raw: Buffer): Buffer[] {
  const type = raw[0] >> 4
  const hashes: Buffer[] = []
  // Even payment types (0, 2, 4, 6) carry a payment key hash; 14 is a stake key address.
  if ([0, 2, 4, 6, 14].includes(type) && raw.length >= 29) hashes.push(raw.subarray(1, 29))
  return hashes
}

export type Cip8Failure =
  | 'MALFORMED_PROOF'
  | 'MESSAGE_MISMATCH'
  | 'ADDRESS_MISMATCH'
  | 'KEY_MISMATCH'
  | 'WRONG_NETWORK'
  | 'BAD_SIGNATURE'

export type Cip8Result = { ok: true; address: string } | { ok: false; reason: Cip8Failure }

const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex')

export function verifyCip8(input: {
  address: string
  message: string
  signatureHex: string
  keyHex: string
  network: 'preprod' | 'preview' | 'mainnet'
}): Cip8Result {
  const fail = (reason: Cip8Failure): Cip8Result => ({ ok: false, reason })
  let raw: Buffer
  let protectedHeader: Buffer
  let unprotected: Cbor
  let payload: Buffer
  let signature: Buffer
  let publicKey: Buffer
  let signedAddress: Cbor | undefined
  try {
    if (!isHex(input.signatureHex) || !isHex(input.keyHex)) return fail('MALFORMED_PROOF')
    raw = parseAddress(input.address)
    const sign1 = decodeCbor(Buffer.from(input.signatureHex, 'hex'))
    if (!Array.isArray(sign1) || sign1.length !== 4) return fail('MALFORMED_PROOF')
    const [p, u, body, sig] = sign1
    if (!Buffer.isBuffer(p) || !Buffer.isBuffer(body) || !Buffer.isBuffer(sig) || sig.length !== 64) return fail('MALFORMED_PROOF')
    protectedHeader = p
    unprotected = u
    payload = body
    signature = sig
    const header = decodeCbor(protectedHeader)
    if (!(header instanceof Map) || header.get(1) !== -8) return fail('MALFORMED_PROOF') // alg must be EdDSA
    signedAddress = header.get('address')
    const key = decodeCbor(Buffer.from(input.keyHex, 'hex'))
    if (!(key instanceof Map)) return fail('MALFORMED_PROOF')
    const x = key.get(-2)
    // kty OKP (1), crv Ed25519 (6)
    if (key.get(1) !== 1 || key.get(-1) !== 6 || !Buffer.isBuffer(x) || x.length !== 32) return fail('MALFORMED_PROOF')
    publicKey = x
  } catch {
    return fail('MALFORMED_PROOF')
  }

  if (raw.length < 29) return fail('ADDRESS_MISMATCH')
  if (((raw[0] & 15) === 1) !== (input.network === 'mainnet')) return fail('WRONG_NETWORK')
  if (!Buffer.isBuffer(signedAddress) || !signedAddress.equals(raw)) return fail('ADDRESS_MISMATCH')

  const expected = Buffer.from(input.message, 'utf8')
  const hashed = unprotected instanceof Map && unprotected.get('hashed') === true
  if (!payload.equals(hashed ? blake2b224(expected) : expected)) return fail('MESSAGE_MISMATCH')

  const keyHash = blake2b224(publicKey)
  if (!signingKeyHashes(raw).some((h) => h.equals(keyHash))) return fail('KEY_MISMATCH')

  const keyObject = crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, publicKey]),
    format: 'der',
    type: 'spki',
  })
  if (!crypto.verify(null, sigStructure(protectedHeader, payload), keyObject, signature)) return fail('BAD_SIGNATURE')
  return { ok: true, address: formatAddress(raw) }
}
