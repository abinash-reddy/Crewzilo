/**
 * Puts a ready-made agent or team into the signed-in person's account.
 * Everything created is their own, private and free to run; a ready-made
 * agent they already have is reused instead of being created twice.
 */
import { prepareTestRun } from '@/features/agent-builder/api/builderSync'
import type { AgentTemplate } from '@/features/agent-builder/data/agentTemplates'
import type { AgentCategory, ManagedAgent } from '@/features/agents/api/agentsApi'
import { agentsNeeded, teamFlowFrom, type TeamTemplate } from '@/features/library/teamTemplates'
import { workflowsApi } from '@/features/workflows/api/workflowsApi'
import { toGraph } from '@/features/workflows/teamFlow'

/** The copy of a ready-made agent this person already owns, if any. */
export function ownedCopy(template: AgentTemplate, mine: ManagedAgent[]): ManagedAgent | undefined {
  return mine.find((a) => a.permissions.canEdit && a.status !== 'archived' && a.name === template.draft.name)
}

/** Returns the id of the person's copy, creating it (with a first version to run) when missing. */
export async function addStarterAgent(
  template: AgentTemplate,
  categories: AgentCategory[],
  mine: ManagedAgent[]
): Promise<{ agentId: string; created: boolean }> {
  const existing = ownedCopy(template, mine)
  if (existing) return { agentId: existing.id, created: false }
  const prepared = await prepareTestRun(null, template.draft, categories)
  return { agentId: prepared.agentId, created: true }
}

/** Adds the agents a team needs, then saves the team. Returns the new team's id. */
export async function addStarterTeam(
  template: TeamTemplate,
  categories: AgentCategory[],
  mine: ManagedAgent[]
): Promise<{ workflowId: string; agentsCreated: number }> {
  const ids: Record<string, string> = {}
  let agentsCreated = 0
  // One at a time: a failure half-way leaves agents that the next attempt reuses.
  for (const starter of agentsNeeded(template)) {
    const added = await addStarterAgent(starter, categories, mine)
    ids[starter.id] = added.agentId
    if (added.created) agentsCreated += 1
  }
  const saved = await workflowsApi.create({
    name: template.name,
    description: template.summary,
    graph: toGraph(teamFlowFrom(template, ids)),
  })
  return { workflowId: saved.workflow.id, agentsCreated }
}
