import { create } from 'zustand'
import {
  DEFAULT_PAYOUT_SETTINGS,
  INITIAL_WALLET_TRANSACTIONS,
} from '@/features/wallet/data/mockWalletData'
import type {
  PayoutSettingsState,
  WalletTransaction,
} from '@/features/wallet/types/walletTypes'

const WALLET_SETTINGS_KEY = 'agentforge_wallet_settings_v1'
const WALLET_CONNECTED_KEY = 'agentforge_wallet_connected_v1'

interface WalletStoreState {
  walletConnected: boolean
  payoutSettings: PayoutSettingsState
  transactions: WalletTransaction[]

  connectWalletDemo: () => void
  disconnectWalletDemo: () => void
  updatePayoutSettings: (next: PayoutSettingsState) => void
  createDemoPayout: (amountAda: number, destination: string) => WalletTransaction
  createDemoTransfer: (
    recipient: string,
    amountAda: number
  ) => WalletTransaction
}

function readStoredSettings(): PayoutSettingsState {
  try {
    const raw = window.localStorage.getItem(WALLET_SETTINGS_KEY)
    if (!raw) return DEFAULT_PAYOUT_SETTINGS
    return JSON.parse(raw) as PayoutSettingsState
  } catch {
    return DEFAULT_PAYOUT_SETTINGS
  }
}

function readStoredConnected(): boolean {
  try {
    const raw = window.localStorage.getItem(WALLET_CONNECTED_KEY)
    return raw === null ? true : raw === 'true'
  } catch {
    return true
  }
}

export const useWalletStore = create<WalletStoreState>((set) => ({
  walletConnected:
    typeof window !== 'undefined' ? readStoredConnected() : true,
  payoutSettings:
    typeof window !== 'undefined'
      ? readStoredSettings()
      : DEFAULT_PAYOUT_SETTINGS,
  transactions: INITIAL_WALLET_TRANSACTIONS,

  connectWalletDemo: () => {
    try {
      window.localStorage.setItem(WALLET_CONNECTED_KEY, 'true')
    } catch {
      // ignore
    }
    set({ walletConnected: true })
  },

  disconnectWalletDemo: () => {
    try {
      window.localStorage.setItem(WALLET_CONNECTED_KEY, 'false')
    } catch {
      // ignore
    }
    set({ walletConnected: false })
  },

  updatePayoutSettings: (next) => {
    try {
      window.localStorage.setItem(WALLET_SETTINGS_KEY, JSON.stringify(next))
    } catch {
      // ignore
    }
    set({ payoutSettings: next })
  },

  createDemoPayout: (amountAda, destination) => {
    const tx: WalletTransaction = {
      id: `TX-DEMO-${Math.floor(1088 + Math.random() * 900)}`,
      type: 'Payout',
      description: `Payout Request (Demo → ${destination.slice(0, 12)}...)`,
      amountAda,
      isPositive: false,
      status: 'Demo',
      dateLabel: 'Just now',
      dateGroup: '7D',
      note: 'Local demonstration payout request. No real Cardano transaction was initiated.',
    }
    set((state) => ({
      transactions: [tx, ...state.transactions],
    }))
    return tx
  },

  createDemoTransfer: (recipient, amountAda) => {
    const tx: WalletTransaction = {
      id: `TX-DEMO-${Math.floor(1088 + Math.random() * 900)}`,
      type: 'Transfer',
      description: `Demo Transfer (→ ${recipient.slice(0, 14)})`,
      amountAda,
      isPositive: false,
      status: 'Demo',
      dateLabel: 'Just now',
      dateGroup: '7D',
      note: 'Local demonstration transfer. No real ADA was sent.',
    }
    set((state) => ({
      transactions: [tx, ...state.transactions],
    }))
    return tx
  },
}))
