import type { Edge, Node } from '@xyflow/react'

export type BuilderStep = 1 | 2 | 3 | 4 | 5

export type AgentCategoryOption =
  | 'Coding'
  | 'Research'
  | 'Business'
  | 'Finance'
  | 'Marketing'
  | 'Productivity'
  | 'Education'
  | 'Other'

export type AgentIconKey =
  | 'code'
  | 'bot'
  | 'search'
  | 'bar-chart'
  | 'sparkles'
  | 'database'

export type AIModelProvider =
  | 'Gemini'
  | 'Groq'
  | 'OpenRouter'
  | 'OpenAI'
  | 'Anthropic'
  | 'NVIDIA'
  | 'Local Model'
  | 'Custom Model'

export type ResponseFormatOption = 'Markdown' | 'JSON' | 'Plain Text' | 'Code'

export type AgentPersonalityOption =
  | 'Precise & Concise'
  | 'Friendly Mentor'
  | 'Analytical Researcher'
  | 'Creative Strategist'

export type WorkflowNodeKind =
  | 'start'
  | 'llm'
  | 'tool'
  | 'condition'
  | 'action'
  | 'memory'
  | 'response'

export interface WorkflowNodeData extends Record<string, unknown> {
  kind: WorkflowNodeKind
  label: string
  subtitle: string
  configNote?: string
}

export type BuilderFlowNode = Node<WorkflowNodeData>
export type BuilderFlowEdge = Edge

export type ToolTone = 'gold' | 'teal' | 'coral' | 'plum' | 'sky' | 'lime'

export interface ToolIntegrationItem {
  /** The key the execution engine knows the tool by. */
  id: string
  name: string
  description: string
  /** A request this tool lets the agent answer. */
  example: string
  iconName: 'calculator' | 'calendar' | 'type' | 'ruler' | 'globe' | 'search' | 'plug'
  tone: ToolTone
  enabled: boolean
}

export type PricingTierOption = 'free' | 'c402' | 'custom'
export type VisibilityOption = 'public' | 'unlisted' | 'private'

export interface ChatTestMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  code?: string
  codeLanguage?: string
  timestamp: string
}

export interface AgentBuilderDraft {
  // Step 1
  name: string
  shortDescription: string
  fullDescription: string
  category: AgentCategoryOption
  iconKey: AgentIconKey
  tags: string[]
  // Step 2
  modelProvider: AIModelProvider
  modelVariant: string
  temperature: number
  maxTokens: number
  responseFormat: ResponseFormatOption
  personality: AgentPersonalityOption
  systemInstructions: string
  /** Facts the agent may rely on; sent to the model after its instructions. */
  knowledge: string
  /** Up to four example requests shown before someone types their own. */
  starterPrompts: string[]
  // Step 3
  tools: ToolIntegrationItem[]
  // Step 4
  nodes: BuilderFlowNode[]
  edges: BuilderFlowEdge[]
  // Step 5
  pricingTier: PricingTierOption
  priceAda: string
  freeTrialEnabled: boolean
  dailyLimit: string
  visibility: VisibilityOption
  marketplaceCategory: AgentCategoryOption
  termsAccepted: boolean
}
