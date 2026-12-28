export const LOVELACE_PER_ADA = 1_000_000

/** Smallest on-chain payment the C402 challenge endpoint accepts (1 ADA). */
export const MIN_ONCHAIN_LOVELACE = 1_000_000

export interface RunSplit {
  lovelace: number
  platformFee: number
  developerShare: number
}

/** ADA typed by a person -> whole lovelace, or null when it is not a usable amount. */
export function adaToLovelace(input: string): number | null {
  const trimmed = input.trim()
  if (!/^\d+(\.\d{1,6})?$/.test(trimmed)) return null
  const lovelace = Math.round(Number(trimmed) * LOVELACE_PER_ADA)
  return Number.isSafeInteger(lovelace) && lovelace > 0 ? lovelace : null
}

/**
 * The ledger's capture rule (backend ledger.service captureHold), without a
 * provider cost: the fee is floored to whole lovelace and the developer gets
 * the rest, so the two parts always add back up to the payment.
 */
export function splitRun(lovelace: number, platformFeeBps: number): RunSplit {
  const platformFee = Math.floor((lovelace * platformFeeBps) / 10_000)
  return { lovelace, platformFee, developerShare: lovelace - platformFee }
}

export function formatLovelace(value: number): string {
  return value.toLocaleString('en-US')
}

/** Lovelace -> ADA with no trailing zeros ("2.5", "0.000001"). */
export function formatAda(lovelace: number): string {
  return (lovelace / LOVELACE_PER_ADA).toLocaleString('en-US', { maximumFractionDigits: 6 })
}
