export type MarketplaceCategory =
  | 'All Categories'
  | 'Research'
  | 'Coding'
  | 'Business'
  | 'Finance'
  | 'Marketing'
  | 'Productivity'
  | 'Education'

export type PricingFilter = 'Free' | 'Pay-per-use (C402)'

export type SortOption = 'popular' | 'highest-rated' | 'newest'

export interface MarketplaceAgent {
  id: string
  name: string
  category: Exclude<MarketplaceCategory, 'All Categories'>
  description: string
  longDescription: string
  tags: string[]
  rating: number
  reviewCountLabel: string
  popularityScore: number
  createdAtOrder: number
  isDemoData: true
  pricingModel: 'Free' | 'Pay per use (C402)'
  pricePerExecution: string
  verified: boolean
  iconName:
    | 'code'
    | 'file-search'
    | 'bar-chart'
    | 'headphones'
    | 'database'
    | 'megaphone'
    | 'layers'
    | 'graduation-cap'
    | 'shield-check'
    | 'sparkles'
  iconGradient: string
  developer: string
  sampleLatency: string
  capabilities: string[]
}

export const CATEGORY_OPTIONS: {
  label: MarketplaceCategory
  tabLabel: string
  demoCount: string
}[] = [
  { label: 'All Categories', tabLabel: 'All Agents', demoCount: '2,500+' },
  { label: 'Research', tabLabel: 'Research', demoCount: '420' },
  { label: 'Coding', tabLabel: 'Coding', demoCount: '380' },
  { label: 'Business', tabLabel: 'Business', demoCount: '360' },
  { label: 'Finance', tabLabel: 'Finance', demoCount: '210' },
  { label: 'Marketing', tabLabel: 'Marketing', demoCount: '290' },
  { label: 'Productivity', tabLabel: 'Productivity', demoCount: '480' },
  { label: 'Education', tabLabel: 'Education', demoCount: '320' },
]

export const PRICING_OPTIONS: {
  label: PricingFilter
  demoCount: string
}[] = [
  { label: 'Free', demoCount: '720' },
  { label: 'Pay-per-use (C402)', demoCount: '1,580' },
]

export const RATING_OPTIONS: {
  label: string
  minRating: number
  starsCount: number
}[] = [
  { label: 'All Ratings', minRating: 0, starsCount: 0 },
  { label: '4.5 & above', minRating: 4.5, starsCount: 5 },
  { label: '4.0 & above', minRating: 4.0, starsCount: 4 },
  { label: '3.5 & above', minRating: 3.5, starsCount: 4 },
  { label: '3.0 & above', minRating: 3.0, starsCount: 3 },
]

