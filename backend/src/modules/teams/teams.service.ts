import crypto from 'node:crypto'
import { auditService } from '../../services/audit.service.js'
import { mailService } from '../../services/mail.service.js'
import { notificationService } from '../../services/notification.service.js'
import { AppError } from '../../utils/apiResponse.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { generateOpaqueToken, hashOpaqueToken } from '../auth/auth.crypto.js'
import { teamsRepository, type TeamRole } from './teams.repository.js'

const ROLE_RANK: Record<TeamRole, number> = {
  Owner: 1,
  Admin: 2,
  Developer: 3,
  Collaborator: 4,
  Viewer: 5,
}

export class TeamsService {
  private async requireTeamMembership(teamId: string, userId: string) {
    const membership = await teamsRepository.getMembership(teamId, userId)
    if (!membership || membership.membershipStatus !== 'active') {
      throw new AppError('Team access denied', 403, 'TEAM_FORBIDDEN')
    }
    return membership
  }

  private async requireTeamAdmin(teamId: string, userId: string) {
    const membership = await this.requireTeamMembership(teamId, userId)
    if (membership.role !== 'Owner' && membership.role !== 'Admin') {
      throw new AppError('Owner or Admin role required for this team', 403, 'FORBIDDEN')
    }
    return membership
  }

  public async createTeam(input: { name: string; description?: string; ownerId: string }) {
    const team = await teamsRepository.createTeamWithOwner(input)
    await notificationService.create({
      userId: input.ownerId,
      category: 'team',
      title: 'Team Created',
      body: `You created the team "${team.name}" as Owner.`,
      entityType: 'team',
      entityId: team.id,
    })
    return team
  }

  public async listMyTeams(
    userId: string,
    options: { page: number; limit: number; sortBy: string; sortOrder: 'asc' | 'desc'; search?: string }
  ) {
    const { items, total } = await teamsRepository.listUserTeams(userId, options)
    return {
      items,
      meta: buildPaginationMeta(options, total),
    }
  }

  public async getTeam(teamId: string, userId: string) {
    const membership = await this.requireTeamMembership(teamId, userId)
    const team = await teamsRepository.findTeamById(teamId)
    if (!team) {
      throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND')
    }
    return { ...team, myRole: membership.role }
  }

  public async updateTeam(
    teamId: string,
    actorUserId: string,
    patch: { name?: string; description?: string }
  ) {
    await this.requireTeamAdmin(teamId, actorUserId)
    const updated = await teamsRepository.updateTeam(teamId, actorUserId, patch)
    if (!updated) {
      throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND')
    }
    return updated
  }

  public async deleteTeam(teamId: string, actorUserId: string) {
    const membership = await this.requireTeamMembership(teamId, actorUserId)
    if (membership.role !== 'Owner') {
      throw new AppError('Only a Team Owner can delete this team', 403, 'FORBIDDEN')
    }
    const hasDeps = await teamsRepository.hasAuditOrFinancialDependencies(teamId)
    if (hasDeps) {
      throw new AppError(
        'Cannot delete team with preserved audit or financial history',
        409,
        'TEAM_HAS_DEPENDENCIES'
      )
    }
    await teamsRepository.deleteTeam(teamId, actorUserId)
  }

  public async listMembers(
    teamId: string,
    actorUserId: string,
    options: {
      page: number
      limit: number
      sortBy: string
      sortOrder: 'asc' | 'desc'
      search?: string
      role?: string
      status?: string
    }
  ) {
    await this.requireTeamMembership(teamId, actorUserId)
    const { items, total } = await teamsRepository.listMembers(teamId, options)
    return {
      items,
      meta: buildPaginationMeta(options, total),
    }
  }

  /**
   * Direct membership creation is disabled: it would let an administrator
   * enrol any account (and so gain visibility of its profile) without that
   * user's consent. Membership is only created by accepting an invitation
   * (`acceptInvitation`), which enforces the token, recipient email and
   * verified-email checks. The route is kept so older clients get a clear
   * answer instead of a 404.
   *
   * Team authority is checked first so outsiders still get TEAM_FORBIDDEN, and
   * the target user is never looked up, so the response cannot be used to probe
   * whether an account exists or already belongs to the team.
   */
  public async addMember(teamId: string, actorUserId: string): Promise<never> {
    await this.requireTeamAdmin(teamId, actorUserId)
    throw new AppError(
      'Members can only join by accepting an invitation. Invite the user by email with POST /teams/:teamId/invitations.',
      403,
      'INVITATION_REQUIRED'
    )
  }

