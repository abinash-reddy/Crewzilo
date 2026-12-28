import { env } from '../../config/env.js'

/**
 * Cardano ChainProvider interface (Koios primary + Demeter fallback).
 * Blockfrost is explicitly forbidden by AGENTFORGE_SPEC.md Section 12.
 */
export interface ChainTip {
  blockNo: number
  slotNo: number
  hash: string
}

export interface ChainProvider {
  readonly name: 'koios' | 'demeter'
  getTip(): Promise<ChainTip>
  getProtocolParams(): Promise<Record<string, unknown>>
  getUtxos(address: string): Promise<Array<Record<string, unknown>>>
  getTx(hash: string): Promise<Record<string, unknown> | null>
  getTxMetadata(hash: string): Promise<Record<string, unknown> | null>
  submitTx(cborHex: string): Promise<string>
}

export class KoiosChainProvider implements ChainProvider {
  public readonly name = 'koios' as const
  private readonly baseUrl: string
  private readonly token: string

  constructor(baseUrl = env.KOIOS_BASE_URL, token = env.KOIOS_API_TOKEN) {
    this.baseUrl = baseUrl.replace(/\/$/, '')
    this.token = token
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.token) h.Authorization = `Bearer ${this.token}`
    return h
  }

  public async getTip(): Promise<ChainTip> {
    const res = await fetch(`${this.baseUrl}/tip`, { headers: this.headers(), signal: AbortSignal.timeout(15_000) })
    if (!res.ok) throw new Error(`Koios getTip failed: ${res.status}`)
    const data = (await res.json()) as Array<{ block_no: number; abs_slot: number; hash: string }>
    return {
      blockNo: data[0]?.block_no ?? 0,
      slotNo: data[0]?.abs_slot ?? 0,
      hash: data[0]?.hash ?? '',
    }
  }

  public async getProtocolParams(): Promise<Record<string, unknown>> {
    const res = await fetch(`${this.baseUrl}/epoch_params`, { headers: this.headers() })
    if (!res.ok) throw new Error(`Koios getProtocolParams failed: ${res.status}`)
    const data = (await res.json()) as Array<Record<string, unknown>>
    return data[0] ?? {}
  }

  public async getUtxos(address: string): Promise<Array<Record<string, unknown>>> {
    const res = await fetch(`${this.baseUrl}/address_utxos`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ _addresses: [address] }),
    })
    if (!res.ok) throw new Error(`Koios getUtxos failed: ${res.status}`)
    return (await res.json()) as Array<Record<string, unknown>>
  }

  public async getTx(hash: string): Promise<Record<string, unknown> | null> {
    const res = await fetch(`${this.baseUrl}/tx_info`, {
      method: 'POST',
      headers: this.headers(),
      // Koios leaves metadata out unless it is asked for.
      body: JSON.stringify({ _tx_hashes: [hash], _metadata: true }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) throw new Error(`Koios getTx failed: ${res.status}`)
    const data = (await res.json()) as Array<Record<string, unknown>>
    return data[0] ?? null
  }

  public async getTxMetadata(hash: string): Promise<Record<string, unknown> | null> {
    const res = await fetch(`${this.baseUrl}/tx_metadata`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ _tx_hashes: [hash] }),
    })
    if (!res.ok) throw new Error(`Koios getTxMetadata failed: ${res.status}`)
    const data = (await res.json()) as Array<Record<string, unknown>>
    return data[0] ?? null
  }

  public async submitTx(cborHex: string): Promise<string> {
    const res = await fetch(`${this.baseUrl}/submittx`, {
      method: 'POST',
      headers: {
        ...this.headers(),
        'Content-Type': 'application/cbor',
      },
      body: Buffer.from(cborHex, 'hex'),
    })
    if (!res.ok) throw new Error(`Koios submitTx failed: ${res.status}`)
    return (await res.text()).replace(/"/g, '').trim()
  }
}

export class DemeterChainProvider implements ChainProvider {
  public readonly name = 'demeter' as const
  private readonly baseUrl: string
  private readonly apiKey: string

