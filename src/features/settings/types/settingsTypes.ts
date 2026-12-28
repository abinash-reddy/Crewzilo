export type SettingsTabId =
  | 'profile'
  | 'account'
  | 'security'
  | 'preferences'
  | 'integrations'
  | 'billing'
  | 'api'
  | 'privacy'

export type DemoThemeMode = 'light' | 'dark' | 'system'

export interface DemoProfile {
  avatarUrl: string
  avatarPresetColor: string
  fullName: string
  username: string
  email: string
  phone: string
  title: string
  bio: string
  location: string
  websiteUrl: string
  linkedinUrl: string
  githubUrl: string
  xUrl: string
  otherSocialUrl: string
  skills: string[]
  interests: string[]
  categories: string[]
}

export interface DemoAccountInfo {
  emailFrequency: 'Instant' | 'Daily Digest' | 'Weekly Digest'
  marketingOptIn: boolean
  region: string
  language: string
  timezone: string
  defaultWorkspace: string
  createdAt: string
  status: 'Active (Demo)' | 'Deactivated Preview (Demo)'
}

export interface DemoSession {
  id: string
  device: string
  browser: string
  location: string
  lastActive: string
  isCurrent: boolean
}

export interface DemoLoginEvent {
  id: string
  timestamp: string
  device: string
  location: string
  ipPlaceholder: string
  status: 'Success' | 'Failed'
}

export interface DemoSecurityState {
  twoFactorEnabled: boolean
  lastPasswordChangeLabel: string
  sessions: DemoSession[]
  loginEvents: DemoLoginEvent[]
}

export interface DemoPreferences {
  theme: DemoThemeMode
  language: string
  timezone: string
  defaultWorkspace: string
  notifications: {
    productAnnouncements: boolean
    agentExecutionAlerts: boolean
    workflowUpdates: boolean
    paymentNotifications: boolean
    securityAlerts: boolean
    teamActivity: boolean
    weeklySummaries: boolean
  }
  accessibility: {
    reducedMotion: boolean
    compactLayout: boolean
    increasedContrast: boolean
  }
}

export interface DemoIntegration {
  id: string
  name: 'GitHub' | 'Google Drive' | 'Slack' | 'Notion' | 'Firebase' | 'Zapier'
  description: string
  category: string
  connected: boolean
  connectedAccountPlaceholder: string
  lastSynced: string
}

export type DemoPlanId = 'free' | 'starter' | 'pro' | 'enterprise'

export interface DemoPlanOption {
  id: DemoPlanId
  name: string
  priceLabel: string
  executionsLimit: string
  highlights: string[]
  popular?: boolean
}

export interface DemoInvoice {
  id: string
  date: string
  planName: string
  amountAda: string
  status: 'Paid (Demo)' | 'Settled (Demo)'
}

export interface DemoApiKey {
  id: string
  name: string
  maskedValue: string
  environment: 'Production' | 'Development' | 'Testing'
  scopes: string[]
  createdAt: string
  lastUsed: string
  status: 'Active' | 'Revoked'
}

export interface DemoPrivacySettings {
  publicProfileVisible: boolean
  displayEmailVisible: boolean
  activityVisible: boolean
  usageAnalytics: boolean
  productCommunications: boolean
}
