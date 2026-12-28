import { AppError } from '../../utils/apiResponse.js'
import { authRepository } from '../auth/auth.repository.js'
import type { TeamRole } from '../teams/teams.repository.js'
import { workspacesService } from '../workspaces/workspaces.service.js'
import { agentsRepository } from './agents.repository.js'
import type { AgentPermissions, AgentRow } from './agents.types.js'

/**
 * Agent authorization. One function decides what a user may do with an agent;
 * every endpoint goes through it, so a direct API call cannot do more than the
 * UI offers.
 *
 * Personal agents (no workspace) belong to their creator alone.
 *
 * Team agents live in a workspace. The caller's effective workspace role comes
 * from WorkspacesService (active team membership + seat, or team Owner/Admin),
 * and its permissions come from the seeded RBAC tables (role_permissions):
 *   - view:    anyone with workspace access, except `private` agents, which
 *              only the creator and workspace Owners/Admins can see;
 *   - edit:    `agents:write` AND (creator OR Owner/Admin);
 *   - publish: `agents:publish` AND (creator OR Owner/Admin) — also covers
 *              unpublish, archive, delete, version publish and rollback.
 * A creator who has lost workspace access keeps no rights over the team agent.
 *
 * Anyone (even signed out) may view a published `public` or `unlisted` agent
 * whose owner account is active — read-only, without its configuration.
 */
export function computePermissions(
  agent: AgentRow,
  userId: string | null,
  role: TeamRole | null,
  rolePermissions: string[]
): AgentPermissions {
  const isOwner = userId !== null && agent.owner_id === userId
  const publiclyListed =
    agent.status === 'published' &&
    (agent.visibility === 'public' || agent.visibility === 'unlisted') &&
    agent.owner_account_status === 'active'

  if (!agent.workspace_id) {
    return {
      canView: isOwner || publiclyListed,
      canEdit: isOwner,
      canPublish: isOwner,
      canDelete: isOwner,
    }
  }

  const isAdmin = role === 'Owner' || role === 'Admin'
  const mayManage = role !== null && (isAdmin || isOwner)
  const canEdit = mayManage && rolePermissions.includes('agents:write')
  const canPublish = mayManage && rolePermissions.includes('agents:publish')
  const teamCanSee = role !== null && (agent.visibility !== 'private' || isOwner || isAdmin)
  return {
    canView: canEdit || teamCanSee || publiclyListed,
    canEdit,
    canPublish,
    canDelete: canPublish,
  }
}

export interface AgentAccess {
  agent: AgentRow
  permissions: AgentPermissions
  role: TeamRole | null
}

export async function resolveAccess(agent: AgentRow, userId: string | null): Promise<AgentAccess> {
  let role: TeamRole | null = null
  let rolePermissions: string[] = []
  if (userId && agent.workspace_id && agent.team_id) {
    role = await workspacesService.effectiveRoleIn(agent.team_id, agent.workspace_id, userId)
    if (role) rolePermissions = await authRepository.getPermissionsForRole(role)
  }
  return { agent, role, permissions: computePermissions(agent, userId, role, rolePermissions) }
}

/**
 * Loads an agent the caller may at least view. Agents the caller cannot see
 * are reported as 404, so private and unpublished agents cannot be probed.
 */
export async function loadViewableAgent(agentId: string, userId: string | null): Promise<AgentAccess> {
  const agent = await agentsRepository.findById(agentId)
  if (!agent) throw agentNotFound()
  const access = await resolveAccess(agent, userId)
  if (!access.permissions.canView) throw agentNotFound()
  return access
}

export function agentNotFound(): AppError {
  return new AppError('Agent not found', 404, 'AGENT_NOT_FOUND')
}

export function requirePermission(
  access: AgentAccess,
  permission: 'canEdit' | 'canPublish' | 'canDelete'
): void {
  if (!access.permissions[permission]) {
    const what = { canEdit: 'edit', canPublish: 'publish or archive', canDelete: 'delete' }[permission]
    throw new AppError(`You do not have permission to ${what} this agent`, 403, 'AGENT_FORBIDDEN')
  }
}

export function requireNotArchived(access: AgentAccess): void {
  if (access.agent.status === 'archived') {
    throw new AppError(
      'Archived agents are read-only. Duplicate it to continue working on a copy.',
      409,
      'AGENT_ARCHIVED'
    )
  }
}

/** Whether the user may create agents in the workspace (`agents:write` there). */
export async function assertCanCreateIn(workspaceId: string, userId: string): Promise<string> {
  const ws = await workspacesService.getWorkspaceTeam(workspaceId)
  if (!ws) throw new AppError('Workspace not found', 404, 'WORKSPACE_NOT_FOUND')
  const role = await workspacesService.effectiveRoleIn(ws.teamId, workspaceId, userId)
  if (!role) throw new AppError('Workspace access denied', 403, 'WORKSPACE_FORBIDDEN')
  const perms = await authRepository.getPermissionsForRole(role)
  if (!perms.includes('agents:write')) {
    throw new AppError('Your workspace role cannot create agents', 403, 'AGENT_FORBIDDEN')
  }
  return ws.teamId
}
