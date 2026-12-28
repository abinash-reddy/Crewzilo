import { brand } from '@/config/brand'
import { MOCK_MARKETPLACE_AGENTS, type MarketplaceAgent } from '@/data/mockAgents'

export type AgentDetailTab =
  | 'overview'
  | 'capabilities'
  | 'how-it-works'
  | 'pricing'
  | 'reviews'
  | 'updates'

export interface CapabilityItem {
  title: string
  description: string
  iconName:
    | 'code'
    | 'bug'
    | 'book-open'
    | 'refresh-cw'
    | 'layers'
    | 'file-text'
    | 'search'
    | 'sparkles'
    | 'bar-chart'
    | 'shield'
}

export interface ReviewItem {
  id: string
  author: string
  role: string
  rating: number
  date: string
  comment: string
  helpfulCount: number
}

export interface AgentUpdateItem {
  version: string
  date: string
  title: string
  notes: string[]
}

export interface AgentDetailData {
  agent: MarketplaceAgent
  executionsLabel: string
  usersLabel: string
  lastUpdated: string
  skills: string[]
  aboutDescription: string
  highlights: {
    title: string
    subtitle: string
    theme: 'violet' | 'teal' | 'indigo' | 'emerald'
    iconName: 'zap' | 'code' | 'shield' | 'layers'
  }[]
  capabilities: CapabilityItem[]
  workflowSteps: {
    step: number
    title: string
    description: string
  }[]
  sampleInput: string
  sampleOutput: string
  demoLanguage: string
  pricingExample: string
  pricingUnit: string
  pricingBenefits: string[]
  developerProfile: {
    name: string
    roleLabel: string
    publishedAgents: number
    users: string
    rating: number
  }
  technologies: string[]
  ratingDistribution: { stars: number; percentage: number }[]
  reviews: ReviewItem[]
  updates: AgentUpdateItem[]
}

const ID_ALIASES: Record<string, string> = {
  'dataanalyst-ai': 'data-analyst-ai',
}

export function findMarketplaceAgentById(id?: string): MarketplaceAgent | null {
  if (!id) return null
  const normalized = ID_ALIASES[id] ?? id
  return MOCK_MARKETPLACE_AGENTS.find((a) => a.id === normalized) ?? null
}