  public async updateMember(
    teamId: string,
    memberId: string,
    actorUserId: string,
    patch: { role?: TeamRole; membershipStatus?: 'active' | 'pending' | 'suspended' }
  ) {
    const actor = await this.requireTeamAdmin(teamId, actorUserId)
    const target = await teamsRepository.findMemberById(teamId, memberId)
    if (!target) {
      throw new AppError('Team member not found', 404, 'MEMBER_NOT_FOUND')
    }

    // Prevent self-escalation to Owner
    if (target.userId === actorUserId && patch.role === 'Owner' && actor.role !== 'Owner') {
      throw new AppError('Cannot escalate your own role to Owner', 403, 'PRIVILEGE_ESCALATION')
    }

    // Admins manage only members ranked below them (not peers, not themselves),
    // and can never grant a role above their own.
    if (actor.role !== 'Owner') {
      if (ROLE_RANK[target.role] <= ROLE_RANK[actor.role]) {
        throw new AppError(
          'Admins can only manage members with a lower role',
          403,
          'PRIVILEGE_ESCALATION'
        )
      }
      if (patch.role && ROLE_RANK[patch.role] < ROLE_RANK[actor.role]) {
        throw new AppError('Cannot grant a role above your own', 403, 'PRIVILEGE_ESCALATION')
      }
    }

    // Only Owner can promote someone to Owner or modify another Owner
    if ((patch.role === 'Owner' || target.role === 'Owner') && actor.role !== 'Owner') {
      throw new AppError('Only an Owner can modify Owner roles', 403, 'FORBIDDEN')
    }

    // Protect final Owner from downgrade or suspension
    if (
      target.role === 'Owner' &&
      ((patch.role && patch.role !== 'Owner') ||
        (patch.membershipStatus && patch.membershipStatus !== 'active'))
    ) {
      const ownerCount = await teamsRepository.countOwners(teamId)
      if (ownerCount <= 1) {
        throw new AppError(
          'Cannot downgrade or suspend the final Team Owner',
          409,
          'FINAL_OWNER_PROTECTED'
        )
      }
    }

    const updated = await teamsRepository.updateMember(teamId, memberId, actorUserId, patch)
    if (patch.role) {
      await notificationService.create({
        userId: target.userId,
        category: 'team',
        title: 'Team Role Updated',
        body: `Your team role was updated to ${patch.role}.`,
        entityType: 'team',
        entityId: teamId,
      })
    }
    return updated
  }

  public async removeMember(teamId: string, memberId: string, actorUserId: string) {
    const actor = await this.requireTeamAdmin(teamId, actorUserId)
    const target = await teamsRepository.findMemberById(teamId, memberId)
    if (!target) {
      throw new AppError('Team member not found', 404, 'MEMBER_NOT_FOUND')
    }

    if (actor.role !== 'Owner' && ROLE_RANK[target.role] <= ROLE_RANK[actor.role]) {
      throw new AppError(
        target.role === 'Owner'
          ? 'Only an Owner can remove an Owner'
          : 'Admins can only remove members with a lower role',
        403,
        'FORBIDDEN'
      )
    }

    if (target.role === 'Owner') {
      const ownerCount = await teamsRepository.countOwners(teamId)
      if (ownerCount <= 1) {
        throw new AppError(
          'Cannot remove the final Team Owner',
          409,
          'FINAL_OWNER_PROTECTED'
        )
      }
    }

    await teamsRepository.removeMember(teamId, memberId, target.userId, actorUserId)
    await notificationService.create({
      userId: target.userId,
      category: 'team',
      title: 'Removed from Team',
      body: 'Your membership in a team was removed.',
      entityType: 'team',
      entityId: teamId,
    })
  }

  public async createInvitation(
    teamId: string,
    actorUserId: string,
    input: {
      email: string
      role: Exclude<TeamRole, 'Owner'>
      workspaceId?: string
      message?: string
    }
  ) {
    await this.requireTeamAdmin(teamId, actorUserId)
    const team = await teamsRepository.findTeamById(teamId)
    if (!team) {
      throw new AppError('Team not found', 404, 'TEAM_NOT_FOUND')
    }

    // The target workspace must belong to this team (no cross-team injection).
    if (input.workspaceId) {
      const wsTeamId = await teamsRepository.getWorkspaceTeamId(input.workspaceId)
      if (wsTeamId !== teamId) {
        throw new AppError(
          'Workspace does not belong to this team',
          400,
          'WORKSPACE_NOT_IN_TEAM'
        )
      }
    }

    const email = input.email.trim().toLowerCase()
    if (await teamsRepository.isEmailTeamMember(teamId, email)) {
      throw new AppError('This person is already a member of the team', 409, 'ALREADY_MEMBER')
    }
    const duplicate = await teamsRepository.hasActiveInvitation(teamId, email)
    if (duplicate) {
      throw new AppError(
        'An active pending invitation already exists for this email',
        409,
        'DUPLICATE_INVITATION'
      )
    }

    const rawToken = generateOpaqueToken(32)
    const tokenHash = hashOpaqueToken(rawToken)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

    const invitation = await teamsRepository.createInvitation({
      teamId,
      invitedByUserId: actorUserId,
      email,
      role: input.role,
      workspaceId: input.workspaceId,
      tokenHash,
      message: input.message,
      expiresAt,
    })

    await auditService.logAudit({
      actorUserId,
      teamId,
      action: 'team.member_invited',
      resourceType: 'team_invitation',
      resourceId: invitation.id,
      metadata: { role: input.role },
    })

    const devMailPreview = await mailService.sendTeamInvitationEmail(
      email,
      team.name,
      invitation.id,
      rawToken
    )

    return { invitation, devMailPreview }
  }

