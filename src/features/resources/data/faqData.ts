import { brand } from '@/config/brand'
import type { FAQItem } from '@/features/resources/types/resourcesTypes'

export const FAQ_ITEMS: FAQItem[] = [
  {
    id: 'faq-1',
    category: 'Agents',
    question: 'How do I create an AI agent?',
    answer:
      'Go to Create Agent (/dev/agents/new), complete the 5-step wizard (Basic Info, Agent Setup, Tools, Workflow, Pricing), and test your agent in the Live Preview panel.',
  },
  {
    id: 'faq-2',
    category: 'C402 & Cardano',
    question: 'What is C402 and how does it work?',
    answer:
      `C402 is ${brand.name}’s usage-based micropayment specification inspired by HTTP 402. It quotes per-execution ADA costs and settles creator revenue on Cardano (currently preview/planned architecture).`,
  },
  {
    id: 'faq-3',
    category: 'API',
    question: 'How do I integrate with the API?',
    answer:
      'Visit API & Integrations (/dev/integrations) to explore endpoints like POST /api/v1/executions, view request/response schemas, and copy code examples.',
  },
  {
    id: 'faq-4',
    category: 'C402 & Cardano',
    question: 'How do payouts work on Cardano?',
    answer:
      'In Payouts & Wallet (/app/wallet), you can preview wallet connection, set payout thresholds (50–500 ADA), and simulate payout requests. Live mainnet settlement will launch with backend integration.',
  },
  {
    id: 'faq-5',
    category: 'Pricing',
    question: 'Can I build agents for free?',
    answer:
      'Yes! You can design, test, and configure agents with a Free tier or C402 pay-per-execution pricing in this frontend prototype.',
  },
  {
    id: 'faq-6',
    category: 'Workflows',
    question: 'How do I create a multi-agent workflow?',
    answer:
      'Open Workflows (/dev/workflows), drag agents, tools, and logic nodes from the Nodes Library onto the canvas, connect their handles, and click Run Workflow.',
  },
  {
    id: 'faq-7',
    category: 'Agents',
    question: 'How can I publish an agent?',
    answer:
      'Complete all 5 steps in the Creation Studio and click Publish Agent in Step 5 to preview the marketplace publishing confirmation.',
  },
  {
    id: 'faq-8',
    category: 'API',
    question: 'How do I manage API keys?',
    answer:
      'Open the API Keys section in API & Integrations to create, activate/deactivate, or delete simulated placeholder keys.',
  },
]
