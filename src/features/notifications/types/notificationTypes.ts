export type NotificationTabId =
  | 'overview'
  | 'inbox'
  | 'activity'
  | 'alerts'
  | 'updates'
  | 'announcements'
  | 'preferences'

export type NotificationCategory =
  | 'Agent & Deployment'
  | 'Payments & Billing'
  | 'Users & Subscriptions'
  | 'Security & Alerts'
  | 'System & Platform'
  | 'Announcements'
  | 'Others'

export type NotificationPriority =
  | 'Critical'
  | 'High'
  | 'Medium'
  | 'Low'
  | 'Informational'

export type FrequencyOption = 'Instant' | 'Daily digest' | 'Weekly digest' | 'Off'

export interface NotificationItem {
  id: string
  title: string
  description: string
  category: NotificationCategory
  priority: NotificationPriority
  timestamp: string
  dateOrder: number
  read: boolean
  archived: boolean
  relatedAgent?: string
  relatedRef?: string
  relatedRoute?: string
}

export interface ActivityFeedItem {
  id: string
  actor: string
  event: string
  relatedObject: string
  timestamp: string
  category: string
  agent?: string
  environment?: string
  description: string
}

export interface CenterAlertItem {
  id: string
  title: string
  category: string
  agent: string
  severity: NotificationPriority
  timestamp: string
  status: 'New' | 'Acknowledged' | 'Resolved' | 'Archived'
  description: string
}

export interface SystemUpdateItem {
  id: string
  kind: 'Release' | 'Maintenance' | 'Integration'
  version?: string
  title: string
  date: string
  description: string
  status: 'New' | 'Scheduled' | 'Completed' | 'Informational'
  read: boolean
  details: string[]
}

export interface AnnouncementItem {
  id: string
  title: string
  description: string
  category: string
  priority: NotificationPriority
  publishDate: string
  audience: string
  status: 'Published' | 'Draft' | 'Archived'
  read: boolean
  featured?: boolean
}

export interface NotificationPreferencesState {
  categories: {
    agentUpdates: boolean
    paymentBilling: boolean
    userSubscription: boolean
    securityAlerts: boolean
    systemUpdates: boolean
    workflowExecution: boolean
    payoutsSettlements: boolean
    apiUsage: boolean
  }
  channels: {
    inApp: boolean
    email: boolean
    push: boolean
    slack: boolean
    webhooks: boolean
  }
  frequency: Record<string, FrequencyOption>
  quietHours: {
    enabled: boolean
    startTime: string
    endTime: string
    timezone: string
  }
  thresholds: {
    failureRatePct: number
    responseTimeSec: number
    apiUsagePct: number
    c402SpendAda: number
  }
}
