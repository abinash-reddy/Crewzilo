import type {
  WebhookDeliveryLog,
  WebhookRecord,
} from '@/features/integrations/types/integrationsTypes'

export const WEBHOOK_EVENT_OPTIONS = [
  'agent.created',
  'agent.updated',
  'execution.started',
  'execution.completed',
  'execution.failed',
  'workflow.finished',
  'payment.created',
  'payment.settled',
]

export const INITIAL_WEBHOOKS: WebhookRecord[] = [
  {
    id: 'wh-1',
    name: 'Agent Execution Hook',
    event: 'execution.completed',
    destinationUrl: 'https://example.invalid/webhook/agent',
    status: 'Active',
    lastTriggered: '2 mins ago (Demo)',
  },
  {
    id: 'wh-2',
    name: 'C402 Settlement Hook',
    event: 'payment.settled',
    destinationUrl: 'https://example.invalid/webhook/payment',
    status: 'Active',
    lastTriggered: '14 mins ago (Demo)',
  },
  {
    id: 'wh-3',
    name: 'Workflow Completion Hook',
    event: 'workflow.finished',
    destinationUrl: 'https://example.invalid/webhook/workflow',
    status: 'Paused',
    lastTriggered: 'Yesterday (Demo)',
  },
]

export const INITIAL_DELIVERY_LOGS: WebhookDeliveryLog[] = [
  {
    id: 'dlv-1',
    webhookId: 'wh-1',
    event: 'execution.completed',
    statusCode: 200,
    durationMs: 142,
    timestamp: 'Today, 10:24 AM',
    note: 'Simulated delivery payload accepted (Demo).',
  },
  {
    id: 'dlv-2',
    webhookId: 'wh-2',
    event: 'payment.settled',
    statusCode: 200,
    durationMs: 118,
    timestamp: 'Today, 09:45 AM',
    note: 'Simulated C402 settlement webhook (Demo).',
  },
]
