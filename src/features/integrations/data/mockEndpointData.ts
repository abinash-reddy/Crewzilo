import { brand } from '@/config/brand'
import type { APIEndpointDoc } from '@/features/integrations/types/integrationsTypes'

export const MOCK_ENDPOINTS: APIEndpointDoc[] = [
  {
    id: 'ep-get-agents',
    category: 'Agents',
    method: 'GET',
    path: '/api/v1/agents',
    description: 'Get a list of your published and draft AI agents (Illustrative).',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [
      { name: 'category', type: 'string', description: 'Optional category filter' },
      { name: 'limit', type: 'number', description: 'Max items (default 20)' },
    ],
    sampleResponse: `{
  "success": true,
  "data": [
    {
      "id": "agent_demo_001",
      "name": "CodeGen Pro",
      "status": "active"
    }
  ]
}`,
  },
  {
    id: 'ep-post-agents',
    category: 'Agents',
    method: 'POST',
    path: '/api/v1/agents',
    description: 'Create a new AI agent manifest in your workspace (Illustrative).',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [],
    sampleRequestBody: `{
  "name": "CodeGen Pro",
  "category": "Coding",
  "model": "gemini-2.5-flash"
}`,
    sampleResponse: `{
  "success": true,
  "data": {
    "id": "agent_demo_002",
    "status": "draft"
  }
}`,
  },
  {
    id: 'ep-get-agent-id',
    category: 'Agents',
    method: 'GET',
    path: '/api/v1/agents/:id',
    description: 'Fetch metadata and configuration for a single agent.',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [{ name: 'id', type: 'string', description: 'Agent identifier' }],
    sampleResponse: `{
  "success": true,
  "data": {
    "id": "agent_demo_001",
    "name": "CodeGen Pro",
    "pricingModel": "C402"
  }
}`,
  },
  {
    id: 'ep-post-executions',
    category: 'Executions',
    method: 'POST',
    path: '/api/v1/executions',
    description: 'Trigger a sandboxed agent execution (Illustrative).',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [],
    sampleRequestBody: `{
  "agentId": "agent_demo_001",
  "prompt": "Generate a TypeScript debounce hook"
}`,
    sampleResponse: `{
  "success": true,
  "executionId": "exec_demo_901",
  "status": "completed",
  "tokens": 412
}`,
  },
  {
    id: 'ep-get-execution-id',
    category: 'Executions',
    method: 'GET',
    path: '/api/v1/executions/:id',
    description: 'Retrieve execution output and token metrics.',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [{ name: 'id', type: 'string', description: 'Execution ID' }],
    sampleResponse: `{
  "success": true,
  "executionId": "exec_demo_901",
  "durationMs": 420
}`,
  },
  {
    id: 'ep-get-workflows',
    category: 'Workflows',
    method: 'GET',
    path: '/api/v1/workflows',
    description: 'List multi-agent orchestration workflows.',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [],
    sampleResponse: `{
  "success": true,
  "data": [{ "id": "wf_demo_01", "name": "AI Content Creation Pipeline" }]
}`,
  },
  {
    id: 'ep-post-workflows',
    category: 'Workflows',
    method: 'POST',
    path: '/api/v1/workflows',
    description: 'Create or trigger a multi-agent workflow (Illustrative).',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [],
    sampleRequestBody: `{
  "name": "Research Digest",
  "trigger": "manual"
}`,
    sampleResponse: `{
  "success": true,
  "workflowId": "wf_demo_02",
  "status": "queued"
}`,
  },
  {
    id: 'ep-get-analytics',
    category: 'Analytics',
    method: 'GET',
    path: '/api/v1/analytics',
    description: 'Retrieve aggregated demo usage and latency metrics.',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [{ name: 'range', type: 'string', description: '7d | 30d | 90d' }],
    sampleResponse: `{
  "success": true,
  "totalCalls": 1240000,
  "avgResponseMs": 420
}`,
  },
  {
    id: 'ep-get-payments',
    category: 'Payments (C402)',
    method: 'GET',
    path: '/api/v1/payments',
    description: 'List C402 usage-based payment records (Planned integration).',
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [],
    sampleResponse: `{
  "success": true,
  "protocol": "C402",
  "totalAda": 52.0
}`,
  },
  {
    id: 'ep-post-webhooks',
    category: 'Webhooks',
    method: 'POST',
    path: '/api/v1/webhooks',
    description: `Register a webhook endpoint for ${brand.name} events (Demo).`,
    authRequirement: 'Bearer YOUR_API_KEY',
    parameters: [],
    sampleRequestBody: `{
  "event": "execution.completed",
  "url": "https://example.invalid/webhook/agent"
}`,
    sampleResponse: `{
  "success": true,
  "webhookId": "wh_demo_01",
  "status": "active"
}`,
  },
]
