import { env } from '../../config/env.js'

/**
 * Cardano & C402 Integration Service.
 * Uses Koios primary + Demeter fallback (never Blockfrost).
 */
export class CardanoIntegrationService {
  /** Whether a payer may choose a practice payment. Without an address nothing else is possible. */
  public simulationAllowed(): boolean {
    if (!env.PLATFORM_CARDANO_ADDRESS) return true
    return env.CARDANO_ALLOW_SIMULATION && env.CARDANO_NETWORK !== 'mainnet'
  }

  public getStatus() {
    return {
      module: 'cardano',
      network: env.CARDANO_NETWORK,
      provider: 'koios',
      fallbackConfigured: Boolean(env.DEMETER_API_URL),
      minConfirmations: env.CARDANO_MIN_CONFIRMATIONS,
      c402Protocol: 'x402-v2-cardano',
      platformAddressConfigured: Boolean(env.PLATFORM_CARDANO_ADDRESS),
      liveTransactionsEnabled: Boolean(env.PLATFORM_CARDANO_ADDRESS && (env.KOIOS_API_TOKEN || env.DEMETER_API_URL)),
    }
  }
}

export const cardanoIntegrationService = new CardanoIntegrationService()
