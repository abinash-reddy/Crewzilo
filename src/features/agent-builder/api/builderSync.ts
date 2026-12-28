/**
 * Creation-studio draft <-> Crewzilo API. Pure mapping plus the three
 * server workflows the studio uses: save, load and publish. Nothing here
 * writes to localStorage: server agents live on the server only.
 */
import {
  agentsApi,
  type AgentCategory,
  type AgentToolInput,
  type CreateAgentInput,
  type ManagedAgent,
  type AgentTool,
} from '@/features/agents/api/agentsApi'
import { DEFAULT_AGENT_DRAFT, DEFAULT_TOOLS, LEGACY_TOOL_KEYS } from '@/features/agent-builder/data/builderMockData'
import type {
  AgentBuilderDraft,
  AgentCategoryOption,
  AgentIconKey,
  AIModelProvider,
  AgentPersonalityOption,
  BuilderFlowEdge,
  BuilderFlowNode,
  PricingTierOption,
  ResponseFormatOption,
  VisibilityOption,
} from '@/features/agent-builder/types/builderTypes'

const CATEGORY_OPTIONS: AgentCategoryOption[] = [
  'Coding',
  'Research',
  'Business',
  'Finance',
  'Marketing',
  'Productivity',
  'Education',
  'Other',
]
const ICON_KEYS: AgentIconKey[] = ['code', 'bot', 'search', 'bar-chart', 'sparkles', 'database']

/** Category name → server id ('Other' has no server category: null). */
export function categoryIdFor(name: AgentCategoryOption, categories: AgentCategory[]): string | null {
  return categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id ?? null
}

function toNumber(value: string): number | undefined {
  const n = Number(value)
  return value.trim() !== '' && Number.isFinite(n) ? n : undefined
}

/** Starters as they are stored: trimmed, no blanks, at most four. */
export function cleanStarters(prompts: string[]): string[] {
  return prompts.map((p) => p.trim().slice(0, 500)).filter(Boolean).slice(0, 4)
}

/** Strips React Flow runtime fields so only the graph itself is stored. */
function plainNodes(nodes: BuilderFlowNode[]) {
  return nodes.map((n) => ({ id: n.id, type: n.type, position: n.position, data: n.data }))
}
function plainEdges(edges: BuilderFlowEdge[]) {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    ...(e.animated ? { animated: true } : {}),
    ...(e.label ? { label: e.label } : {}),
  }))
}

export function draftToAgentInput(
  draft: AgentBuilderDraft,
  categories: AgentCategory[]
): Omit<CreateAgentInput, 'workspaceId'> {
  const category = draft.marketplaceCategory || draft.category
  const priceAda = toNumber(draft.priceAda)
  const dailyLimit = toNumber(draft.dailyLimit)
  return {
    name: draft.name.trim(),
    shortDescription: draft.shortDescription.trim(),
    fullDescription: draft.fullDescription.trim() || null,
    categoryId: categoryIdFor(category, categories),
    tags: draft.tags.map((t) => t.trim()).filter(Boolean).slice(0, 10),
    iconName: draft.iconKey,
    visibility: draft.visibility,
    config: {
      modelProvider: draft.modelProvider,
      modelVariant: draft.modelVariant,
      temperature: draft.temperature,
      maxTokens: draft.maxTokens,
      responseFormat: draft.responseFormat,
      personality: draft.personality,
      systemInstructions: draft.systemInstructions,
      knowledge: draft.knowledge.trim(),
      starterPrompts: cleanStarters(draft.starterPrompts),
      workflow: { nodes: plainNodes(draft.nodes), edges: plainEdges(draft.edges) },
    },
    pricing: {
      tier: draft.pricingTier,
      ...(draft.pricingTier !== 'free' && priceAda !== undefined ? { priceAda } : {}),
      freeTrial: draft.freeTrialEnabled,
      ...(dailyLimit !== undefined ? { dailyLimit: Math.max(0, Math.round(dailyLimit)) } : {}),
    },
  }
}

