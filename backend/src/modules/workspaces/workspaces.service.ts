import { notificationService } from '../../services/notification.service.js'
import { AppError } from '../../utils/apiResponse.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { teamsRepository, type TeamRole } from '../teams/teams.repository.js'
import { workspacesRepository } from './workspaces.repository.js'

const ROLE_RANK: Record<TeamRole, number> = {
  Owner: 1,
  Admin: 2,
  Developer: 3,
  Collaborator: 4,
  Viewer: 5,
}

export class WorkspacesService {
  /**
   * Workspace access always requires an active membership in the parent team
   * (a suspended team member loses every workspace of that team). Within that,
   * team Owners/Admins can reach all workspaces; others need a workspace seat.
   * The effective role is the stronger of the two.
   */
  /**
   * The user's effective role in a workspace, or null without access. Shared
   * with other modules (e.g. agents) so workspace authorization lives in one
   * place.
   */
  public async getEffectiveRole(
    workspaceId: string,
    userId: string
  ): Promise<TeamRole | null> {
    const ws = await workspacesRepository.findById(workspaceId)
    if (!ws) return null
    return this.effectiveRoleIn(ws.teamId, workspaceId, userId)
  }

  /** Lightweight existence check returning the workspace's team. */
  public async getWorkspaceTeam(workspaceId: string): Promise<{ teamId: string } | null> {
    const teamId = await teamsRepository.getWorkspaceTeamId(workspaceId)
    return teamId ? { teamId } : null
  }

  /** Same as getEffectiveRole when the workspace's team is already known. */
  public async effectiveRoleIn(
    teamId: string,
    workspaceId: string,
    userId: string
  ): Promise<TeamRole | null> {
    const teamMember = await teamsRepository.getMembership(teamId, userId)
    if (!teamMember || teamMember.membershipStatus !== 'active') return null

    const wsMember = await workspacesRepository.getWorkspaceMembership(workspaceId, userId)
    const hasSeat = wsMember?.membershipStatus === 'active'
    const isTeamAdmin = teamMember.role === 'Owner' || teamMember.role === 'Admin'
    if (!hasSeat && !isTeamAdmin) return null

    const candidates: TeamRole[] = []
    if (hasSeat && wsMember) candidates.push(wsMember.role)
    if (isTeamAdmin) candidates.push(teamMember.role)
    return candidates.reduce((best, r) => (ROLE_RANK[r] < ROLE_RANK[best] ? r : best))
  }

  private async requireWorkspaceAccess(workspaceId: string, userId: string) {
    const ws = await workspacesRepository.findById(workspaceId)
    if (!ws) {
      throw new AppError('Workspace not found', 404, 'WORKSPACE_NOT_FOUND')
    }
    const effectiveRole = await this.effectiveRoleIn(ws.teamId, workspaceId, userId)
    if (!effectiveRole) {
      throw new AppError('Workspace access denied', 403, 'WORKSPACE_FORBIDDEN')
    }
    return { ws, effectiveRole }
  }

  /** Role-change rules shared by assign and update. */
  private assertCanGrant(
    actorRole: TeamRole,
    grantedRole: TeamRole,
    currentTargetRole?: TeamRole
  ) {
    if (ROLE_RANK[grantedRole] < ROLE_RANK[actorRole]) {
      throw new AppError('Cannot grant a role above your own', 403, 'PRIVILEGE_ESCALATION')
    }
    if ((grantedRole === 'Owner' || currentTargetRole === 'Owner') && actorRole !== 'Owner') {
      throw new AppError('Only an Owner can grant or change Owner roles', 403, 'FORBIDDEN')
    }
    if (
      currentTargetRole &&
      actorRole !== 'Owner' &&
      ROLE_RANK[currentTargetRole] <= ROLE_RANK[actorRole]
    ) {
      throw new AppError(
        'Admins can only change members with a lower role',
        403,
        'PRIVILEGE_ESCALATION'
      )
    }
  }

  private async requireWorkspaceAdmin(workspaceId: string, userId: string) {
    const { ws, effectiveRole } = await this.requireWorkspaceAccess(workspaceId, userId)
    if (effectiveRole !== 'Owner' && effectiveRole !== 'Admin') {
      throw new AppError(
        'Owner or Admin role required to manage this workspace',
        403,
        'FORBIDDEN'
      )
    }
    return { ws, effectiveRole }
  }

  public async createWorkspace(input: {
    teamId: string
    name: string
    description?: string
    ownerId: string
  }) {
    const teamMember = await teamsRepository.getMembership(input.teamId, input.ownerId)
    if (!teamMember || teamMember.membershipStatus !== 'active') {
      throw new AppError('You are not an active member of this team', 403, 'TEAM_FORBIDDEN')
    }
    if (
      teamMember.role !== 'Owner' &&
      teamMember.role !== 'Admin' &&
      teamMember.role !== 'Developer'
    ) {
      throw new AppError(
        'Insufficient team role to create a workspace',
        403,
        'FORBIDDEN'
      )
    }

    const ws = await workspacesRepository.createWorkspace(input)
    await notificationService.create({
      userId: input.ownerId,
      category: 'workspace',
      title: 'Workspace Created',
      body: `Workspace "${ws.name}" was created.`,
      entityType: 'workspace',
      entityId: ws.id,
    })
    return ws
  }

