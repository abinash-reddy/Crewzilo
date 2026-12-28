import { modelAnswerSchema, CUSTOM_AGENT_TOOLS, type ModelAnswer } from './advisor.validator.js'
import type { CatalogAgent } from './advisor.repository.js'

export interface Suggestion {
  agent: Omit<CatalogAgent, 'tags' | 'starters'>
  reason: string
  /** Text to put in the message box. An example only when `isExample`. */
  firstTask: string
  isExample: boolean
}

export interface CustomAgent {
  name: string
  job: string
  instructions: string
  firstTask: string
  tools: string[]
}

export interface Advice {
  source: 'ai' | 'keywords'
  summary: string
  suggestions: Suggestion[]
  customAgent: CustomAgent | null
}

const MAX_SUGGESTIONS = 6

const publicAgent = ({ tags: _tags, starters: _starters, ...agent }: CatalogAgent) => agent

/** The JSON object inside a model reply, with or without a code fence. */
export function parseModelAnswer(text: string): ModelAnswer | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  try {
    const parsed = modelAnswerSchema.safeParse(JSON.parse(text.slice(start, end + 1)))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

/**
 * Turns the model's answer into advice. Prices, names and ids always come from
 * the catalogue; an agent that is not in it is dropped. Null when nothing is left.
 */
export function adviceFromModel(answer: ModelAnswer, catalog: CatalogAgent[]): Advice | null {
  const bySlug = new Map(catalog.map((a) => [a.slug.toLowerCase(), a]))
  const suggestions: Suggestion[] = []
  for (const pick of answer.agents) {
    const agent = bySlug.get(pick.slug.toLowerCase())
    if (!agent || suggestions.some((s) => s.agent.id === agent.id)) continue
    suggestions.push({ agent: publicAgent(agent), reason: pick.reason, firstTask: pick.firstTask, isExample: false })
    if (suggestions.length === MAX_SUGGESTIONS) break
  }
  if (suggestions.length === 0) return null
  const allowed = new Set<string>(CUSTOM_AGENT_TOOLS)
  return {
    source: 'ai',
    summary: answer.summary,
    suggestions,
    customAgent: answer.customAgent
      ? { ...answer.customAgent, tools: Array.from(new Set(answer.customAgent.tools.filter((t) => allowed.has(t)))) }
      : null,
  }
}

/** Words in a description that point at a kind of work. Keys are category slugs/names in lower case. */
const NEEDS: Record<string, RegExp> = {
  support: /\b(customers?|clients?|complaints?|repl(?:y|ies)|refunds?|orders?|deliver(?:y|ies)|patients?|guests?|bookings?|support)\b/g,
  marketing: /\b(market(?:ing)?|instagram|facebook|social|posts?|brand|promot\w*|advert\w*|followers|launch|products?|menu)\b/g,
  sales: /\b(sales|sell(?:ing|s)?|leads?|clients?|wholesale|b2b|quotes?|prospects?)\b/g,
  finance: /\b(invoices?|bills?|gst|tax|prices?|pricing|costs?|cash|money|budget|payments?|profit|expenses?)\b/g,
  operations: /\b(staff|team|employees?|stock|inventory|suppliers?|meetings?|schedule|hir(?:e|ing)|shop|store|warehouse|kitchen)\b/g,
  business: /\b(start-?up|idea|business plan|investors?|pitch|founders?|company|launch|agency)\b/g,
  product: /\b(app|reviews?|feedback|users?|software|website|product)\b/g,
  education: /\b(students?|study|exams?|school|college|courses?|teach\w*|tuition|coaching)\b/g,
  research: /\b(research|articles?|reports?|competitors?|website)\b/g,
  productivity: /\b(deadlines?|projects?|dates?|planning|recipes?|measure\w*)\b/g,
}

const unique = (words: Iterable<string>) => Array.from(new Set(words))

/**
 * Plain word matching, used when no model can answer. The reason says exactly
 * which words matched, and the task is the agent's own example.
 */
export function adviceFromKeywords(business: string, catalog: CatalogAgent[]): Advice {
  const text = business.toLowerCase()
  const words = new Set(text.match(/[a-z]{4,}/g) ?? [])
  const scored = catalog
    .map((agent, order) => {
      const kind = agent.category?.toLowerCase() ?? ''
      const byKind = NEEDS[kind] ? unique(text.match(NEEDS[kind]) ?? []) : []
      const own = `${agent.name} ${agent.shortDescription} ${agent.tags.join(' ')}`.toLowerCase().match(/[a-z]{4,}/g) ?? []
      const direct = unique(own).filter((w) => words.has(w) && !['with', 'from', 'your', 'that', 'this', 'what', 'have', 'into', 'their'].includes(w))
      return { agent, order, hits: unique([...direct, ...byKind]), score: direct.length * 2 + byKind.length }
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, MAX_SUGGESTIONS)

  return {
    source: 'keywords',
    summary: '',
    suggestions: scored.map(({ agent, hits }) => ({
      agent: publicAgent(agent),
      reason: `Your description mentions ${hits.slice(0, 3).map((h) => `“${h}”`).join(', ')}.`,
      firstTask: agent.starters[0] ?? '',
      isExample: true,
    })),
    customAgent: null,
  }
}
