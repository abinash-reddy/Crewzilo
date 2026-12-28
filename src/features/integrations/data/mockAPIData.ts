import { brand } from '@/config/brand'
import type { DemoAPIKey, SDKItem } from '@/features/integrations/types/integrationsTypes'

export const INITIAL_DEMO_API_KEYS: DemoAPIKey[] = [
  {
    id: 'key-prod-demo',
    name: 'Production Key',
    maskedPreview: 'sk_live_demo_••••••8f2d',
    environment: 'Production',
    scope: 'agents:read, executions:run',
    expiry: '90 days',
    status: 'Active',
    createdAt: 'Mar 12, 2026',
  },
  {
    id: 'key-dev-demo',
    name: 'Development Key',
    maskedPreview: 'sk_dev_demo_••••••41b3',
    environment: 'Development',
    scope: 'full-sandbox (demo)',
    expiry: 'No expiry',
    status: 'Active',
    createdAt: 'Mar 04, 2026',
  },
  {
    id: 'key-test-demo',
    name: 'Testing Key',
    maskedPreview: 'sk_test_demo_••••••9c7e',
    environment: 'Testing',
    scope: 'agents:read',
    expiry: '30 days',
    status: 'Inactive',
    createdAt: 'Feb 20, 2026',
  },
]

export const QUICK_DOCS_TOPICS = [
  {
    id: 'overview',
    title: 'API Overview',
    summary:
      'RESTful JSON APIs designed for discovering agents, running executions, and reading analytics.',
    example: `GET /api/v1/agents
Accept: application/json
Authorization: Bearer YOUR_API_KEY`,
  },
  {
    id: 'auth',
    title: 'Authentication',
    summary:
      'Pass your environment-scoped Bearer token over HTTPS. Rotate keys regularly and never embed keys in client bundles.',
    example: `Authorization: Bearer YOUR_API_KEY`,
  },
  {
    id: 'rate-limits',
    title: 'Rate Limits',
    summary:
      'Demo Pro plan illustrates 2,000,000 monthly requests with burst protection per API key.',
    example: `X-RateLimit-Limit: 120/min (Illustrative)
X-RateLimit-Remaining: 118`,
  },
  {
    id: 'errors',
    title: 'Error Codes',
    summary:
      'Standard HTTP status codes: 400 Invalid JSON, 401 Unauthorized, 402 C402 Payment Required, 429 Rate Limited.',
    example: `{
  "success": false,
  "error": { "code": "PAYMENT_REQUIRED_402", "message": "C402 demo quota" }
}`,
  },
  {
    id: 'c402',
    title: 'C402 Payments',
    summary:
      'HTTP 402 challenge-response flow for usage-based Cardano micropayments (planned integration).',
    example: `X-C402-Quote: 0.04 ADA (Preview Spec)`,
  },
  {
    id: 'webhooks',
    title: 'Webhooks Guide',
    summary:
      'Subscribe to execution.completed, workflow.finished, and payment.settled events with signature verification.',
    example: `{
  "event": "execution.completed",
  "agentId": "agent_demo_001"
}`,
  },
]

export const PLANNED_SDKS: SDKItem[] = [
  {
    id: 'sdk-react',
    name: 'React',
    version: 'v1.2.0 (Planned)',
    description: `Hooks and UI primitives for embedding ${brand.name} agents.`,
    installCommand: 'npm install @agentforge/react',
    badgeColor: 'bg-cyan-50 border-cyan-200 text-cyan-700',
  },
  {
    id: 'sdk-node',
    name: 'Node.js',
    version: 'v1.2.0 (Planned)',
    description: 'Server-side client for agent execution and C402 webhooks.',
    installCommand: 'npm install @agentforge/node',
    badgeColor: 'bg-emerald-50 border-emerald-200 text-emerald-700',
  },
  {
    id: 'sdk-python',
    name: 'Python',
    version: 'v1.2.0 (Planned)',
    description: 'Async Python SDK for AI workflows and batch evaluations.',
    installCommand: 'pip install agentforge',
    badgeColor: 'bg-sky-50 border-sky-200 text-sky-700',
  },
  {
    id: 'sdk-ts',
    name: 'TypeScript',
    version: 'v1.2.0 (Planned)',
    description: 'Fully typed schemas and manifest builders.',
    installCommand: 'npm install @agentforge/typescript',
    badgeColor: 'bg-orange-50 border-orange-200 text-orange-700',
  },
]

export const API_USAGE_SERIES: Record<
  '7D' | '30D' | '90D',
  { date: string; success: number; failed: number; avgMs: number }[]
> = {
  '7D': [
    { date: 'Mon', success: 42000, failed: 320, avgMs: 410 },
    { date: 'Tue', success: 46500, failed: 290, avgMs: 405 },
    { date: 'Wed', success: 44100, failed: 310, avgMs: 425 },
    { date: 'Thu', success: 51200, failed: 270, avgMs: 415 },
    { date: 'Fri', success: 48900, failed: 340, avgMs: 430 },
    { date: 'Sat', success: 39800, failed: 210, avgMs: 395 },
    { date: 'Sun', success: 43500, failed: 240, avgMs: 408 },
  ],
  '30D': [
    { date: 'Mar 1', success: 31000, failed: 290, avgMs: 460 },
    { date: 'Mar 6', success: 36500, failed: 270, avgMs: 445 },
    { date: 'Mar 11', success: 40200, failed: 310, avgMs: 435 },
    { date: 'Mar 16', success: 43800, failed: 260, avgMs: 425 },
    { date: 'Mar 21', success: 46900, failed: 240, avgMs: 420 },
    { date: 'Mar 26', success: 51200, failed: 220, avgMs: 412 },
    { date: 'Mar 29', success: 54800, failed: 210, avgMs: 405 },
  ],
  '90D': [
    { date: 'Jan', success: 340000, failed: 2900, avgMs: 455 },
    { date: 'Feb', success: 410000, failed: 2400, avgMs: 435 },
    { date: 'Mar', success: 490000, failed: 2100, avgMs: 420 },
  ],
}
