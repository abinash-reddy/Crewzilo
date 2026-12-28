import { brand } from '@/config/brand'
import type {
  AgentBuilderDraft,
  AgentCategoryOption,
  AgentIconKey,
  AIModelProvider,
  BuilderFlowEdge,
  BuilderFlowNode,
  ToolIntegrationItem,
  WorkflowNodeKind,
} from '@/features/agent-builder/types/builderTypes'

export const AGENT_CATEGORY_OPTIONS: AgentCategoryOption[] = [
  'Coding',
  'Research',
  'Business',
  'Finance',
  'Marketing',
  'Productivity',
  'Education',
  'Other',
]

export const AGENT_ICON_OPTIONS: { key: AgentIconKey; label: string }[] = [
  { key: 'code', label: 'Code' },
  { key: 'bot', label: 'Bot' },
  { key: 'search', label: 'Research' },
  { key: 'bar-chart', label: 'Analytics' },
  { key: 'sparkles', label: 'Creative' },
  { key: 'database', label: 'Data' },
]

/**
 * Offline fallback for the model step. The live list comes from GET /ai/models;
 * this static copy (same curated names) is used only when the catalog cannot be
 * loaded. `supported: false` providers cannot run on the execution engine yet.
 */
export const AI_MODEL_PROVIDERS: {
  provider: AIModelProvider
  variants: string[]
  supported: boolean
  isFreeTier: boolean
}[] = [
  { provider: 'Gemini', variants: ['Gemini 2.5 Flash', 'Gemini 2.5 Pro', 'Gemini 2.5 Flash-Lite'], supported: true, isFreeTier: true },
  { provider: 'Groq', variants: ['Llama 3.3 70B Versatile (Groq)', 'Llama 3.1 8B Instant (Groq)'], supported: true, isFreeTier: true },
  { provider: 'OpenRouter', variants: ['Llama 3.3 70B Instruct (OpenRouter Free)', 'Gemma 3 27B IT (OpenRouter Free)'], supported: true, isFreeTier: true },
  { provider: 'OpenAI', variants: ['GPT-4o', 'GPT-4o Mini', 'GPT-4.1', 'GPT-4.1 Mini'], supported: true, isFreeTier: false },
  { provider: 'Anthropic', variants: ['Claude Opus 5.5', 'Claude Sonnet 5.5', 'Claude Haiku 5.5'], supported: true, isFreeTier: false },
  { provider: 'NVIDIA', variants: ['Nemotron 3.5 Lightning'], supported: true, isFreeTier: true },
  { provider: 'Local Model', variants: ['Llama 3.3 70B (Local)', 'Qwen 2.5 Coder'], supported: false, isFreeTier: false },
  { provider: 'Custom Model', variants: ['Custom OpenAI-Compatible Endpoint'], supported: false, isFreeTier: false },
]

/**
 * The tools an agent can be given. Every id is a key the execution engine
 * registers (ai-engine/app/tools/registry.py), so anything switched on here
 * can really be used in a run. The studio still asks the engine which of
 * them are ready before it says so.
 */
export const DEFAULT_TOOLS: ToolIntegrationItem[] = [
  {
    id: 'calculator',
    name: 'Calculator',
    description: 'Works out sums exactly instead of estimating them.',
    example: 'What is 18% GST on ₹12,450?',
    iconName: 'calculator',
    tone: 'gold',
    enabled: false,
  },
  {
    id: 'date_time',
    name: 'Date and time',
    description: 'Looks up today\'s date, counts the days between two dates and adds days to a date.',
    example: 'How many days are left until 31 March?',
    iconName: 'calendar',
    tone: 'sky',
    enabled: false,
  },
  {
    id: 'text_stats',
    name: 'Text counter',
    description: 'Counts words, characters and sentences, and estimates reading time.',
    example: 'Is this caption under 280 characters?',
    iconName: 'type',
    tone: 'plum',
    enabled: false,
  },
  {
    id: 'unit_convert',
    name: 'Unit converter',
    description: 'Converts length, weight, volume, area, speed, time, data size and temperature.',
    example: 'Convert 2 cups and 8 oz to metric.',
    iconName: 'ruler',
    tone: 'lime',
    enabled: false,
  },
  {
    id: 'split_bill',
    name: 'Bill splitter',
    description: 'Works out what each person owes, with items only some shared, tax and tip.',
    example: 'Split ₹3,600 plus 5% tax between four of us.',
    iconName: 'calculator',
    tone: 'coral',
    enabled: false,
  },
  {
    id: 'stock_plan',
    name: 'Stock planner',
    description: 'Works out days of stock left, how much to reorder and the last safe order date.',
    example: 'Rice: 40 kg left, sell 6 kg a day, delivery takes 3 days.',
    iconName: 'calculator',
    tone: 'lime',
    enabled: false,
  },
  {
    id: 'invoice_check',
    name: 'Invoice checker',
    description: 'Recalculates every line, the GST split and the total, and compares them with the invoice.',
    example: '3 hubs at ₹850, stated ₹2,700, GST 18%.',
    iconName: 'calculator',
    tone: 'lime',
    enabled: false,
  },
  {
    id: 'read_web_page',
    name: 'Web page reader',
    description: 'Opens a public web page by its address and reads the text on it.',
    example: 'Summarise the page at this address.',
    iconName: 'globe',
    tone: 'teal',
    enabled: false,
  },
  {
    id: 'web_search',
    name: 'Web search',
    description: 'Looks things up on the web. Works once a search key is added on the server.',
    example: 'Find this company\'s official website.',
    iconName: 'search',
    tone: 'coral',
    enabled: false,
  },
  {
    id: 'http_request',
    name: 'Public API call',
    description: 'Fetches data from a public API address. Private and local addresses are blocked.',
    example: 'Get the JSON at this address and read the price field.',
    iconName: 'plug',
    tone: 'sky',
    enabled: false,
  },
]

