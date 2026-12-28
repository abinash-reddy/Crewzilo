/**
 * Ready-made agent teams. Each is a chain of ready-made agents with the
 * hand-over text already written, so it runs as soon as it is added. No React,
 * no requests: the page that uses a template creates the agents and the team.
 */
import { STARTER_AGENTS, type AgentTemplate } from '@/features/agent-builder/data/agentTemplates'
import type { ToolTone } from '@/features/agent-builder/types/builderTypes'
import { FINISH_KEY, START_KEY, type TeamFlow } from '@/features/workflows/teamFlow'

export interface TeamTemplateStep {
  /** Id of a ready-made agent (agentTemplates.ts). */
  agent: string
  /** What this step is told. May use {{input.message}}, {{previous.text}} and {{step_N.text}}. */
  prompt: string
}

export interface TeamTemplate {
  id: string
  name: string
  summary: string
  tone: ToolTone
  /** A task that shows what the team does. */
  taskExample: string
  steps: TeamTemplateStep[]
}

export const TEAM_TEMPLATES: TeamTemplate[] = [
  {
    id: 'page-to-post',
    name: 'Web page to social post',
    summary: 'One agent reads the page you link, the next turns its key points into a post.',
    tone: 'teal',
    taskExample: 'https://example.com',
    steps: [
      { agent: 'page', prompt: 'Read this page and list its key points: {{input.message}}' },
      { agent: 'post', prompt: 'Write a LinkedIn post from these key points. Use only what they say.\n\n{{previous.text}}' },
    ],
  },
  {
    id: 'write-review-polish',
    name: 'Write, review, polish',
    summary: 'A writer drafts an email, a reviewer lists what to fix, and the writer applies the fixes.',
    tone: 'plum',
    taskExample: 'Ask our supplier to move Friday\'s delivery to Monday morning. We can receive from 8 am.',
    steps: [
      { agent: 'email', prompt: '{{input.message}}' },
      { agent: 'reviewer', prompt: 'Review this draft email:\n\n{{previous.text}}' },
      {
        agent: 'email',
        prompt:
          'Rewrite the email below, applying every change in the review. Return only the final email.\n\nEmail:\n{{step_1.text}}\n\nReview:\n{{previous.text}}',
      },
    ],
  },
  {
    id: 'meeting-follow-up',
    name: 'Meeting to follow-up email',
    summary: 'Rough notes become decisions and action items, then a follow-up email for the people who were there.',
    tone: 'lime',
    taskExample: 'Notes: Priya will send the budget by Tuesday. We agreed to launch on 12 May. Dev still needs the API keys.',
    steps: [
      { agent: 'meeting', prompt: '{{input.message}}' },
      {
        agent: 'email',
        prompt: 'Write a follow-up email to the attendees from these meeting notes. List each action with its owner and date.\n\n{{previous.text}}',
      },
    ],
  },
  {
    id: 'study-pack',
    name: 'Notes to study pack',
    summary: 'Paste study material: one agent briefs it, the next teaches it and asks you three questions.',
    tone: 'sky',
    taskExample:
      'Photosynthesis turns light, water and carbon dioxide into glucose and oxygen. It happens in chloroplasts. The light reactions make ATP and NADPH; the Calvin cycle uses them to fix carbon.',
    steps: [
      { agent: 'research', prompt: 'Write a brief of this study material:\n\n{{input.message}}' },
      { agent: 'tutor', prompt: 'Teach the material in this brief, then ask three check questions.\n\n{{previous.text}}' },
    ],
  },
  {
    id: 'notes-to-headline',
    name: 'Notes to headline',
    summary: 'Long notes are cut down to a brief, then turned into five headlines with a recommended one.',
    tone: 'gold',
    taskExample:
      'Example notes: our bakery started weekend delivery last month. Orders go in by Friday 6 pm. Most weekend orders are bread and birthday cakes. Customers keep asking for a later cut-off time.',
    steps: [
      { agent: 'research', prompt: 'Write a brief of this text:\n\n{{input.message}}' },
      { agent: 'headline', prompt: 'Write headlines for this brief:\n\n{{previous.text}}' },
    ],
  },
  {
    id: 'invoice-query',
    name: 'Check an invoice and query it',
    summary: 'A checker recalculates every total, then a writer drafts the email asking for a correction.',
    tone: 'coral',
    taskExample: 'Invoice: 12 chairs at ₹1,450 each, GST 18%, total stated ₹20,932.',
    steps: [
      { agent: 'numbers', prompt: 'Check this invoice:\n\n{{input.message}}' },
      {
        agent: 'email',
        prompt:
          'Write a polite email to the supplier asking them to correct the mismatches found below. If everything matches, write a short confirmation instead.\n\n{{previous.text}}',
      },
    ],
  },
]

/** Step keys are fixed so a prompt can name an earlier step: step_1, step_2 … */
export const templateStepKey = (index: number) => `step_${index + 1}`

/** The ready-made agents a team needs, each once, in the order they first appear. */
export function agentsNeeded(template: TeamTemplate): AgentTemplate[] {
  const ids = Array.from(new Set(template.steps.map((s) => s.agent)))
  return ids.map((id) => {
    const found = STARTER_AGENTS.find((a) => a.id === id)
    if (!found) throw new Error(`Team template ${template.id} names an unknown agent: ${id}`)
    return found
  })
}

/** The team as the builder edits it, once every ready-made agent has a real id. */
export function teamFlowFrom(template: TeamTemplate, agentIds: Record<string, string>): TeamFlow {
  return {
    outputTemplate: '',
    steps: template.steps.map((step, i) => {
      const starter = STARTER_AGENTS.find((a) => a.id === step.agent)
      const agentId = agentIds[step.agent]
      if (!starter || !agentId) throw new Error(`No agent for step ${i + 1} of ${template.id}`)
      return {
        key: templateStepKey(i),
        kind: 'agent' as const,
        label: starter.draft.name,
        agentId,
        prompt: step.prompt,
        template: '',
        expression: '',
        raw: null,
      }
    }),
  }
}

/** Placeholders a template prompt uses that will not be filled in when it runs. */
export function unknownPlaceholders(template: TeamTemplate): string[] {
  const bad: string[] = []
  template.steps.forEach((step, i) => {
    const earlier = new Set(Array.from({ length: i }, (_, j) => templateStepKey(j)))
    for (const match of step.prompt.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)) {
      const [root, field] = match[1].split('.')
      const ok =
        (root === 'input' && field === 'message') ||
        (root === 'previous' && field === 'text' && i > 0) ||
        (earlier.has(root) && field === 'text')
      if (!ok || root === START_KEY || root === FINISH_KEY) bad.push(`${templateStepKey(i)}: ${match[0]}`)
    }
  })
  return bad
}
