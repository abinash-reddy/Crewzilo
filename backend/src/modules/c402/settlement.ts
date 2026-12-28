import { AppError } from '../../utils/apiResponse.js'
import type { ChainProvider } from '../cardano/chainProvider.js'

/**
 * Metadata labels that may carry the challenge nonce: C402's own, and CIP-20
 * (674), the plain message field that wallets such as Eternl let people fill in.
 */
export const C402_METADATA_LABELS = ['402', '674']

export interface SettlementExpectation {
  txHash: string
  nonce: string
  payTo: string
  amountLovelace: bigint
  minConfirmations: number
}

export interface SettlementProof {
  paidLovelace: string
  confirmations: number
  blockHeight: number
}

interface TxInfo {
  tx_hash?: string
  block_height?: number | null
  outputs?: Array<{ payment_addr?: { bech32?: string }; value?: string | number }>
  metadata?: unknown
}

function containsText(node: unknown, text: string, depth = 0): boolean {
  if (depth > 8) return false
  if (typeof node === 'string') return node === text
  if (Array.isArray(node)) return node.some((n) => containsText(n, text, depth + 1))
  if (node && typeof node === 'object') return Object.values(node).some((n) => containsText(n, text, depth + 1))
  return false
}

/** Everything stored under those labels, in any shape the indexers use. */
function nonceMetadata(metadata: unknown): unknown {
  if (Array.isArray(metadata)) {
    return metadata.filter((m) => m && typeof m === 'object' && C402_METADATA_LABELS.includes(String((m as { key?: unknown }).key)))
  }
  if (metadata && typeof metadata === 'object') return C402_METADATA_LABELS.map((label) => (metadata as Record<string, unknown>)[label])
  return undefined
}

/**
 * Looks the transaction up on chain and checks that it really pays this
 * challenge: enough ADA to the platform address, enough confirmations, and the
 * challenge nonce in its metadata. Without the nonce anyone could claim another
 * customer's public payment as their own.
 */
export async function verifySettlement(
  chain: Pick<ChainProvider, 'getTx' | 'getTip'>,
  want: SettlementExpectation
): Promise<SettlementProof> {
  let tx: TxInfo | null
  let tipHeight: number
  try {
    const [info, tip] = await Promise.all([chain.getTx(want.txHash), chain.getTip()])
    tx = info as TxInfo | null
    tipHeight = tip.blockNo
  } catch {
    throw new AppError('The Cardano network could not be reached. Nothing was settled; try again shortly.', 503, 'CHAIN_UNAVAILABLE')
  }
  if (!tx || typeof tx.block_height !== 'number') {
    throw new AppError('This transaction is not on the Cardano network yet', 404, 'TX_NOT_FOUND')
  }
  if (typeof tx.tx_hash === 'string' && tx.tx_hash.toLowerCase() !== want.txHash.toLowerCase()) {
    throw new AppError('The Cardano network returned a different transaction', 502, 'CHAIN_RESPONSE_INVALID')
  }
  const paid = (tx.outputs ?? [])
    .filter((o) => o.payment_addr?.bech32 === want.payTo)
    .reduce((sum, o) => sum + BigInt(o.value ?? 0), 0n)
  if (paid < want.amountLovelace) {
    throw new AppError('This transaction does not pay the requested amount to the platform address', 422, 'TX_AMOUNT_MISMATCH')
  }
  if (!containsText(nonceMetadata(tx.metadata), want.nonce)) {
    throw new AppError('This transaction does not carry the payment challenge in its metadata', 422, 'TX_NONCE_MISMATCH')
  }
  const confirmations = Math.max(0, tipHeight - tx.block_height + 1)
  if (confirmations < want.minConfirmations) {
    throw new AppError(
      `Waiting for confirmations (${confirmations} of ${want.minConfirmations})`,
      409,
      'TX_PENDING_CONFIRMATIONS',
      { confirmations, required: want.minConfirmations }
    )
  }
  return { paidLovelace: paid.toString(), confirmations, blockHeight: tx.block_height }
}