export const MOCK_MARKETPLACE_AGENTS: MarketplaceAgent[] = [
  {
    id: 'codegen-pro',
    name: 'CodeGen Pro',
    category: 'Coding',
    description:
      'Generate, explain and refactor code in any programming language.',
    longDescription:
      'CodeGen Pro is a multi-language software engineering agent designed to scaffold modules, write unit tests, explain legacy codebases, and propose clean refactors with AST-aware context.',
    tags: ['Code Generation', 'Debugging', 'Refactoring'],
    rating: 4.9,
    reviewCountLabel: '1.2K',
    popularityScore: 99,
    createdAtOrder: 10,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.04 ADA / run (Demo)',
    verified: true,
    iconName: 'code',
    iconGradient: 'from-forge to-forge-deep',
    developer: 'ForgeLabs Studio',
    sampleLatency: '~1.4s',
    capabilities: [
      'TypeScript, Python, Rust & Haskell synthesis',
      'Automated test suite generation',
      'Pull request diff analysis',
    ],
  },
  {
    id: 'research-ai',
    name: 'ResearchAI',
    category: 'Research',
    description:
      'Deep research, summarization and insights from the web with source citations.',
    longDescription:
      'ResearchAI synthesizes multi-source technical papers, market briefs, and web documentation into structured executive summaries with verifiable source citations.',
    tags: ['Web Research', 'Summarization', 'Citations'],
    rating: 4.8,
    reviewCountLabel: '980',
    popularityScore: 96,
    createdAtOrder: 9,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.03 ADA / run (Demo)',
    verified: true,
    iconName: 'file-search',
    iconGradient: 'from-forge-bright to-forge',
    developer: 'Synthetix Guild',
    sampleLatency: '~2.1s',
    capabilities: [
      'Multi-document synthesis & citation',
      'Structured brief & table export',
      'Real-time topic clustering',
    ],
  },
  {
    id: 'marketsense',
    name: 'MarketSense',
    category: 'Business',
    description:
      'AI-powered market and competitor analysis with actionable insights.',
    longDescription:
      'MarketSense tracks product positioning, pricing tiers, and industry trends to deliver actionable competitive intelligence reports for founders and product teams.',
    tags: ['Market Research', 'Competitor Analysis', 'Reports'],
    rating: 4.8,
    reviewCountLabel: '760',
    popularityScore: 93,
    createdAtOrder: 8,
    isDemoData: true,
    pricingModel: 'Free',
    pricePerExecution: 'Free Demo Tier',
    verified: true,
    iconName: 'bar-chart',
    iconGradient: 'from-forge-bright to-[#3B5BDB]',
    developer: 'NovaMetrics',
    sampleLatency: '~1.8s',
    capabilities: [
      'Competitor feature matrix generation',
      'Pricing benchmark insights',
      'Weekly digest automation',
    ],
  },
  {
    id: 'supportbot',
    name: 'SupportBot',
    category: 'Business',
    description:
      'Automate customer support with a context-aware AI agent.',
    longDescription:
      'SupportBot connects to your help center and product docs to resolve tier-1 tickets, draft empathetic replies, and escalate edge cases with full context.',
    tags: ['Customer Support', 'FAQ', 'Ticket Handling'],
    rating: 4.7,
    reviewCountLabel: '640',
    popularityScore: 90,
    createdAtOrder: 11,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.02 ADA / run (Demo)',
    verified: true,
    iconName: 'headphones',
    iconGradient: 'from-forge-bright to-forge',
    developer: 'RelayDesk AI',
    sampleLatency: '~0.9s',
    capabilities: [
      'Knowledge-base grounded answers',
      'Multi-language ticket triage',
      'Seamless human handoff summaries',
    ],
  },
  {
    id: 'data-analyst-ai',
    name: 'DataAnalystAI',
    category: 'Finance',
    description:
      'Analyze data, generate reports and visualize insights automatically.',
    longDescription:
      'DataAnalystAI ingests CSVs, financial ledgers, and KPI exports to uncover trends, detect outliers, and produce executive-ready charts and narratives.',
    tags: ['Data Analysis', 'Visualization', 'Reports'],
    rating: 4.6,
    reviewCountLabel: '520',
    popularityScore: 87,
    createdAtOrder: 12,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.05 ADA / run (Demo)',
    verified: true,
    iconName: 'database',
    iconGradient: 'from-[#1F93B0] to-forge-bright',
    developer: 'QuantPulse',
    sampleLatency: '~2.3s',
    capabilities: [
      'Automated variance & trend detection',
      'SQL & spreadsheet formula synthesis',
      'Exportable summary narratives',
    ],
  },
  {
    id: 'contentforge',
    name: 'ContentForge',
    category: 'Marketing',
    description:
      'Create blogs, social media posts and marketing content with AI.',
    longDescription:
      'ContentForge crafts brand-consistent blog articles, product launch threads, and SEO-structured outlines tailored to your audience and tone.',
    tags: ['Content Generation', 'SEO', 'Social Media'],
    rating: 4.7,
    reviewCountLabel: '610',
    popularityScore: 89,
    createdAtOrder: 7,
    isDemoData: true,
    pricingModel: 'Free',
    pricePerExecution: 'Free Demo Tier',
    verified: true,
    iconName: 'megaphone',
    iconGradient: 'from-[#C4506F] to-[#D946EF]',
    developer: 'SignalCraft',
    sampleLatency: '~1.2s',
    capabilities: [
      'Long-form SEO blog drafting',
      'Multi-channel social copy',
      'Headline & CTA A/B variants',
    ],
  },
  // Page 2 illustrative demo agents (ensures pagination & Productivity/Education tabs have real items)
  {
    id: 'taskflow-pilot',
    name: 'TaskFlow Pilot',
    category: 'Productivity',
    description:
      'Turn meeting notes and messy threads into prioritized action plans.',
    longDescription:
      'TaskFlow Pilot extracts owners, deadlines, and dependencies from raw transcripts and syncs structured checklists across your team workflow.',
    tags: ['Workflow', 'Meeting Notes', 'Automation'],
    rating: 4.8,
    reviewCountLabel: '430',
    popularityScore: 84,
    createdAtOrder: 6,
    isDemoData: true,
    pricingModel: 'Free',
    pricePerExecution: 'Free Demo Tier',
    verified: true,
    iconName: 'layers',
    iconGradient: 'from-forge to-forge-bright',
    developer: 'FlowState Labs',
    sampleLatency: '~1.1s',
    capabilities: [
      'Action item & owner extraction',
      'Daily digest generation',
      'Priority scoring',
    ],
  },
  {
    id: 'studymentor-ai',
    name: 'StudyMentor AI',
    category: 'Education',
    description:
      'Personalized study guides, flashcards and Socratic concept explanations.',
    longDescription:
      'StudyMentor AI adapts to your learning pace, breaking down complex STEM and humanities topics into interactive quizzes and clear mental models.',
    tags: ['Tutoring', 'Flashcards', 'Study Guides'],
    rating: 4.9,
    reviewCountLabel: '510',
    popularityScore: 85,
    createdAtOrder: 5,
    isDemoData: true,
    pricingModel: 'Free',
    pricePerExecution: 'Free Demo Tier',
    verified: true,
    iconName: 'graduation-cap',
    iconGradient: 'from-forge-bright to-forge',
    developer: 'EduCraft',
    sampleLatency: '~1.0s',
    capabilities: [
      'Adaptive Socratic Q&A',
      'Spaced-repetition card export',
      'Step-by-step problem walkthroughs',
    ],
  },
  {
    id: 'ledgerguard',
    name: 'LedgerGuard',
    category: 'Finance',
    description:
      'Automated invoice, contract and expenditure anomaly checks.',
    longDescription:
      'LedgerGuard cross-checks invoices, purchase orders, and contract clauses to flag duplicates, threshold splits, and compliance exceptions.',
    tags: ['Auditing', 'Compliance', 'Invoices'],
    rating: 4.7,
    reviewCountLabel: '390',
    popularityScore: 80,
    createdAtOrder: 4,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.05 ADA / run (Demo)',
    verified: true,
    iconName: 'shield-check',
    iconGradient: 'from-forge to-forge-bright',
    developer: 'AstraAudit',
    sampleLatency: '~1.9s',
    capabilities: [
      'Duplicate & split-invoice detection',
      'Policy rule verification',
      'Audit-ready summary reports',
    ],
  },
  {
    id: 'documind',
    name: 'DocuMind',
    category: 'Productivity',
    description:
      'Extract structured tables and clauses from PDFs and technical specs.',
    longDescription:
      'DocuMind parses dense documents into clean JSON, Markdown tables, and executive key-point briefs in seconds.',
    tags: ['PDF Extraction', 'Summarization', 'Docs'],
    rating: 4.4,
    reviewCountLabel: '280',
    popularityScore: 76,
    createdAtOrder: 3,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.02 ADA / run (Demo)',
    verified: false,
    iconName: 'file-search',
    iconGradient: 'from-forge-bright to-forge-bright',
    developer: 'ParseWorks',
    sampleLatency: '~1.6s',
    capabilities: [
      'Table & schema extraction',
      'Clause comparison',
      'Markdown & CSV export',
    ],
  },
  {
    id: 'prompttutor',
    name: 'PromptTutor',
    category: 'Education',
    description:
      'Interactive coding & AI literacy mentor for students and teams.',
    longDescription:
      'PromptTutor guides learners through hands-on exercises, explains error messages clearly, and suggests clean next steps.',
    tags: ['Learning', 'Code Review', 'Workshops'],
    rating: 4.3,
    reviewCountLabel: '195',
    popularityScore: 72,
    createdAtOrder: 2,
    isDemoData: true,
    pricingModel: 'Free',
    pricePerExecution: 'Free Demo Tier',
    verified: true,
    iconName: 'sparkles',
    iconGradient: 'from-forge-bright to-[#13A06F]',
    developer: 'LearnLoop',
    sampleLatency: '~1.3s',
    capabilities: [
      'Guided exercise hints',
      'Error explanation',
      'Concept check quizzes',
    ],
  },
  {
    id: 'insightpulse',
    name: 'InsightPulse',
    category: 'Research',
    description:
      'Monitor academic preprints and synthesize weekly domain briefings.',
    longDescription:
      'InsightPulse tracks emerging research topics and distills key methodologies, benchmarks, and open questions into concise briefs.',
    tags: ['Papers', 'Briefings', 'Literature'],
    rating: 4.5,
    reviewCountLabel: '310',
    popularityScore: 78,
    createdAtOrder: 1,
    isDemoData: true,
    pricingModel: 'Pay per use (C402)',
    pricePerExecution: '0.03 ADA / run (Demo)',
    verified: true,
    iconName: 'file-search',
    iconGradient: 'from-forge to-[#C4506F]',
    developer: 'ScholarGrid',
    sampleLatency: '~2.0s',
    capabilities: [
      'Paper abstract & method synthesis',
      'Citation graph highlights',
      'Weekly digest formatting',
    ],
  },
]
