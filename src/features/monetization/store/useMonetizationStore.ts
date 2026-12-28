import { create } from 'zustand'
import {
  INITIAL_COUPONS,
  INITIAL_MONETIZATION_SETTINGS,
  INITIAL_PLANS,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_USAGE_LIMITS,
} from '@/features/monetization/data/mockMonetizationData'
import type {
  CouponRecord,
  MonetizationPlan,
  MonetizationSettings,
  PlanStatus,
  SubscriptionRecord,
  UsageLimitsConfig,
} from '@/features/monetization/types/monetizationTypes'

const STORAGE_KEY = 'agentforge_monetization_v1'

interface PersistedMonetizationState {
  plans: MonetizationPlan[]
  subscriptions: SubscriptionRecord[]
  coupons: CouponRecord[]
  usageLimits: UsageLimitsConfig
  settings: MonetizationSettings
}

function loadInitial(): PersistedMonetizationState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedMonetizationState>
      if (
        Array.isArray(parsed.plans) &&
        Array.isArray(parsed.subscriptions) &&
        Array.isArray(parsed.coupons) &&
        parsed.usageLimits &&
        parsed.settings
      ) {
        return {
          plans: parsed.plans,
          subscriptions: parsed.subscriptions,
          coupons: parsed.coupons,
          usageLimits: parsed.usageLimits,
          settings: parsed.settings,
        }
      }
    }
  } catch {
    // Fallback
  }
  return {
    plans: INITIAL_PLANS,
    subscriptions: INITIAL_SUBSCRIPTIONS,
    coupons: INITIAL_COUPONS,
    usageLimits: INITIAL_USAGE_LIMITS,
    settings: INITIAL_MONETIZATION_SETTINGS,
  }
}

function persist(state: PersistedMonetizationState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

interface MonetizationStore extends PersistedMonetizationState {
  upsertPlan: (plan: Omit<MonetizationPlan, 'id'>, existingId?: string) => void
  duplicatePlan: (id: string) => void
  setPlanStatus: (id: string, status: PlanStatus) => void
  cancelSubscription: (id: string) => void
  reactivateSubscription: (id: string) => void
  changeSubscriptionPlan: (id: string, nextPlan: string, nextAda: number) => void
  updateUsageLimits: (patch: Partial<UsageLimitsConfig>) => void
  upsertCoupon: (
    coupon: Omit<CouponRecord, 'id' | 'redemptions'>,
    existingId?: string
  ) => void
  toggleCouponStatus: (id: string) => void
  deleteCoupon: (id: string) => void
  updateSettings: (patch: Partial<MonetizationSettings>) => void
}

const initial = loadInitial()

export const useMonetizationStore = create<MonetizationStore>((set, get) => ({
  ...initial,

  upsertPlan: (planInput, existingId) => {
    const s = get()
    const nextPlans = existingId
      ? s.plans.map((p) =>
          p.id === existingId ? { ...p, ...planInput } : p
        )
      : [...s.plans, { ...planInput, id: `plan-${Date.now()}` }]
    persist({ ...s, plans: nextPlans })
    set({ plans: nextPlans })
  },

  duplicatePlan: (id) => {
    const s = get()
    const target = s.plans.find((p) => p.id === id)
    if (!target) return
    const copy: MonetizationPlan = {
      ...target,
      id: `plan-${Date.now()}`,
      name: `${target.name} Copy`,
      status: 'Inactive',
      popular: false,
      isDefaultFree: false,
    }
    const nextPlans = [...s.plans, copy]
    persist({ ...s, plans: nextPlans })
    set({ plans: nextPlans })
  },

  setPlanStatus: (id, status) => {
    const s = get()
    const nextPlans = s.plans.map((p) =>
      p.id === id ? { ...p, status } : p
    )
    persist({ ...s, plans: nextPlans })
    set({ plans: nextPlans })
  },

  cancelSubscription: (id) => {
    const s = get()
    const nextSubs = s.subscriptions.map((sub) =>
      sub.id === id
        ? { ...sub, status: 'Cancelled' as const, nextRenewal: '—' }
        : sub
    )
    persist({ ...s, subscriptions: nextSubs })
    set({ subscriptions: nextSubs })
  },

  reactivateSubscription: (id) => {
    const s = get()
    const nextSubs = s.subscriptions.map((sub) =>
      sub.id === id
        ? { ...sub, status: 'Active' as const, nextRenewal: 'Apr 30, 2026' }
        : sub
    )
    persist({ ...s, subscriptions: nextSubs })
    set({ subscriptions: nextSubs })
  },

  changeSubscriptionPlan: (id, nextPlan, nextAda) => {
    const s = get()
    const nextSubs = s.subscriptions.map((sub) =>
      sub.id === id ? { ...sub, plan: nextPlan, amountAda: nextAda } : sub
    )
    persist({ ...s, subscriptions: nextSubs })
    set({ subscriptions: nextSubs })
  },

  updateUsageLimits: (patch) => {
    const s = get()
    const nextLimits = { ...s.usageLimits, ...patch }
    persist({ ...s, usageLimits: nextLimits })
    set({ usageLimits: nextLimits })
  },

  upsertCoupon: (couponInput, existingId) => {
    const s = get()
    const nextCoupons = existingId
      ? s.coupons.map((c) =>
          c.id === existingId ? { ...c, ...couponInput } : c
        )
      : [
          { ...couponInput, id: `cpn-${Date.now()}`, redemptions: 0 },
          ...s.coupons,
        ]
    persist({ ...s, coupons: nextCoupons })
    set({ coupons: nextCoupons })
  },

  toggleCouponStatus: (id) => {
    const s = get()
    const nextCoupons = s.coupons.map((c) =>
      c.id === id
        ? { ...c, status: c.status === 'Active' ? ('Inactive' as const) : ('Active' as const) }
        : c
    )
    persist({ ...s, coupons: nextCoupons })
    set({ coupons: nextCoupons })
  },

  deleteCoupon: (id) => {
    const s = get()
    const nextCoupons = s.coupons.filter((c) => c.id !== id)
    persist({ ...s, coupons: nextCoupons })
    set({ coupons: nextCoupons })
  },

  updateSettings: (patch) => {
    const s = get()
    const nextSettings = { ...s.settings, ...patch }
    persist({ ...s, settings: nextSettings })
    set({ settings: nextSettings })
  },
}))
