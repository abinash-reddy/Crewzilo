import type { MarketplaceAgent } from '@/data/mockAgents'

export type PlaygroundModelProvider =
  | 'Gemini'
  | 'OpenAI'
  | 'Anthropic'
  | 'Local Model'

export type ResponseStyleOption = 'Concise' | 'Balanced' | 'Detailed'

export interface PlaygroundToolItem {
  id: string
  name: string
  iconName:
    | 'code'
    | 'globe'
    | 'file-text'
    | 'database'
    | 'calculator'
    | 'brain'
  enabled: boolean
  configNote: string
}

export interface ExecutionMetrics {
  status: 'Completed' | 'Running' | 'Idle'
  executionTime: string
  modelUsed: string
  inputTokens: number
  outputTokens: number
  estimatedCostAda: string
}

export interface PlaygroundMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  timestamp: string
  code?: string
  codeLanguage?: string
  demoPreviewOutput?: string
  explanation?: string
  qualityChips?: string[]
  metrics?: ExecutionMetrics
}

export interface PlaygroundAgentPreset {
  agent: MarketplaceAgent
  pricingShort: 'C402' | 'Free'
  defaultModelProvider: PlaygroundModelProvider
  defaultModelName: string
  defaultEnabledTools: string[]
  initialMessages: PlaygroundMessage[]
  sampleComparisonSummary: string
  sampleComparisonLatency: string
  sampleComparisonTokens: string
}

export interface SavedPlaygroundSession {
  id: string
  name: string
  agentId: string
  modelProvider: PlaygroundModelProvider
  modelName: string
  temperature: number
  maxTokens: number
  responseStyle: ResponseStyleOption
  messages: PlaygroundMessage[]
  updatedAt: string
}