  public async listInvitations(teamId: string, actorUserId: string) {
    await this.requireTeamAdmin(teamId, actorUserId)
    return teamsRepository.listTeamInvitations(teamId)
  }

  private async verifyInvitationForRecipient(
    invitationId: string,
    rawToken: string,
    userEmail: string,
    emailVerified: boolean
  ) {
    const invitation = await teamsRepository.findInvitationById(invitationId)
    if (!invitation) {
      throw new AppError('Invitation not found', 404, 'INVITATION_NOT_FOUND')
    }
    if (invitation.status !== 'pending') {
      throw new AppError(
        `Invitation has already been ${invitation.status}`,
        409,
        'INVITATION_NOT_PENDING'
      )
    }
    if (new Date(invitation.expires_at) <= new Date()) {
      throw new AppError('Invitation has expired', 410, 'INVITATION_EXPIRED')
    }
    if (invitation.email.toLowerCase() !== userEmail.trim().toLowerCase()) {
      throw new AppError(
        'Invitation email does not match the authenticated user',
        403,
        'INVITATION_EMAIL_MISMATCH'
      )
    }

    const presentedHash = hashOpaqueToken(rawToken)
    const a = Buffer.from(presentedHash, 'utf8')
    const b = Buffer.from(invitation.token_hash, 'utf8')
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AppError('Invalid invitation token', 400, 'INVALID_INVITATION_TOKEN')
    }

    // Email match only proves identity if the address itself is verified.
    if (!emailVerified) {
      throw new AppError(
        'Verify your email address before responding to invitations',
        403,
        'EMAIL_NOT_VERIFIED'
      )
    }

    return invitation
  }

  public async acceptInvitation(
    invitationId: string,
    rawToken: string,
    userId: string,
    userEmail: string,
    emailVerified: boolean
  ) {
    const invitation = await this.verifyInvitationForRecipient(
      invitationId,
      rawToken,
      userEmail,
      emailVerified
    )

    await teamsRepository.acceptInvitationTransactional({
      invitationId: invitation.id,
      teamId: invitation.team_id,
      userId,
      role: invitation.role,
      workspaceId: invitation.workspace_id,
    })

    if (invitation.invited_by_user_id) {
      await notificationService.create({
        userId: invitation.invited_by_user_id,
        category: 'team',
        title: 'Invitation Accepted',
        body: `${userEmail} accepted the invitation to ${invitation.team_name}.`,
        entityType: 'team',
        entityId: invitation.team_id,
      })
    }

    return { teamId: invitation.team_id, role: invitation.role }
  }

  public async rejectInvitation(
    invitationId: string,
    rawToken: string,
    userId: string,
    userEmail: string,
    emailVerified: boolean
  ) {
    const invitation = await this.verifyInvitationForRecipient(
      invitationId,
      rawToken,
      userEmail,
      emailVerified
    )
    const changed = await teamsRepository.updatePendingInvitationStatus(
      invitation.id,
      'rejected',
      userId,
      invitation.team_id
    )
    if (!changed) {
      throw new AppError('Invitation is no longer pending', 409, 'INVITATION_NOT_PENDING')
    }
    return { rejected: true }
  }

  public async resendInvitation(invitationId: string, actorUserId: string) {
    const invitation = await teamsRepository.findInvitationById(invitationId)
    if (!invitation) {
      throw new AppError('Invitation not found', 404, 'INVITATION_NOT_FOUND')
    }
    await this.requireTeamAdmin(invitation.team_id, actorUserId)

    // Only open (pending/expired) invitations can be re-sent; accepted,
    // rejected or cancelled ones stay closed. Old tokens stop working.
    const rawToken = generateOpaqueToken(32)
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    const refreshed = await teamsRepository.refreshInvitationToken(
      invitation.id,
      hashOpaqueToken(rawToken),
      expiresAt
    )
    if (!refreshed) {
      throw new AppError(
        `Cannot resend an invitation that was ${invitation.status}`,
        409,
        'INVITATION_NOT_PENDING'
      )
    }

    const devMailPreview = await mailService.sendTeamInvitationEmail(
      invitation.email,
      invitation.team_name,
      invitation.id,
      rawToken
    )
    return { invitationId: invitation.id, devMailPreview }
  }

  public async cancelInvitation(invitationId: string, actorUserId: string) {
    const invitation = await teamsRepository.findInvitationById(invitationId)
    if (!invitation) {
      throw new AppError('Invitation not found', 404, 'INVITATION_NOT_FOUND')
    }
    await this.requireTeamAdmin(invitation.team_id, actorUserId)
    const changed = await teamsRepository.updatePendingInvitationStatus(
      invitation.id,
      'cancelled',
      actorUserId,
      invitation.team_id
    )
    if (!changed) {
      throw new AppError(
        `Cannot cancel an invitation that was ${invitation.status}`,
        409,
        'INVITATION_NOT_PENDING'
      )
    }
  }
}

export const teamsService = new TeamsService()
