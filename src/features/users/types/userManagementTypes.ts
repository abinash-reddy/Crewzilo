export type UserManagementTabId =
  | 'overview'
  | 'users'
  | 'customers'
  | 'subscriptions'
  | 'access-roles'
  | 'engagement'
  | 'reports'
  | 'settings'

export type UserAccountType = 'Free' | 'Paid' | 'Team' | 'Enterprise'
export type UserStatus = 'Active' | 'Pending' | 'Suspended' | 'Inactive'
export type CustomerPlanType = 'Free' | 'Starter' | 'Pro' | 'Enterprise'

export interface DemoUserRecord {
  id: string
  name: string
  email: string
  /** Billing account type; 'N/A' for live users (no billing API yet). */
  accountType: UserAccountType | 'N/A'
  role: string
  status: UserStatus
  joinedDate: string
  lastActive: string
}

export interface DemoCustomerRecord {
  id: string
  name: string
  email: string
  customerType: 'Individual' | 'Team' | 'Enterprise'
  plan: CustomerPlanType
  registeredAgents: string[]
  totalExecutions: number
  totalSpentAda: number
  status: 'Active' | 'Cancelled' | 'Trial'
  joinedDate: string
  lastActive: string
  notes: string[]
}

export interface UserRoleItem {
  id: string
  name: string
  description: string
  userCount: number
  isBuiltIn: boolean
  permissions: string[]
}

export interface UserManagementPreferences {
  defaultAccountType: UserAccountType
  defaultRole: string
  registrationEnabled: boolean
  emailVerificationRequired: boolean
  onboardingStatus: 'Guided Demo' | 'Self-Serve'
  activityTracking: boolean
  notesVisibility: 'Team' | 'Admins Only'
  notifications: {
    newUser: boolean
    newCustomer: boolean
    subscriptionCreated: boolean
    subscriptionCancelled: boolean
    customerInactive: boolean
    usageLimitReached: boolean
  }
}

export type UserDataMode = 'demo' | 'live'

export interface UserActionResult {
  ok: boolean
  message: string
}
