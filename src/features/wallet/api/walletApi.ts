import { brand } from '@/config/brand'
import { ApiError, authorizedRequest } from '@/features/auth/api/authorizedRequest'
import { useAuthStore } from '@/features/auth/store/useAuthStore'

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? 'http://localhost:4000/api/v1'

export interface WalletBalance {
  creditsInrPaise: number
  adaLovelace: number
  heldInrPaise: number
  heldAdaLovelace: number
  devPayableInrPaise: number
  devPayableAdaLovelace: number
}

export interface WalletTransaction {
  id: string
  tx_type: string
  currency: 'INR' | 'ADA'
  amount_minor: string
  description: string | null
  reference_type: string | null
  reference_id: string | null
  created_at: string
}

export interface CardanoStatus {
  network: string
  provider: string
  fallbackConfigured: boolean
  minConfirmations: number
  platformAddress: string | null
  /** True when this server also accepts practice payments, in which no ADA moves. */
  simulationAllowed?: boolean
}

export interface LinkedWallet {
  id: string
  network: string
  address: string
  stake_address: string | null
  wallet_name: string | null
  verified_at: string
  is_primary: boolean
}

export interface RazorpayOrder {
  id: string
  razorpay_order_id: string
  amount_paise: string
  currency: string
  status: string
  receipt: string
  created_at: string
}

export interface C402Challenge {
  x402Version: number
  accepts: Array<{
    scheme: string
    network: string
    maxAmountRequired: string
    payTo: string
    resource: string
    nonce: string
    expiresAt: string
  }>
}

export const walletApi = {
  getBalance() {
    return authorizedRequest<{ balance: WalletBalance }>('/wallet/balance')
  },
  getTransactions() {
    return authorizedRequest<{ transactions: WalletTransaction[] }>('/wallet/transactions')
  },
  getSubscriptions() {
    return authorizedRequest<{
      plans: Array<Record<string, unknown>>
      subscriptions: Array<Record<string, unknown>>
      entitlements: Array<Record<string, unknown>>
    }>('/wallet/subscriptions')
  },
  createRazorpayOrder(amountPaise: number) {
    return authorizedRequest<{ order: RazorpayOrder; keyId: string | null; mode: string }>(
      '/payments/razorpay/orders',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ amountPaise }),
      }
    )
  },
  getTopUpOptions() {
    return authorizedRequest<{
      razorpay: { configured: boolean; keyId: string | null }
      sandbox: boolean
      adaInrRate: number
      isTestnetRate: boolean
    }>('/wallet/topup-options')
  },
  /** Sandbox credits: only offered by servers without a payment gateway, never in production. */
  addTestCredits(amountPaise: number) {
    return authorizedRequest<{ balance: WalletBalance; sandbox: boolean }>('/wallet/test-topup', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ amountPaise }),
    })
  },
  verifyRazorpayPayment(input: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }) {
    return authorizedRequest<{ verified: boolean; credited: boolean; amountPaise: number; balance: WalletBalance }>(
      '/payments/razorpay/verify',
      { method: 'POST', body: JSON.stringify(input) }
    )
  },
  /**
   * POST /c402/challenge answers with HTTP 402 by design (the payment request
   * is the body), so it cannot go through the normal success envelope.
   */
  async createC402Challenge(resource: string, amountLovelace: number): Promise<C402Challenge['accepts'][number]> {
    const store = useAuthStore.getState()
    const send = (token: string | null) =>
      fetch(`${API_BASE}/c402/challenge`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ resource, amountLovelace }),
      })
    let res: Response
    try {
      res = await send(store.accessToken)
      if (res.status === 401) {
        const token = await store.refreshAccessToken()
        if (token) res = await send(token)
      }
    } catch {
      throw new ApiError(`Cannot reach the ${brand.name} API. Check that the backend is running.`, 0, 'NETWORK_ERROR')
    }
    const json = (await res.json().catch(() => null)) as (Partial<C402Challenge> & { error?: { message?: string; code?: string } }) | null
    const accept = json?.accepts?.[0]
    if (res.status !== 402 || !accept) {
      throw new ApiError(json?.error?.message || `The payment request could not be created (status ${res.status}).`, res.status, json?.error?.code)
    }
    return accept
  },
  /** The server checks the transaction (on chain when it has an address) and signs a receipt. */
  settleC402(input: { nonce: string; txHash: string; agentId?: string; simulate?: boolean }) {
    return authorizedRequest<{
      receipt: { receiptId: string; mode: 'on-chain' | 'simulation'; amountLovelace: number; txHash: string; [k: string]: unknown }
      signatureB64: string
      keyId: string
    }>('/c402/settle', { method: 'POST', body: JSON.stringify(input) })
  },
  getCardanoStatus() {
    return authorizedRequest<CardanoStatus>('/cardano/status')
  },
  getLinkedWallets() {
    return authorizedRequest<{ wallets: LinkedWallet[] }>('/cardano/wallets')
  },
  createWalletChallenge() {
    return authorizedRequest<{
      challengeId: string
      nonce: string
      message: string
      expiresAt: string
    }>('/cardano/wallets/challenge', { method: 'POST' })
  },
  /** The server checks the wallet's signature before it links the address. */
  verifyWallet(input: { nonce: string; address: string; signature: string; key: string; walletName?: string }) {
    return authorizedRequest<{ wallet: LinkedWallet }>('/cardano/wallets/verify', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  },
  createDepositIntent(amountLovelace: number) {
    return authorizedRequest<{
      intent: { id: string; status: string; amount_minor: string; expires_at: string }
      payTo: string | null
      network: string
      minConfirmations: number
    }>('/cardano/deposits/intent', {
      method: 'POST',
      headers: { 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ amountLovelace }),
    })
  },
  verifyReceipt(payload: Record<string, unknown>, signatureB64: string) {
    return authorizedRequest<{ valid: boolean }>('/receipts/verify', {
      method: 'POST',
      body: JSON.stringify({ payload, signatureB64 }),
    })
  },
  adminGrantCredits(input: {
    userId: string
    currency: 'INR' | 'ADA'
    amountMinor: number
    reason: string
  }) {
    return authorizedRequest<{ grant: { transactionId: string; deduplicated: boolean } }>(
      '/admin/grant-credits',
      {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify(input),
      }
    )
  },
  adminReconcile() {
    return authorizedRequest<{
      healthy: boolean
      mismatches: Array<{
        id: string
        account_key: string
        currency: string
        stored: string
        computed: string
      }>
    }>('/admin/reconcile')
  },
}
