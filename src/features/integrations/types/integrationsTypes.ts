export type APICenterTab =
  | 'overview'
  | 'providers'
  | 'keys'
  | 'endpoints'
  | 'webhooks'
  | 'sdks'
  | 'integrations'

export type APIKeyEnvironment = 'Development' | 'Testing' | 'Production'
export type APIKeyStatus = 'Active' | 'Inactive' | 'Revoked'

export interface DemoAPIKey {
  id: string
  name: string
  maskedPreview: string
  environment: APIKeyEnvironment
  scope: string
  expiry: string
  status: APIKeyStatus
  createdAt: string
}

export type EndpointCategory =
  | 'Agents'
  | 'Executions'
  | 'Workflows'
  | 'Analytics'
  | 'Payments (C402)'
  | 'Webhooks'

export interface APIEndpointDoc {
  id: string
  category: EndpointCategory
  method: 'GET' | 'POST'
  path: string
  description: string
  authRequirement: string
  parameters: { name: string; type: string; description: string }[]
  sampleRequestBody?: string
  sampleResponse: string
}

export interface SDKItem {
  id: string
  name: string
  version: string
  description: string
  installCommand: string
  badgeColor: string
}

export interface IntegrationApp {
  id: string
  name: string
  description: string
  category: string
  connected: boolean
  capabilities: string[]
}

export type WebhookStatus = 'Active' | 'Paused' | 'Failed'

export interface WebhookRecord {
  id: string
  name: string
  event: string
  destinationUrl: string
  status: WebhookStatus
  lastTriggered: string
}

export interface WebhookDeliveryLog {
  id: string
  webhookId: string
  event: string
  statusCode: number
  durationMs: number
  timestamp: string
  note: string
}
