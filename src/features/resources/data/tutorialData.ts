import { brand } from '@/config/brand'
import type { TutorialItem } from '@/features/resources/types/resourcesTypes'

export const POPULAR_TUTORIALS: TutorialItem[] = [
  {
    slug: 'build-your-first-ai-agent',
    title: 'Build Your First AI Agent',
    description: 'A complete step-by-step guide.',
    duration: '12:34',
    level: 'Beginner',
    steps: [
      'Open the AI Agent Creation Studio from the Developer Sidebar.',
      'Fill in Agent Name, Short Description, Category, and up to 5 Tags.',
      'Select a demonstration model (e.g. Gemini 2.5 Flash) and write system instructions.',
      'Enable Code Execution and Web Search tools, then inspect the workflow graph.',
      'Test responses in the Live Preview panel and confirm demo publishing.',
    ],
    relatedSlugs: ['create-multi-agent-workflow', 'integrate-agentforge-apis'],
  },
  {
    slug: 'create-multi-agent-workflow',
    title: 'Create a Multi-Agent Workflow',
    description: 'Connect multiple agents and tools.',
    duration: '16:20',
    level: 'Intermediate',
    steps: [
      'Navigate to Workflow Automation Studio (/dev/workflows).',
      'Drag ResearchAI, Condition, ContentForge, and SEO Agent nodes onto the canvas.',
      'Connect handles from Trigger through Output and verify zero validation errors.',
      'Click Run Workflow to watch simulated step-by-step execution and logs.',
    ],
    relatedSlugs: ['build-your-first-ai-agent', 'monetize-with-c402'],
  },
  {
    slug: 'integrate-agentforge-apis',
    title: `Integrate ${brand.name} APIs`,
    description: 'Use APIs in your own application.',
    duration: '10:18',
    level: 'Intermediate',
    steps: [
      'Open API & Integrations Center (/dev/integrations).',
      'Create a simulated Development API key for local preview.',
      'Inspect POST /api/v1/executions in the API Endpoint Explorer.',
      'Use Try Endpoint to validate your JSON payload and preview the response.',
    ],
    relatedSlugs: ['build-your-first-ai-agent', 'monetize-with-c402'],
  },
  {
    slug: 'monetize-with-c402',
    title: 'Monetize with C402 on Cardano',
    description: 'Set pricing and receive payments.',
    duration: '14:07',
    level: 'Advanced',
    steps: [
      'Choose Pay per use (C402) in Step 5 of the Creation Studio.',
      'Review illustrative fee splits (90% developer / 10% platform) in Revenue & Earnings.',
      'Configure payout thresholds and auto-payout preferences in Payouts & Wallet.',
    ],
    relatedSlugs: ['create-multi-agent-workflow', 'integrate-agentforge-apis'],
  },
]
