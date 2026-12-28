import { brand } from '@/config/brand'
export type CodeExampleTab = 'REST API' | 'JavaScript' | 'Python'

export const CODE_EXAMPLES: Record<
  CodeExampleTab,
  {
    title: string
    explanation: string
    relatedSlug: string
    code: string
  }
> = {
  'REST API': {
    title: 'POST /api/v1/executions (Demo)',
    explanation:
      `Send an illustrative HTTP POST request to execute an ${brand.name} agent using a placeholder Bearer token.`,
    relatedSlug: 'api-and-webhooks',
    code: `POST https://api.agentforge.invalid/api/v1/executions
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json

{
  "agentId": "codegen-pro",
  "input": "Create a React login component",
  "stream": false
}`,
  },
  JavaScript: {
    title: 'Fetch Execution Example (Demo)',
    explanation:
      'Demonstrates calling the placeholder executions endpoint from JavaScript/TypeScript.',
    relatedSlug: 'api-and-webhooks',
    code: `// Execute an AI agent (Demo Example)
const response = await fetch(
  "https://api.agentforge.invalid/api/v1/executions",
  {
    method: "POST",
    headers: {
      "Authorization": "Bearer YOUR_API_KEY",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      agentId: "codegen-pro",
      input: "Create a React login component",
    }),
  }
);

const data = await response.json();`,
  },
  Python: {
    title: 'Python HTTP Client Example (Demo)',
    explanation:
      'Demonstrates invoking an agent from Python using standard JSON payloads and placeholder credentials.',
    relatedSlug: 'api-and-webhooks',
    code: `# Execute an AI agent (Demo Example)
import requests

response = requests.post(
    "https://api.agentforge.invalid/api/v1/executions",
    headers={"Authorization": "Bearer YOUR_API_KEY"},
    json={
        "agentId": "codegen-pro",
        "input": "Create a React login component",
    },
    timeout=30,
)
print(response.json())`,
  },
}
