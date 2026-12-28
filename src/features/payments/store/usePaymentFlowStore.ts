import { create } from 'zustand'

/** What the visitor was looking at when they opened the payment screen. */
export interface PaymentFlowContext {
  agentName: string
  /** Price per run in ADA as published by the agent, or null when it is free. */
  priceAda: number | null
}

interface PaymentFlowState {
  open: boolean
  context: PaymentFlowContext | null
  show: (context?: PaymentFlowContext) => void
  hide: () => void
}

/** UI state only: whether the "how a paid run settles" side screen is open. */
export const usePaymentFlowStore = create<PaymentFlowState>((set) => ({
  open: false,
  context: null,
  show: (context) => set({ open: true, context: context ?? null }),
  hide: () => set({ open: false }),
}))
