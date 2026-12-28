import { create } from 'zustand'
import { INITIAL_DEMO_API_KEYS } from '@/features/integrations/data/mockAPIData'
import { INITIAL_INTEGRATIONS } from '@/features/integrations/data/mockIntegrationData'
import {
  INITIAL_DELIVERY_LOGS,
  INITIAL_WEBHOOKS,
} from '@/features/integrations/data/mockWebhookData'
import type {
  APIKeyEnvironment,
  DemoAPIKey,
  IntegrationApp,
  WebhookDeliveryLog,
  WebhookRecord,
  WebhookStatus,
} from '@/features/integrations/types/integrationsTypes'

interface IntegrationsState {
  // Demo API Keys kept strictly in-memory (never persisted to localStorage)
  apiKeys: DemoAPIKey[]
  integrations: IntegrationApp[]
  webhooks: WebhookRecord[]
  deliveryLogs: WebhookDeliveryLog[]

  createDemoKey: (params: {
    name: string
    environment: APIKeyEnvironment
    scope: string
    expiry: string
  }) => DemoAPIKey
  toggleKeyStatus: (id: string) => void
  deleteDemoKey: (id: string) => void

  toggleIntegration: (id: string) => void

  createWebhook: (params: {
    name: string
    event: string
    destinationUrl: string
    status: WebhookStatus
  }) => void
  updateWebhook: (
    id: string,
    patch: Partial<Omit<WebhookRecord, 'id'>>
  ) => void
  toggleWebhookPause: (id: string) => void
  deleteWebhook: (id: string) => void
  simulateWebhookTest: (id: string) => WebhookDeliveryLog | null
}

export const useIntegrationsStore = create<IntegrationsState>((set, get) => ({
  apiKeys: INITIAL_DEMO_API_KEYS,
  integrations: INITIAL_INTEGRATIONS,
  webhooks: INITIAL_WEBHOOKS,
  deliveryLogs: INITIAL_DELIVERY_LOGS,

  createDemoKey: ({ name, environment, scope, expiry }) => {
    const prefix =
      environment === 'Production'
        ? 'sk_live_demo_'
        : environment === 'Testing'
          ? 'sk_test_demo_'
          : 'sk_dev_demo_'
    const suffix = Math.random().toString(16).slice(2, 6)
    const created: DemoAPIKey = {
      id: `key-demo-${Date.now().toString(36)}`,
      name: name.trim() || 'Simulated Key',
      maskedPreview: `${prefix}••••••${suffix}`,
      environment,
      scope,
      expiry,
      status: 'Active',
      createdAt: 'Just now',
    }
    set((s) => ({ apiKeys: [created, ...s.apiKeys] }))
    return created
  },

  toggleKeyStatus: (id) =>
    set((s) => ({
      apiKeys: s.apiKeys.map((k) =>
        k.id === id
          ? { ...k, status: k.status === 'Active' ? 'Inactive' : 'Active' }
          : k
      ),
    })),

  deleteDemoKey: (id) =>
    set((s) => ({
      apiKeys: s.apiKeys.filter((k) => k.id !== id),
    })),

  toggleIntegration: (id) =>
    set((s) => ({
      integrations: s.integrations.map((int) =>
        int.id === id ? { ...int, connected: !int.connected } : int
      ),
    })),

  createWebhook: ({ name, event, destinationUrl, status }) => {
    const record: WebhookRecord = {
      id: `wh-${Date.now().toString(36)}`,
      name: name.trim() || 'Custom Webhook',
      event,
      destinationUrl:
        destinationUrl.trim() || 'https://example.invalid/webhook/custom',
      status,
      lastTriggered: 'Never (Demo)',
    }
    set((s) => ({ webhooks: [record, ...s.webhooks] }))
  },

  updateWebhook: (id, patch) =>
    set((s) => ({
      webhooks: s.webhooks.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    })),

  toggleWebhookPause: (id) =>
    set((s) => ({
      webhooks: s.webhooks.map((w) =>
        w.id === id
          ? { ...w, status: w.status === 'Active' ? 'Paused' : 'Active' }
          : w
      ),
    })),

  deleteWebhook: (id) =>
    set((s) => ({
      webhooks: s.webhooks.filter((w) => w.id !== id),
    })),

  simulateWebhookTest: (id) => {
    const wh = get().webhooks.find((w) => w.id === id)
    if (!wh) return null
    const log: WebhookDeliveryLog = {
      id: `dlv-${Date.now().toString(36)}`,
      webhookId: wh.id,
      event: wh.event,
      statusCode: 200,
      durationMs: 128,
      timestamp: 'Just now',
      note: `Local simulated test for ${wh.event} (no HTTP request sent).`,
    }
    set((s) => ({
      deliveryLogs: [log, ...s.deliveryLogs],
      webhooks: s.webhooks.map((w) =>
        w.id === id ? { ...w, lastTriggered: 'Just now (Demo)' } : w
      ),
    }))
    return log
  },
}))
