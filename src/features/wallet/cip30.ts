/** The part of the CIP-30 wallet API this app uses. */
interface Cip30Api {
  getNetworkId(): Promise<number>
  getUsedAddresses(): Promise<string[]>
  getUnusedAddresses(): Promise<string[]>
  getChangeAddress(): Promise<string>
  signData(address: string, payloadHex: string): Promise<{ signature: string; key: string }>
}

interface Cip30Provider {
  name: string
  icon?: string
  apiVersion: string
  enable(): Promise<Cip30Api>
}

export interface InstalledWallet {
  id: string
  name: string
  provider: Cip30Provider
}

/** Cardano wallets installed in this browser (Lace, Eternl and others). */
export function installedWallets(): InstalledWallet[] {
  const cardano = (window as { cardano?: Record<string, unknown> }).cardano
  if (!cardano) return []
  const seen = new Set<string>()
  const found: InstalledWallet[] = []
  for (const [id, value] of Object.entries(cardano)) {
    const provider = value as Partial<Cip30Provider> | null
    if (!provider || typeof provider.enable !== 'function' || typeof provider.name !== 'string') continue
    if (seen.has(provider.name)) continue
    seen.add(provider.name)
    found.push({ id, name: provider.name, provider: provider as Cip30Provider })
  }
  return found
}

const toHex = (text: string) =>
  Array.from(new TextEncoder().encode(text), (b) => b.toString(16).padStart(2, '0')).join('')

export interface WalletProof {
  address: string
  signature: string
  key: string
}

/**
 * Asks the wallet to sign `message` with the key of one of its addresses. This
 * only proves ownership: nothing is spent and no key leaves the wallet.
 */
export async function signOwnership(wallet: InstalledWallet, message: string, mainnet: boolean): Promise<WalletProof> {
  const api = await wallet.provider.enable()
  if (((await api.getNetworkId()) === 1) !== mainnet) {
    throw new Error(`${wallet.name} is on the wrong network. Switch it to ${mainnet ? 'mainnet' : 'the preprod testnet'} and try again.`)
  }
  const address = (await api.getUsedAddresses())[0] ?? (await api.getUnusedAddresses())[0] ?? (await api.getChangeAddress())
  if (!address) throw new Error(`${wallet.name} did not share an address.`)
  const { signature, key } = await api.signData(address, toHex(message))
  return { address, signature, key }
}

/** Wallets reject with plain objects such as { code, info }, not Errors. */
export function describeWalletError(err: unknown): string {
  if (err instanceof Error) return err.message
  const info = (err as { info?: unknown } | null)?.info
  return typeof info === 'string' && info ? info : 'The wallet closed the request.'
}
