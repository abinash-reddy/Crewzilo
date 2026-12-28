import { authorizedRequest } from '@/features/auth/api/authorizedRequest'

export interface SuggestedAgent {
  id: string
  slug: string
  name: string
  shortDescription: string
  category: string | null
  priceAda: number | null
  tools: string[]
}

export interface AgentSuggestion {
  agent: SuggestedAgent
  reason: string
  firstTask: string
  /** True when the task is the agent's own example, not written for this business. */
  isExample: boolean
}

export interface CustomAgentIdea {
  name: string
  job: string
  instructions: string
  firstTask: string
  tools: string[]
}

export interface Advice {
  source: 'ai' | 'keywords'
  summary: string
  suggestions: AgentSuggestion[]
  customAgent: CustomAgentIdea | null
  /** Why no model answered; null when one did. */
  aiUnavailable: string | null
}

export const advisorApi = {
  suggest(business: string) {
    return authorizedRequest<Advice>('/advisor/suggest', { method: 'POST', body: JSON.stringify({ business }) })
  },
}