  constructor(baseUrl = env.DEMETER_API_URL, apiKey = env.DEMETER_API_KEY) {
    this.baseUrl = baseUrl.replace(/\/$/, '')
    this.apiKey = apiKey
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' }
    if (this.apiKey) h['dmtr-api-key'] = this.apiKey
    return h
  }

  public async getTip(): Promise<ChainTip> {
    if (!this.baseUrl) throw new Error('Demeter fallback is not configured')
    const res = await fetch(`${this.baseUrl}/tip`, { headers: this.headers() })
    if (!res.ok) throw new Error(`Demeter getTip failed: ${res.status}`)
    const d = (await res.json()) as { block_no?: number; slot_no?: number; hash?: string }
    return { blockNo: d.block_no ?? 0, slotNo: d.slot_no ?? 0, hash: d.hash ?? '' }
  }

  public async getProtocolParams(): Promise<Record<string, unknown>> {
    if (!this.baseUrl) throw new Error('Demeter fallback is not configured')
    const res = await fetch(`${this.baseUrl}/protocol-params`, { headers: this.headers() })
    if (!res.ok) throw new Error(`Demeter getProtocolParams failed: ${res.status}`)
    return (await res.json()) as Record<string, unknown>
  }

  public async getUtxos(address: string): Promise<Array<Record<string, unknown>>> {
    if (!this.baseUrl) throw new Error('Demeter fallback is not configured')
    const res = await fetch(`${this.baseUrl}/addresses/${encodeURIComponent(address)}/utxos`, {
      headers: this.headers(),
    })
    if (!res.ok) throw new Error(`Demeter getUtxos failed: ${res.status}`)
    return (await res.json()) as Array<Record<string, unknown>>
  }

  public async getTx(hash: string): Promise<Record<string, unknown> | null> {
    if (!this.baseUrl) throw new Error('Demeter fallback is not configured')
    const res = await fetch(`${this.baseUrl}/txs/${encodeURIComponent(hash)}`, { headers: this.headers() })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`Demeter getTx failed: ${res.status}`)
    return (await res.json()) as Record<string, unknown>
  }

  public async getTxMetadata(hash: string): Promise<Record<string, unknown> | null> {
    if (!this.baseUrl) throw new Error('Demeter fallback is not configured')
    const res = await fetch(`${this.baseUrl}/txs/${encodeURIComponent(hash)}/metadata`, {
      headers: this.headers(),
    })
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`Demeter getTxMetadata failed: ${res.status}`)
    return (await res.json()) as Record<string, unknown>
  }

  public async submitTx(cborHex: string): Promise<string> {
    if (!this.baseUrl) throw new Error('Demeter fallback is not configured')
    const res = await fetch(`${this.baseUrl}/tx/submit`, {
      method: 'POST',
      headers: { ...this.headers(), 'Content-Type': 'application/cbor' },
      body: Buffer.from(cborHex, 'hex'),
    })
    if (!res.ok) throw new Error(`Demeter submitTx failed: ${res.status}`)
    return (await res.text()).replace(/"/g, '').trim()
  }
}

export class FallbackChainProvider implements ChainProvider {
  public readonly name = 'koios' as const
  constructor(
    private readonly primary: ChainProvider = new KoiosChainProvider(),
    private readonly fallback: ChainProvider | null = env.DEMETER_API_URL ? new DemeterChainProvider() : null
  ) {}

  private async run<T>(fn: (p: ChainProvider) => Promise<T>): Promise<T> {
    try {
      return await fn(this.primary)
    } catch (err) {
      if (!this.fallback) throw err
      return fn(this.fallback)
    }
  }

  getTip() {
    return this.run((p) => p.getTip())
  }
  getProtocolParams() {
    return this.run((p) => p.getProtocolParams())
  }
  getUtxos(address: string) {
    return this.run((p) => p.getUtxos(address))
  }
  getTx(hash: string) {
    return this.run((p) => p.getTx(hash))
  }
  getTxMetadata(hash: string) {
    return this.run((p) => p.getTxMetadata(hash))
  }
  submitTx(cborHex: string) {
    return this.run((p) => p.submitTx(cborHex))
  }
}

export const chainProvider = new FallbackChainProvider()
