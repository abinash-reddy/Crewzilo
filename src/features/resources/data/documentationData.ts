import { brand } from '@/config/brand'
import type { DocumentationArticleItem } from '@/features/resources/types/resourcesTypes'

export const DOCUMENTATION_ARTICLES: DocumentationArticleItem[] = [
  {
    slug: 'platform-overview',
    title: 'Platform Overview',
    description: `Understand the ${brand.name} ecosystem.`,
    category: 'Getting Started',
    readingTime: '4 min read',
    sections: [
      {
        id: 'ecosystem',
        heading: `The ${brand.name} Ecosystem`,
        body: `${brand.name} brings together an AI Agent Marketplace, a visual Agent Creation Studio, a multi-agent Workflow Automation Studio, and planned Cardano + C402 usage-based settlement.`,
        callout:
          'This frontend preview demonstrates the complete developer and marketplace experience using local simulation data.',
      },
      {
        id: 'architecture',
        heading: 'Core Architecture',
        body: 'Agents expose structured manifests, typed tool schemas, and C402 pricing metadata so users and workflows can invoke them deterministically.',
        codeSnippet: `{
  "name": "CodeGen Pro",
  "category": "Coding",
  "pricing": "C402 (Demo)"
}`,
      },
    ],
    relatedSlugs: ['agent-builder-guide', 'workflow-automation'],
  },
  {
    slug: 'agent-builder-guide',
    title: 'Agent Builder Guide',
    description: 'Create and configure AI agents.',
    category: 'Agents',
    readingTime: '6 min read',
    sections: [
      {
        id: 'five-steps',
        heading: 'Five-Step Creation Wizard',
        body: 'Use the AI Agent Creation Studio (/dev/agents/new) to define Basic Information, Model & Behavior, Tools, the Run path, and Pricing & Publish. Or start from a ready-made agent or team at /app/library.',
      },
      {
        id: 'system-prompts',
        heading: 'Writing Effective System Instructions',
        body: 'Keep system instructions specific, constrain output formats (Markdown, JSON, or Code), and attach only the tools your agent needs.',
        codeSnippet: `You are CodeGen Pro, an AI coding assistant.
Return modular TypeScript with brief explanations.`,
        callout:
          'You can test your agent locally in the Live Preview panel or in the dedicated Agent Playground.',
      },
    ],
    relatedSlugs: ['platform-overview', 'workflow-automation'],
  },
  {
    slug: 'workflow-automation',
    title: 'Workflow Automation',
    description: 'Build multi-agent workflows.',
    category: 'Workflows',
    readingTime: '5 min read',
    sections: [
      {
        id: 'orchestration',
        heading: 'Connecting Agents, Tools & Logic',
        body: 'In the Workflow Automation Studio, drag Trigger, AI Agent, Condition, Loop, Parallel, Action, and Output nodes onto the canvas and connect handles to define execution order.',
      },
      {
        id: 'validation',
        heading: 'Workflow Validation Rules',
        body: 'Every valid workflow requires at least one Trigger node, one Output node, and connected paths without self-loops.',
        callout:
          'Use the simulated Run Workflow engine to step through nodes and inspect execution logs locally.',
      },
    ],
    relatedSlugs: ['agent-builder-guide', 'api-and-webhooks'],
  },
  {
    slug: 'api-and-webhooks',
    title: 'API & Webhooks',
    description: 'Integrate with your applications.',
    category: 'API Reference',
    readingTime: '5 min read',
    sections: [
      {
        id: 'auth',
        heading: 'Bearer Authentication',
        body: 'Authenticate API requests using environment-scoped Bearer tokens over HTTPS. Never expose production keys in client-side code.',
        codeSnippet: `Authorization: Bearer YOUR_API_KEY`,
      },
      {
        id: 'webhooks',
        heading: 'Subscribing to Events',
        body: 'Configure webhooks for execution.completed, workflow.finished, and payment.settled events in the API & Integrations Center.',
      },
    ],
    relatedSlugs: ['payments-with-c402', 'deployment-best-practices'],
  },
  {
    slug: 'payments-with-c402',
    title: 'Payments with C402',
    description: 'Usage-based payments on Cardano.',
    category: 'C402 & Cardano',
    readingTime: '4 min read',
    sections: [
      {
        id: 'how-c402-works',
        heading: 'How C402 Micropayments Work',
        body: 'Inspired by HTTP 402 Payment Required, C402 quotes per-execution usage costs, verifies signed authorizations, executes the agent, and routes settlement on Cardano.',
        callout:
          'Note: Cardano wallet connections and C402 settlement are currently in preview/planned architecture.',
      },
      {
        id: 'fee-split',
        heading: 'Illustrative Fee Breakdown',
        body: 'In the demonstration model, 90% of user spending is credited to the agent developer and 10% covers platform infrastructure.',
      },
    ],
    relatedSlugs: ['api-and-webhooks', 'deployment-best-practices'],
  },
  {
    slug: 'deployment-best-practices',
    title: 'Deployment & Best Practices',
    description: 'Scale and optimize your agents.',
    category: 'Best Practices',
    readingTime: '5 min read',
    sections: [
      {
        id: 'latency',
        heading: 'Optimizing Response Time & Token Usage',
        body: 'Monitor average latency and token consumption in the Analytics & Performance Center. Trim redundant prompt context and choose appropriate model tiers.',
      },
      {
        id: 'reliability',
        heading: 'Testing Before Publishing',
        body: 'Always validate edge cases in the Agent Playground and verify workflow branches before marking an agent ready for the marketplace.',
      },
    ],
    relatedSlugs: ['agent-builder-guide', 'platform-overview'],
  },
]