/** Keys older drafts and agents used for a tool that now has a real one. */
export const LEGACY_TOOL_KEYS: Record<string, string> = { 'web-search': 'web_search' }

/** The catalogue with the given tools switched on; unknown keys are ignored. */
export function toolsWith(enabledIds: Iterable<string>): ToolIntegrationItem[] {
  const on = new Set(Array.from(enabledIds, (id) => LEGACY_TOOL_KEYS[id] ?? id))
  return DEFAULT_TOOLS.map((t) => ({ ...t, enabled: on.has(t.id) }))
}

export const INITIAL_FLOW_NODES: BuilderFlowNode[] = [
  {
    id: 'node-start',
    type: 'agentNode',
    position: { x: 185, y: 16 },
    data: {
      kind: 'start',
      label: 'Start',
      subtitle: 'User Request',
      configNote: 'Entry trigger for incoming user prompts.',
    },
  },
  {
    id: 'node-llm',
    type: 'agentNode',
    position: { x: 165, y: 118 },
    data: {
      kind: 'llm',
      label: 'LLM Agent',
      subtitle: 'Gemini 2.5 Flash',
      configNote: 'Follows the instructions with the selected model.',
    },
  },
  {
    id: 'node-response',
    type: 'agentNode',
    position: { x: 175, y: 222 },
    data: {
      kind: 'response',
      label: 'Response',
      subtitle: 'Return to User',
      configNote: 'Returns the answer.',
    },
  },
]

export const INITIAL_FLOW_EDGES: BuilderFlowEdge[] = [
  { id: 'e-start-llm', source: 'node-start', target: 'node-llm', animated: true },
  { id: 'e-llm-response', source: 'node-llm', target: 'node-response', animated: true },
]

/** A new agent: empty text, no tools, and the simplest flow that is valid. */
export const DEFAULT_AGENT_DRAFT: AgentBuilderDraft = {
  name: '',
  shortDescription: '',
  fullDescription: '',
  category: 'Productivity',
  iconKey: 'bot',
  tags: [],
  modelProvider: 'Gemini',
  modelVariant: 'Gemini 2.5 Flash',
  temperature: 0.4,
  maxTokens: 4096,
  responseFormat: 'Markdown',
  personality: 'Precise & Concise',
  systemInstructions: '',
  knowledge: '',
  starterPrompts: [],
  tools: DEFAULT_TOOLS,
  nodes: INITIAL_FLOW_NODES,
  edges: INITIAL_FLOW_EDGES,
  pricingTier: 'free',
  priceAda: '',
  freeTrialEnabled: false,
  dailyLimit: '100',
  visibility: 'public',
  marketplaceCategory: 'Productivity',
  termsAccepted: false,
}

export const NODE_TEMPLATE_META: Record<
  WorkflowNodeKind,
  { label: string; subtitle: string; configNote: string }
> = {
  start: {
    label: 'Start',
    subtitle: 'User Request',
    configNote: 'Entry point for agent execution.',
  },
  llm: {
    label: 'LLM Agent',
    subtitle: 'Reasoning Core',
    configNote: 'Runs system instructions with selected model.',
  },
  tool: {
    label: 'Tool',
    subtitle: 'External Action',
    configNote: `Invokes an enabled ${brand.name} tool.`,
  },
  condition: {
    label: 'Condition',
    subtitle: 'Branch Logic',
    configNote: 'Routes execution based on prompt intent.',
  },
  action: {
    label: 'Action',
    subtitle: 'Custom Step',
    configNote: 'Transforms payload or triggers webhook.',
  },
  memory: {
    label: 'Memory',
    subtitle: 'Context Store',
    configNote: 'Reads/writes session memory.',
  },
  response: {
    label: 'Response',
    subtitle: 'Return to User',
    configNote: 'Formats and returns final output.',
  },
}