/** Every catalogue tool is sent with its on/off state. */
export function draftToTools(draft: AgentBuilderDraft): AgentToolInput[] {
  return draft.tools.map((t) => ({
    toolKey: t.id,
    toolName: t.name,
    description: t.description,
    isEnabled: t.enabled,
    config: {},
  }))
}

/** Version snapshot built the same way the server builds its default. */
export function draftToSnapshot(draft: AgentBuilderDraft) {
  return {
    systemPrompt: draft.systemInstructions,
    modelConfig: {
      modelProvider: draft.modelProvider,
      modelVariant: draft.modelVariant,
      temperature: draft.temperature,
      maxTokens: draft.maxTokens,
      responseFormat: draft.responseFormat,
      personality: draft.personality,
      ...(draft.knowledge.trim() ? { knowledge: draft.knowledge.trim() } : {}),
    },
    workflowSnapshot: {
      workflow: { nodes: plainNodes(draft.nodes), edges: plainEdges(draft.edges) },
      tools: draft.tools.map((t) => ({ toolKey: t.id, toolName: t.name, isEnabled: t.enabled })),
    },
  }
}

/** Server agent → studio draft. Unknown values fall back to studio defaults. */
export function agentToDraft(agent: ManagedAgent, tools: AgentTool[]): AgentBuilderDraft {
  const cfg = agent.config ?? {}
  const categoryName = agent.category?.name as AgentCategoryOption | undefined
  const category = categoryName && CATEGORY_OPTIONS.includes(categoryName) ? categoryName : 'Other'
  // A tool saved under an older key counts as the tool that replaced it.
  const enabled = new Set(tools.filter((t) => t.isEnabled).map((t) => LEGACY_TOOL_KEYS[t.toolKey] ?? t.toolKey))
  const catalogue = DEFAULT_TOOLS.map((t) => ({ ...t, enabled: enabled.has(t.id) }))
  const visibility: VisibilityOption =
    agent.visibility === 'team' ? 'private' : (agent.visibility as VisibilityOption)
  const workflow = cfg.workflow
  return {
    ...DEFAULT_AGENT_DRAFT,
    name: agent.name,
    shortDescription: agent.shortDescription,
    fullDescription: agent.fullDescription ?? '',
    category,
    marketplaceCategory: category,
    iconKey: ICON_KEYS.includes(agent.iconName as AgentIconKey) ? (agent.iconName as AgentIconKey) : 'sparkles',
    tags: agent.tags,
    modelProvider: (cfg.modelProvider as AIModelProvider) ?? DEFAULT_AGENT_DRAFT.modelProvider,
    modelVariant: cfg.modelVariant ?? DEFAULT_AGENT_DRAFT.modelVariant,
    temperature: cfg.temperature ?? DEFAULT_AGENT_DRAFT.temperature,
    maxTokens: cfg.maxTokens ?? DEFAULT_AGENT_DRAFT.maxTokens,
    responseFormat: (cfg.responseFormat as ResponseFormatOption) ?? DEFAULT_AGENT_DRAFT.responseFormat,
    personality: (cfg.personality as AgentPersonalityOption) ?? DEFAULT_AGENT_DRAFT.personality,
    systemInstructions: cfg.systemInstructions ?? '',
    knowledge: cfg.knowledge ?? '',
    starterPrompts: Array.isArray(cfg.starterPrompts) ? cfg.starterPrompts.filter((p) => typeof p === 'string') : [],
    tools: catalogue,
    nodes: workflow ? (workflow.nodes as unknown as BuilderFlowNode[]) : DEFAULT_AGENT_DRAFT.nodes,
    edges: workflow ? (workflow.edges as unknown as BuilderFlowEdge[]) : DEFAULT_AGENT_DRAFT.edges,
    pricingTier: agent.pricing.tier as PricingTierOption,
    priceAda: agent.pricing.priceAda !== null ? String(agent.pricing.priceAda) : '',
    freeTrialEnabled: agent.pricing.freeTrial,
    dailyLimit: agent.pricing.dailyLimit !== null ? String(agent.pricing.dailyLimit) : '',
    visibility,
    termsAccepted: true,
  }
}

