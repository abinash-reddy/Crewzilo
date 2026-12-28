/** The sums and drafts behind the advisor page. No React, no requests. */
import { DEFAULT_AGENT_DRAFT, toolsWith } from '@/features/agent-builder/data/builderMockData'
import type { AgentBuilderDraft } from '@/features/agent-builder/types/builderTypes'
import type { AgentSuggestion, CustomAgentIdea } from '@/features/advisor/advisorApi'

export const MIN_DESCRIPTION = 15
export const MAX_DESCRIPTION = 2000
export const MAX_RUNS = 999

export const EXAMPLE_BUSINESSES: { label: string; text: string }[] = [
  {
    label: 'Bakery',
    text: 'I run a small bakery with four staff. We sell bread and birthday cakes, take orders on WhatsApp and have just started weekend home delivery. I lose time answering customers, I sometimes run out of flour and I never know what to post on Instagram.',
  },
  {
    label: 'Online clothes shop',
    text: 'I sell handmade cotton clothes online. I need product descriptions for forty items, a clear returns policy and better answers to customers who ask about sizes. I am not sure my prices cover my costs.',
  },
  {
    label: 'Dental clinic',
    text: 'We are a dental clinic with two dentists and a receptionist. Patients ask the same questions every day about timings, prices and appointments. We read reviews rarely and want to hire one more assistant.',
  },
  {
    label: 'Startup idea',
    text: 'We are three friends with an idea for an app that lets hostel students share leftover food instead of wasting it. We need a simple business plan, a pitch for our college competition and a plan for the first month.',
  },
  {
    label: 'Student project',
    text: 'I am a final-year student. I have exams in six weeks, a group project with weekly meetings and a report with a strict word limit. I need help planning my study days, keeping meeting notes and understanding hard topics.',
  },
]

/** Runs a month, as typed: a whole number from 0 to MAX_RUNS. */
export function cleanRuns(value: string | number): number {
  const n = Math.floor(Number(value))
  return Number.isFinite(n) ? Math.min(MAX_RUNS, Math.max(0, n)) : 0
}

/** Price per run times the runs the person entered. Nothing is estimated. */
export function monthlyAda(suggestions: AgentSuggestion[], runs: Record<string, number>): number {
  const total = suggestions.reduce((sum, s) => sum + (s.agent.priceAda ?? 0) * (runs[s.agent.id] ?? 0), 0)
  return Math.round(total * 1_000_000) / 1_000_000
}

/** The studio draft for the agent designed for this business: private, free for its owner. */
export function draftFromIdea(idea: CustomAgentIdea, business: string): AgentBuilderDraft {
  return {
    ...DEFAULT_AGENT_DRAFT,
    name: idea.name,
    shortDescription: idea.job.slice(0, 160),
    fullDescription: idea.job,
    category: 'Business',
    marketplaceCategory: 'Business',
    tags: ['My business'],
    systemInstructions: idea.instructions,
    knowledge: `About the business, in the owner's words:\n${business.trim()}`,
    starterPrompts: [idea.firstTask.slice(0, 160)],
    tools: toolsWith(idea.tools),
    visibility: 'private',
  }
}