export function getAgentDetailData(id?: string): AgentDetailData | null {
  const agent = findMarketplaceAgentById(id)
  if (!agent) return null

  if (agent.id === 'codegen-pro') {
    return {
      agent,
      executionsLabel: '25K+ executions',
      usersLabel: '8.5K+ users',
      lastUpdated: 'Updated 2 days ago',
      skills: ['Code Generation', 'Debugging', 'Refactoring', 'Documentation'],
      aboutDescription:
        'CodeGen Pro is an advanced AI coding agent that helps you generate, explain, debug and refactor code across multiple programming languages. It can create complete components, functions and project scaffolds based on your requirements.',
      highlights: [
        {
          title: 'Fast & Accurate',
          subtitle: 'Generate high-quality code in seconds',
          theme: 'violet',
          iconName: 'zap',
        },
        {
          title: 'Multi-Language',
          subtitle: 'Supports 20+ programming languages',
          theme: 'teal',
          iconName: 'code',
        },
        {
          title: 'Developer Friendly',
          subtitle: 'Clean, well-documented and ready-to-use code',
          theme: 'indigo',
          iconName: 'shield',
        },
        {
          title: 'Project Ready',
          subtitle: 'From small snippets to full applications',
          theme: 'emerald',
          iconName: 'layers',
        },
      ],
      capabilities: [
        {
          title: 'Code Generation',
          description: 'Create functions, components and full projects.',
          iconName: 'code',
        },
        {
          title: 'Refactoring',
          description: 'Improve code quality, performance and readability.',
          iconName: 'refresh-cw',
        },
        {
          title: 'Debugging',
          description: 'Find and fix errors with clear explanations.',
          iconName: 'bug',
        },
        {
          title: 'Project Scaffolding',
          description:
            'Generate complete project structures (React, Node.js, etc.).',
          iconName: 'layers',
        },
        {
          title: 'Code Explanation',
          description: 'Get simple, step-by-step explanations.',
          iconName: 'book-open',
        },
        {
          title: 'Documentation',
          description: 'Create README files, comments and API docs.',
          iconName: 'file-text',
        },
      ],
      workflowSteps: [
        {
          step: 1,
          title: 'Enter your coding task',
          description:
            'Describe the component, API endpoint, or refactor goal in plain English.',
        },
        {
          step: 2,
          title: 'Agent analyzes your requirements',
          description:
            'CodeGen Pro parses types, edge cases, and framework conventions.',
        },
        {
          step: 3,
          title: 'Agent generates or improves code',
          description:
            'Produces clean, modular code with inline explanations and tests.',
        },
        {
          step: 4,
          title: 'Review and copy the result',
          description:
            'Inspect the output in the preview editor and copy directly into your repo.',
        },
      ],
      sampleInput:
        'Create a reusable React TypeScript hook `useDebouncedValue<T>(value: T, delayMs = 300)` with cleanup.',
      sampleOutput: `import { useEffect, useState } from 'react'

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState<T>(value)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value)
    }, delayMs)

    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}`,
      demoLanguage: 'typescript',
      pricingExample: '2 ADA',
      pricingUnit: '/ execution',
      pricingBenefits: [
        'Generate code, debug and refactor',
        'Support for 20+ languages',
        'No monthly subscription',
        'Designed for C402 payment on Cardano',
      ],
      developerProfile: {
        name: `${brand.name} Team`,
        roleLabel: 'Official Developer',
        publishedAgents: 12,
        users: '25K+',
        rating: 4.9,
      },
      technologies: ['Python', 'JavaScript', 'TypeScript', 'React', 'Node.js'],
      ratingDistribution: [
        { stars: 5, percentage: 82 },
        { stars: 4, percentage: 13 },
        { stars: 3, percentage: 3 },
        { stars: 2, percentage: 1 },
        { stars: 1, percentage: 1 },
      ],
      reviews: [
        {
          id: 'rev-1',
          author: 'Alex Rivera (Demo)',
          role: 'Senior Frontend Engineer',
          rating: 5,
          date: '3 days ago',
          comment:
            'Clean TypeScript output and helpful refactoring suggestions. Saves me hours on boilerplate hooks and unit tests.',
          helpfulCount: 42,
        },
        {
          id: 'rev-2',
          author: 'Priya Nair (Demo)',
          role: 'Full-Stack Developer',
          rating: 5,
          date: '1 week ago',
          comment:
            'Love the pay-per-execution C402 concept—great for occasional deep debugging without another monthly SaaS bill.',
          helpfulCount: 28,
        },
        {
          id: 'rev-3',
          author: 'Marcus Chen (Demo)',
          role: 'Tech Lead',
          rating: 4,
          date: '2 weeks ago',
          comment:
            'Strong scaffolding and clear inline comments. Would love even more Rust macro examples in future updates.',
          helpfulCount: 15,
        },
      ],
      updates: [
        {
          version: 'v2.4.0',
          date: '2 days ago',
          title: 'TypeScript 5+ & React 19 Pattern Support',
          notes: [
            'Improved generic hook synthesis and strict null-safety checks.',
            'Faster AST context window for multi-file refactoring.',
          ],
        },
        {
          version: 'v2.3.0',
          date: '3 weeks ago',
          title: 'Documentation & README Generator',
          notes: [
            'Added automatic JSDoc and OpenAPI markdown generation.',
            'Reduced average response latency by 18% in demo benchmarks.',
          ],
        },
      ],
    }
  }

  // Dynamic tailored detail profile for all other valid marketplace agents
  const isFree = agent.pricingModel === 'Free'
  return {
    agent,
    executionsLabel: '14K+ executions',
    usersLabel: '4.2K+ users',
    lastUpdated: 'Updated 4 days ago',
    skills: [...agent.tags, 'Automation'],
    aboutDescription: agent.longDescription,
    highlights: [
      {
        title: 'Fast & Accurate',
        subtitle: `Typical response latency ${agent.sampleLatency}`,
        theme: 'violet',
        iconName: 'zap',
      },
      {
        title: `${agent.category} Specialist`,
        subtitle: `Purpose-built workflows for ${agent.category.toLowerCase()}`,
        theme: 'teal',
        iconName: 'code',
      },
      {
        title: 'Structured Output',
        subtitle: 'Clean, actionable results ready to export',
        theme: 'indigo',
        iconName: 'shield',
      },
      {
        title: 'C402 Compatible',
        subtitle: isFree ? 'Available on free demo tier' : 'Metered per-execution design',
        theme: 'emerald',
        iconName: 'layers',
      },
    ],
    capabilities: [
      ...agent.capabilities.map((cap, idx) => ({
        title: agent.tags[idx] ?? `Core Capability ${idx + 1}`,
        description: cap,
        iconName: (idx === 0
          ? 'sparkles'
          : idx === 1
            ? 'search'
            : 'bar-chart') as CapabilityItem['iconName'],
      })),
      {
        title: 'Structured Summaries',
        description: `Generate clean, shareable ${agent.category.toLowerCase()} reports.`,
        iconName: 'file-text',
      },
      {
        title: 'Workflow Automation',
        description: `Connect outputs into multi-agent ${brand.name} pipelines.`,
        iconName: 'layers',
      },
      {
        title: 'Verification Ready',
        description: 'Execution metadata structured for Cardano auditability.',
        iconName: 'shield',
      },
    ],
    workflowSteps: [
      {
        step: 1,
        title: 'Provide your task prompt',
        description: `Describe your ${agent.category.toLowerCase()} goal or paste source context.`,
      },
      {
        step: 2,
        title: 'Agent analyzes context',
        description: `${agent.name} structures the request and selects domain tools.`,
      },
      {
        step: 3,
        title: 'Agent executes task',
        description: 'Processes data and synthesizes verifiable insights.',
      },
      {
        step: 4,
        title: 'Review and export',
        description: 'Copy or download the structured output for your team.',
      },
    ],
    sampleInput: `Run ${agent.name} on sample ${agent.category.toLowerCase()} brief and return a structured summary.`,
    sampleOutput: `// ${agent.name} — Sample Demonstration Output
{
  "agent": "${agent.name}",
  "category": "${agent.category}",
  "status": "completed (demo)",
  "summary": "${agent.description}",
  "highlights": [
    "${agent.capabilities[0] ?? 'Structured analysis complete'}",
    "${agent.capabilities[1] ?? 'Actionable recommendations ready'}"
  ]
}`,
    demoLanguage: 'json',
    pricingExample: isFree ? 'Free' : '2 ADA',
    pricingUnit: isFree ? 'demo tier' : '/ execution',
    pricingBenefits: [
      agent.capabilities[0] ?? `Specialized ${agent.category.toLowerCase()} workflows`,
      agent.capabilities[1] ?? 'Fast structured output',
      'No monthly subscription',
      'Designed for C402 payment on Cardano',
    ],
    developerProfile: {
      name: `${brand.name} Team`,
      roleLabel: 'Official Developer',
      publishedAgents: 12,
      users: '25K+',
      rating: 4.9,
    },
    technologies: ['Python', 'JavaScript', 'TypeScript', 'React', 'Node.js'],
    ratingDistribution: [
      { stars: 5, percentage: 78 },
      { stars: 4, percentage: 16 },
      { stars: 3, percentage: 4 },
      { stars: 2, percentage: 1 },
      { stars: 1, percentage: 1 },
    ],
    reviews: [
      {
        id: 'rev-gen-1',
        author: 'Jordan Lee (Demo)',
        role: `${agent.category} Lead`,
        rating: 5,
        date: '5 days ago',
        comment: `${agent.name} consistently produces clear, well-structured outputs for our ${agent.category.toLowerCase()} team.`,
        helpfulCount: 31,
      },
      {
        id: 'rev-gen-2',
        author: 'Elena Gomez (Demo)',
        role: 'Product Operations',
        rating: 4,
        date: '2 weeks ago',
        comment:
          'Very intuitive workflow and fast turnaround in the interactive demo.',
        helpfulCount: 19,
      },
    ],
    updates: [
      {
        version: 'v1.8.0',
        date: '4 days ago',
        title: `Enhanced ${agent.category} Synthesis`,
        notes: [
          'Improved output formatting and citation clarity.',
          'Updated C402 preview manifest schema.',
        ],
      },
    ],
  }
}