  public async listWorkspaces(
    userId: string,
    options: {
      page: number
      limit: number
      sortBy: string
      sortOrder: 'asc' | 'desc'
      search?: string
      teamId?: string
    }
  ) {
    if (options.teamId) {
      const member = await teamsRepository.getMembership(options.teamId, userId)
      if (!member || member.membershipStatus !== 'active') {
        throw new AppError('Team access denied', 403, 'TEAM_FORBIDDEN')
      }
    }
    const { items, total } = await workspacesRepository.listAccessibleWorkspaces(
      userId,
      options
    )
    return {
      items,
      meta: buildPaginationMeta(options, total),
    }
  }

  public async getWorkspace(workspaceId: string, userId: string) {
    const { ws, effectiveRole } = await this.requireWorkspaceAccess(workspaceId, userId)
    return { ...ws, myRole: effectiveRole }
  }

  public async updateWorkspace(
    workspaceId: string,
    actorUserId: string,
    patch: { name?: string; description?: string; setAsDefault?: boolean }
  ) {
    const { ws } = await this.requireWorkspaceAdmin(workspaceId, actorUserId)
    const updated = await workspacesRepository.updateWorkspace(
      workspaceId,
      ws.teamId,
      actorUserId,
      patch
    )
    if (!updated) {
      throw new AppError('Workspace not found', 404, 'WORKSPACE_NOT_FOUND')
    }
    return updated
  }

  public async deleteWorkspace(workspaceId: string, actorUserId: string) {
    const { ws } = await this.requireWorkspaceAdmin(workspaceId, actorUserId)
    const hasResources = await workspacesRepository.hasActiveResources(workspaceId)
    if (hasResources) {
      throw new AppError(
        'Cannot delete workspace while agents or workflows are still assigned',
        409,
        'WORKSPACE_HAS_DEPENDENCIES'
      )
    }
    await workspacesRepository.deleteWorkspace(workspaceId, ws.teamId, actorUserId)
  }

  public async listMembers(workspaceId: string, actorUserId: string) {
    await this.requireWorkspaceAccess(workspaceId, actorUserId)
    return workspacesRepository.listWorkspaceMembers(workspaceId)
  }

  public async assignMember(
    workspaceId: string,
    actorUserId: string,
    input: { userId: string; role: TeamRole }
  ) {
    const { ws, effectiveRole } = await this.requireWorkspaceAdmin(workspaceId, actorUserId)
    if (input.userId === actorUserId) {
      throw new AppError('You cannot assign yourself a workspace role', 403, 'PRIVILEGE_ESCALATION')
    }
    this.assertCanGrant(effectiveRole, input.role)

    // Validate team membership before workspace assignment
    const teamMember = await teamsRepository.getMembership(ws.teamId, input.userId)
    if (!teamMember || teamMember.membershipStatus !== 'active') {
      throw new AppError(
        'User must be an active member of the parent team before workspace assignment',
        400,
        'NOT_TEAM_MEMBER'
      )
    }

    const member = await workspacesRepository.addWorkspaceMember({
      workspaceId,
      teamId: ws.teamId,
      userId: input.userId,
      role: input.role,
      actorUserId,
    })

    await notificationService.create({
      userId: input.userId,
      category: 'workspace',
      title: 'Assigned to Workspace',
      body: `You were assigned to workspace "${ws.name}" as ${input.role}.`,
      entityType: 'workspace',
      entityId: workspaceId,
    })

    return member
  }

  public async updateMemberRole(
    workspaceId: string,
    memberId: string,
    actorUserId: string,
    role: TeamRole
  ) {
    const { ws, effectiveRole } = await this.requireWorkspaceAdmin(workspaceId, actorUserId)
    const target = await workspacesRepository.findWorkspaceMemberById(workspaceId, memberId)
    if (!target) {
      throw new AppError('Workspace member not found', 404, 'MEMBER_NOT_FOUND')
    }
    if (target.userId === actorUserId) {
      throw new AppError('You cannot change your own workspace role', 403, 'PRIVILEGE_ESCALATION')
    }
    this.assertCanGrant(effectiveRole, role, target.role)
    return workspacesRepository.updateWorkspaceMemberRole(
      workspaceId,
      memberId,
      ws.teamId,
      role,
      actorUserId
    )
  }

  public async removeMember(workspaceId: string, memberId: string, actorUserId: string) {
    const { ws, effectiveRole } = await this.requireWorkspaceAdmin(workspaceId, actorUserId)
    const target = await workspacesRepository.findWorkspaceMemberById(workspaceId, memberId)
    if (!target) {
      throw new AppError('Workspace member not found', 404, 'MEMBER_NOT_FOUND')
    }
    if (effectiveRole !== 'Owner' && ROLE_RANK[target.role] <= ROLE_RANK[effectiveRole]) {
      throw new AppError(
        'Admins can only remove members with a lower role',
        403,
        'FORBIDDEN'
      )
    }
    if (target.userId === ws.ownerId) {
      throw new AppError(
        'Cannot remove the workspace owner from workspace members',
        409,
        'WORKSPACE_OWNER_PROTECTED'
      )
    }
    await workspacesRepository.removeWorkspaceMember(
      workspaceId,
      memberId,
      ws.teamId,
      target.userId,
      actorUserId
    )
  }
}

export const workspacesService = new WorkspacesService()
