import { brand } from '@/config/brand'
import type { LearningPathItem } from '@/features/resources/types/resourcesTypes'

export const LEARNING_PATHS: LearningPathItem[] = [
  {
    slug: 'ai-agent-development',
    title: 'AI Agent Development',
    level: 'Beginner',
    modulesCount: 6,
    estimatedTime: '2 hours',
    initialProgressPct: 60,
    objectives: [
      `Understand ${brand.name} agent manifests and categories`,
      'Write clear system instructions and select model parameters',
      'Test and refine outputs in the Agent Playground',
    ],
    modules: [
      {
        id: 'm1',
        title: `1. Introduction to ${brand.name}`,
        description: 'Explore the marketplace and core agent lifecycle.',
        duration: '15 min',
      },
      {
        id: 'm2',
        title: '2. Designing Agent Identity & Tags',
        description: 'Craft discoverable names, descriptions, and categories.',
        duration: '20 min',
      },
      {
        id: 'm3',
        title: '3. Model Selection & Prompt Engineering',
        description: 'Tune temperature, max tokens, and system instructions.',
        duration: '25 min',
      },
      {
        id: 'm4',
        title: '4. Attaching Built-in Tools',
        description: 'Enable Code Execution, Web Search, and File Reader.',
        duration: '20 min',
      },
      {
        id: 'm5',
        title: '5. Testing in the Playground',
        description: 'Evaluate responses, code blocks, and token estimates.',
        duration: '20 min',
      },
      {
        id: 'm6',
        title: '6. Publishing to the Marketplace',
        description: 'Configure pricing tiers and preview your listing.',
        duration: '20 min',
      },
    ],
  },
  {
    slug: 'workflow-automation',
    title: 'Workflow Automation',
    level: 'Intermediate',
    modulesCount: 5,
    estimatedTime: '2.5 hours',
    initialProgressPct: 40,
    objectives: [
      'Orchestrate multiple specialized agents in a single pipeline',
      'Use Condition, Loop, and Parallel nodes effectively',
      'Validate and simulate multi-step executions',
    ],
    modules: [
      {
        id: 'w1',
        title: '1. Triggers & Pipeline Design',
        description: 'Configure Manual, Scheduled, and Webhook triggers.',
        duration: '25 min',
      },
      {
        id: 'w2',
        title: '2. Chaining ResearchAI & ContentForge',
        description: 'Map outputs from one agent into the next.',
        duration: '35 min',
      },
      {
        id: 'w3',
        title: '3. Conditional Branching',
        description: 'Route execution using quality thresholds and variables.',
        duration: '30 min',
      },
      {
        id: 'w4',
        title: '4. Parallel Execution & Actions',
        description: 'Run SEO and content generation simultaneously.',
        duration: '30 min',
      },
      {
        id: 'w5',
        title: '5. Debugging with Execution Logs',
        description: 'Inspect simulated step logs and retry settings.',
        duration: '30 min',
      },
    ],
  },
  {
    slug: 'api-integration',
    title: 'API Integration',
    level: 'Intermediate',
    modulesCount: 4,
    estimatedTime: '2 hours',
    initialProgressPct: 75,
    objectives: [
      'Authenticate requests using Bearer API keys',
      'Invoke /api/v1/executions from Node.js or Python',
      'Handle webhooks for asynchronous completions',
    ],
    modules: [
      {
        id: 'a1',
        title: '1. API Keys & Environments',
        description: 'Manage Development, Testing, and Production keys.',
        duration: '25 min',
      },
      {
        id: 'a2',
        title: '2. Executing Agents via REST',
        description: 'Send prompts and parse structured JSON responses.',
        duration: '35 min',
      },
      {
        id: 'a3',
        title: '3. Planned SDKs Overview',
        description: 'Explore TypeScript, React, Node.js, and Python patterns.',
        duration: '30 min',
      },
      {
        id: 'a4',
        title: '4. Webhook Event Subscriptions',
        description: 'Handle execution.completed and workflow.finished events.',
        duration: '30 min',
      },
    ],
  },
  {
    slug: 'c402-and-cardano',
    title: 'C402 & Cardano',
    level: 'Advanced',
    modulesCount: 4,
    estimatedTime: '1.5 hours',
    initialProgressPct: 20,
    objectives: [
      'Understand HTTP 402 payment-required micropayment flows',
      'Configure pay-per-execution ADA pricing',
      'Track developer revenue and payout thresholds',
    ],
    modules: [
      {
        id: 'c1',
        title: '1. Introduction to C402 Protocol',
        description: 'How usage-based AI micropayments work.',
        duration: '20 min',
      },
      {
        id: 'c2',
        title: '2. Cardano Settlement Architecture',
        description: 'Verifiable execution receipts and creator royalties.',
        duration: '25 min',
      },
      {
        id: 'c3',
        title: '3. Configuring Agent Pricing',
        description: 'Balance free demo tiers with C402 per-run rates.',
        duration: '20 min',
      },
      {
        id: 'c4',
        title: '4. Payouts & Revenue Analytics',
        description: 'Monitor earnings, 10% platform fees, and thresholds.',
        duration: '25 min',
      },
    ],
  },
]
