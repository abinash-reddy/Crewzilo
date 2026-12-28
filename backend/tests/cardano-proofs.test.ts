import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, describe, it } from 'node:test'
import { createApp } from '../src/app.js'
import { dbPool } from '../src/config/database.js'
import { blake2b224, decodeCbor, formatAddress, parseAddress, sigStructure, verifyCip8 } from '../src/modules/cardano/cip8.js'
import { verifySettlement } from '../src/modules/c402/settlement.js'

// --- a tiny wallet: signs the way CIP-30 signData does ---------------------
const head = (major: number, n: number) => (n < 24 ? Buffer.from([(major << 5) | n]) : Buffer.from([(major << 5) | 24, n]))
const bytes = (b: Buffer) =>
  Buffer.concat([b.length < 256 ? head(2, b.length) : Buffer.from([0x59, b.length >> 8, b.length & 255]), b])
const text = (s: string) => Buffer.concat([head(3, s.length), Buffer.from(s)])

function wallet(network = 0) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
  const pub = Buffer.from(publicKey.export({ format: 'jwk' }).x!, 'base64url')
  // Type 0 base address: payment key hash + stake key hash.
  const raw = Buffer.concat([Buffer.from([network]), blake2b224(pub), crypto.randomBytes(28)])
  const sign = (message: string, signedAddress = raw) => {
    const header = Buffer.concat([head(5, 2), Buffer.from([0x01, 0x27]), text('address'), bytes(signedAddress)])
    const payload = Buffer.from(message)
    const signature = crypto.sign(null, sigStructure(header, payload), privateKey)
    return {
      signatureHex: Buffer.concat([
        head(4, 4), bytes(header), head(5, 1), text('hashed'), Buffer.from([0xf4]), bytes(payload), bytes(signature),
      ]).toString('hex'),
      // {1: 1, 3: -8, -1: 6, -2: pub}
      keyHex: Buffer.concat([Buffer.from([0xa4, 0x01, 0x01, 0x03, 0x27, 0x20, 0x06, 0x21]), bytes(pub)]).toString('hex'),
    }
  }
  return { raw, address: formatAddress(raw), sign }
}
const MESSAGE = `AgentForge Wallet Link\nNonce: ${'ab'.repeat(32)}`

describe('CIP-8 wallet proof', () => {
  it('blake2b-224 and address text match the published CIP-19 test vector', () => {
    const pub = Buffer.from('73fea80d424276ad0978d4fe5310e8bc2d485f5f6bb3bf87612989f112ad5a7d', 'hex')
    const enterprise = Buffer.concat([Buffer.from([0x61]), blake2b224(pub)])
    assert.equal(formatAddress(enterprise), 'addr1vx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzers66hrl8')
  })

  it('accepts a real signature, for hex and bech32 addresses', () => {
    const w = wallet()
    const p = w.sign(MESSAGE)
    for (const address of [w.address, w.raw.toString('hex')]) {
      assert.deepEqual(verifyCip8({ address, message: MESSAGE, network: 'preprod', ...p }), { ok: true, address: w.address })
    }
    assert.ok(parseAddress(w.address).equals(w.raw))
  })

  it('rejects every kind of forged proof', () => {
    const victim = wallet()
    const thief = wallet()
    const check = (address: string, message: string, p: { signatureHex: string; keyHex: string }, network: 'preprod' | 'mainnet' = 'preprod') => {
      const r = verifyCip8({ address, message, network, ...p })
      return r.ok ? 'ok' : r.reason
    }
    // The thief signs with their own key but claims the victim's address.
    assert.equal(check(victim.address, MESSAGE, thief.sign(MESSAGE, victim.raw)), 'KEY_MISMATCH')
    assert.equal(check(victim.address, MESSAGE, thief.sign(MESSAGE)), 'ADDRESS_MISMATCH')
    assert.equal(check(victim.address, MESSAGE, victim.sign('another message')), 'MESSAGE_MISMATCH')
    assert.equal(check(victim.address, MESSAGE, victim.sign(MESSAGE), 'mainnet'), 'WRONG_NETWORK')
    const good = victim.sign(MESSAGE)
    const flipped = good.signatureHex.slice(0, -2) + (good.signatureHex.endsWith('00') ? '01' : '00')
    assert.equal(check(victim.address, MESSAGE, { ...good, signatureHex: flipped }), 'BAD_SIGNATURE')
    assert.equal(check(victim.address, MESSAGE, { signatureHex: 'ab'.repeat(40), keyHex: 'cd'.repeat(40) }), 'MALFORMED_PROOF')
  })

  it('the CBOR reader refuses truncated, oversized and deeply nested input', () => {
    for (const hex of ['5820aa', '1b7fffffffffffffff', '81'.repeat(40) + '01', '0101', '9b00ffffffffffffff'])
      assert.throws(() => decodeCbor(Buffer.from(hex, 'hex')))
  })
})