export interface SaveResult {
  agent: ManagedAgent
  created: boolean
}

/** Creates or updates the agent, then replaces its tool set. */
export async function saveDraftToServer(
  agentId: string | null,
  draft: AgentBuilderDraft,
  categories: AgentCategory[]
): Promise<SaveResult> {
  const input = draftToAgentInput(draft, categories)
  let agent: ManagedAgent
  let created = false
  if (agentId) {
    const current = (await agentsApi.get(agentId)).agent
    // Visibility is locked while listed; send it only when it changes.
    const patch = { ...input } as Partial<typeof input>
    if (current.visibility === input.visibility || current.visibility === 'team') delete patch.visibility
    agent = (await agentsApi.update(agentId, patch)).agent
  } else {
    agent = (await agentsApi.create(input)).agent
    created = true
  }
  await agentsApi.replaceTools(agent.id, draftToTools(draft))
  return { agent, created }
}

export async function loadDraftFromServer(agentId: string) {
  const [{ agent }, { tools }] = await Promise.all([agentsApi.get(agentId), agentsApi.listTools(agentId)])
  return { agent, draft: agentToDraft(agent, tools) }
}

/** Puts the draft into the agent's unpublished version, so attempts do not pile up versions. */
async function upsertDraftVersion(agentId: string, draft: AgentBuilderDraft) {
  const versions = await agentsApi.listVersions(agentId, { limit: 100 })
  const pendingDraft = versions.items.find((v) => v.status === 'draft')
  const snapshot = draftToSnapshot(draft)
  return pendingDraft
    ? (await agentsApi.updateVersion(agentId, pendingDraft.id, snapshot)).version
    : (
        await agentsApi.createVersion(agentId, {
          title: versions.items.length === 0 ? 'Initial release' : 'Studio release',
          ...snapshot,
        })
      ).version
}

/**
 * Stores what a test run needs. A new agent is created privately first; an
 * existing one keeps its listing untouched and only gets a draft version.
 */
export async function prepareTestRun(
  agentId: string | null,
  draft: AgentBuilderDraft,
  categories: AgentCategory[]
): Promise<{ agentId: string; versionId: string; created: ManagedAgent | null }> {
  const created = agentId ? null : (await saveDraftToServer(null, draft, categories)).agent
  const id = agentId ?? created!.id
  try {
    return { agentId: id, versionId: (await upsertDraftVersion(id, draft)).id, created }
  } catch (err) {
    // The agent exists now: say so, or the next attempt would create a second one.
    if (created) throw new TestPrepareError(created, err)
    throw err
  }
}

/** The new agent was saved but its test version was not. */
export class TestPrepareError extends Error {
  readonly agent: ManagedAgent
  constructor(agent: ManagedAgent, cause: unknown) {
    super('The draft was saved, but its test version could not be created. Try again.', { cause })
    this.agent = agent
  }
}

/**
 * Publishing = save, snapshot into a draft version (reusing an unpublished
 * draft so failed attempts do not pile up versions), then list it.
 * Already-published agents get the new version as their current release.
 */
export async function publishFromStudio(
  agentId: string | null,
  draft: AgentBuilderDraft,
  categories: AgentCategory[]
): Promise<{ agent: ManagedAgent; versionNumber: string }> {
  const { agent: saved } = await saveDraftToServer(agentId, draft, categories)
  const version = await upsertDraftVersion(saved.id, draft)

  if (saved.status === 'published') {
    await agentsApi.publishVersion(saved.id, version.id, 'Published from Agent Studio')
    const { agent } = await agentsApi.get(saved.id)
    return { agent, versionNumber: version.versionNumber }
  }
  const { agent } = await agentsApi.publish(saved.id, { versionId: version.id, notes: 'Published from Agent Studio' })
  return { agent, versionNumber: version.versionNumber }
}
