export type MonetizationTabId =
  | 'overview'
  | 'pricing-plans'
  | 'subscriptions'
  | 'usage-limits'
  | 'coupons'
  | 'analytics'
  | 'settings'

export type PlanStatus = 'Active' | 'Inactive' | 'Archived'
export type BillingInterval = 'Monthly' | 'Yearly' | 'Pay per Use'
export type DemoCurrency = 'ADA' | 'USD'

export interface MonetizationPlan {
  id: string
  name: string
  badge: string
  description: string
  price: number
  isCustomPrice?: boolean
  currency: DemoCurrency
  billingInterval: BillingInterval
  executionAllowance: string
  usageLimit: number
  features: string[]
  supportLevel: string
  c402Available: boolean
  status: PlanStatus
  popular?: boolean
  isDefaultFree?: boolean
}

export type SubscriptionStatus = 'Active' | 'Cancelled' | 'Trial'

export interface SubscriptionRecord {
  id: string
  customer: string
  agent: string
  plan: string
  amountAda: number
  billingInterval: BillingInterval
  status: SubscriptionStatus
  startDate: string
  nextRenewal: string
}

export interface CouponRecord {
  id: string
  name: string
  code: string
  discountType: 'Percentage' | 'Fixed'
  discountValue: number
  expirationDate: string
  maxRedemptions: number
  redemptions: number
  applicablePlans: string[]
  status: 'Active' | 'Inactive'
}

export interface UsageLimitsConfig {
  maxExecutions: number
  dailyLimit: number
  monthlyLimit: number
  spendingLimitAda: number
  alertThresholdPct: number
}

export interface MonetizationSettings {
  enablePaidPlans: boolean
  enableC402Billing: boolean
  defaultCurrency: DemoCurrency
  platformFeePct: number
  billingInterval: BillingInterval
  minBillingAda: number
  trialPeriodDays: number
  renewalReminderDays: number
  gracePeriodDays: number
  cancellationPolicy: 'End of Cycle' | 'Immediate (Demo)'
  c402Metering: 'Per Execution' | 'Per 1K Tokens'
  c402SettlementFrequency: 'Daily' | 'Weekly' | 'Monthly'
  c402MinSettlementAda: number
  notifications: {
    newSubscriber: boolean
    cancellation: boolean
    paymentReceived: boolean
    renewalReminder: boolean
    usageLimitReached: boolean
  }
}