describe('C402 on-chain settlement check', () => {
  const nonce = 'cd'.repeat(32)
  const txHash = 'ef'.repeat(32)
  const payTo = wallet().address
  const want = { txHash, nonce, payTo, amountLovelace: 2_000_000n, minConfirmations: 3 }
  const tx = (over: Record<string, unknown> = {}) => ({
    tx_hash: txHash,
    block_height: 100,
    outputs: [{ payment_addr: { bech32: payTo }, value: '2000000' }],
    metadata: { '402': { nonce } },
    ...over,
  })
  const chain = (t: Record<string, unknown> | null, blockNo = 110) => ({
    getTx: async () => t,
    getTip: async () => ({ blockNo, slotNo: 0, hash: '' }),
  })
  const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c

  it('accepts a confirmed payment that carries the nonce', async () => {
    assert.deepEqual(await verifySettlement(chain(tx()), want), { paidLovelace: '2000000', confirmations: 11, blockHeight: 100 })
    // The same code sent as an ordinary wallet message (CIP-20).
    const viaMessage = await verifySettlement(chain(tx({ metadata: { '674': { msg: [nonce] } } })), want)
    assert.equal(viaMessage.confirmations, 11)
  })

  it('refuses unknown, underpaid, borrowed and unconfirmed transactions', async () => {
    await assert.rejects(verifySettlement(chain(null), want), code('TX_NOT_FOUND'))
    await assert.rejects(
      verifySettlement(chain(tx({ outputs: [{ payment_addr: { bech32: payTo }, value: '1999999' }] })), want), code('TX_AMOUNT_MISMATCH'))
    await assert.rejects(
      verifySettlement(chain(tx({ outputs: [{ payment_addr: { bech32: wallet().address }, value: '9000000' }] })), want), code('TX_AMOUNT_MISMATCH'))
    await assert.rejects(verifySettlement(chain(tx({ metadata: null })), want), code('TX_NONCE_MISMATCH'))
    await assert.rejects(verifySettlement(chain(tx({ metadata: { '721': { nonce } } })), want), code('TX_NONCE_MISMATCH'))
    await assert.rejects(verifySettlement(chain(tx(), 101), want), code('TX_PENDING_CONFIRMATIONS'))
    await assert.rejects(
      verifySettlement({ getTx: async () => { throw new Error('down') }, getTip: async () => ({ blockNo: 1, slotNo: 0, hash: '' }) }, want),
      code('CHAIN_UNAVAILABLE'))
  })
})

describe('POST /cardano/wallets/verify', () => {
  let server: Server
  let baseUrl = ''
  const userIds: string[] = []

  before(async () => {
    await new Promise<void>((resolve) => {
      server = createApp().listen(0, () => resolve())
    })
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`
  })
  after(async () => {
    await dbPool.query('DELETE FROM audit_logs WHERE actor_user_id = ANY($1::uuid[])', [userIds])
    await dbPool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds])
    await new Promise<void>((resolve) => server.close(() => resolve()))
    await dbPool.end()
  })

  async function signUp() {
    const username = `wlink_${crypto.randomBytes(5).toString('hex')}`
    const password = 'WalletLink123!'
    const post = async (path: string, body: unknown, token?: string) => {
      const res = await fetch(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      })
      return { status: res.status, body: (await res.json()) as { data: any; error?: { code: string } } }
    }
    const reg = await post('/auth/register', {
      fullName: 'Wallet Link', username, email: `${username}@example.invalid`, password, passwordConfirmation: password,
    })
    assert.equal(reg.status, 201)
    userIds.push(reg.body.data.user.id)
    const token = (await post('/auth/login', { identifier: username, password })).body.data.accessToken as string
    return {
      challenge: async () => (await post('/cardano/wallets/challenge', {}, token)).body.data as { nonce: string; message: string },
      verify: (nonce: string, address: string, proof: { signatureHex: string; keyHex: string }) =>
        post('/cardano/wallets/verify', { nonce, address, signature: proof.signatureHex, key: proof.keyHex }, token),
    }
  }
  const ownerOf = async (address: string) =>
    (await dbPool.query<{ user_id: string }>('SELECT user_id FROM wallet_links WHERE address = $1', [address])).rows[0]?.user_id

  it('links a proven wallet once and never hands it to someone without its key', async () => {
    const mine = wallet()
    const owner = await signUp()
    const c1 = await owner.challenge()
    const linked = await owner.verify(c1.nonce, mine.address, mine.sign(c1.message))
    assert.ok(linked.status < 300, JSON.stringify(linked.body))
    assert.equal(await ownerOf(mine.address), userIds[0])
    assert.equal((await owner.verify(c1.nonce, mine.address, mine.sign(c1.message))).body.error?.code, 'CHALLENGE_REUSED')

    const thief = await signUp()
    const c2 = await thief.challenge()
    const forged = await thief.verify(c2.nonce, mine.address, wallet().sign(c2.message, mine.raw))
    assert.equal(forged.status, 422)
    assert.equal(forged.body.error?.code, 'WALLET_KEY_MISMATCH')
    assert.equal(await ownerOf(mine.address), userIds[0])
  })
})
