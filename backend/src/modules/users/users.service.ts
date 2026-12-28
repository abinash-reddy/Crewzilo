import { auditService } from '../../services/audit.service.js'
import { AppError } from '../../utils/apiResponse.js'
import { buildPaginationMeta } from '../../utils/pagination.js'
import { authService } from '../auth/auth.service.js'
import { usersDomainRepository, type TeamRelation } from './users.repository.js'

const ROLE_RANK: Record<string, number> = {
  Owner: 1,
  Admin: 2,
  Developer: 3,
  Collaborator: 4,
  Viewer: 5,
}

/** True when the actor's role in that team is strictly above the target's. */
function outranks(relation: TeamRelation): boolean {
  return (ROLE_RANK[relation.actorRole] ?? 99) < (ROLE_RANK[relation.targetRole] ?? 99)
}

/**
 * Authority over other users is always team-scoped: there is no platform-wide
 * admin. An actor may see/manage a user only through a team in which the actor
 * is an active Owner or Admin and the target is a member.
 */
export class UsersService {
  public async listUsers(options: {
    page: number
    limit: number
    sortBy: 'createdAt' | 'username' | 'email' | 'fullName'
    sortOrder: 'asc' | 'desc'
    search?: string
    status?: string
    actorUserId: string
  }) {
    const { actorUserId, ...rest } = options
    const { items, total } = await usersDomainRepository.listUsers({
      ...rest,
      managerUserId: actorUserId,
    })
    return {
      items,
      meta: buildPaginationMeta(options, total),
    }
  }

  public async getUserById(targetUserId: string, actorUserId: string) {
    if (targetUserId !== actorUserId) {
      const relations = await usersDomainRepository.getManagementRelations(
        actorUserId,
        targetUserId
      )
      if (relations.length === 0) {
        throw new AppError('Not authorized to view this user profile', 403, 'FORBIDDEN')
      }
    }

    const user = await usersDomainRepository.findById(targetUserId)
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND')
    }
    return user
  }

  public async updateMe(
    userId: string,
    patch: {
      email?: string
      username?: string
      fullName?: string
      title?: string
      bio?: string
      location?: string
      phone?: string
      websiteUrl?: string
      avatarUrl?: string
      socialLinks?: Record<string, string>
      skills?: string[]
      interests?: string[]
      categories?: string[]
    },
    ipAddress: string | null
  ) {
    const { emailTaken, usernameTaken } =
      await usersDomainRepository.isEmailOrUsernameTakenByOther(
        userId,
        patch.email,
        patch.username
      )
    if (emailTaken) {
      throw new AppError('Email is already in use', 409, 'EMAIL_EXISTS')
    }
    if (usernameTaken) {
      throw new AppError('Username is already taken', 409, 'USERNAME_EXISTS')
    }

    const { user: updated, emailChanged } = await usersDomainRepository.updateSelf(
      userId,
      patch
    )
    if (!updated) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND')
    }

    await auditService.logAudit({
      actorUserId: userId,
      action: 'user.profile_updated',
      resourceType: 'user',
      resourceId: userId,
      ipAddress,
      metadata: { fields: Object.keys(patch), emailChanged },
    })

    // The new address must be proven before it counts as verified again.
    const emailVerification = emailChanged
      ? { required: true, ...(await authService.resendVerification(updated.email)) }
      : null

    return { user: updated, emailVerification }
  }

  public async adminUpdateUser(
    targetUserId: string,
    actorUserId: string,
    patch: { accountStatus?: string; fullName?: string; title?: string },
    ipAddress: string | null
  ) {
    if (targetUserId === actorUserId) {
      throw new AppError(
        'Use PATCH /users/me to update your own profile',
        403,
        'SELF_ADMIN_UPDATE_FORBIDDEN'
      )
    }

    const relations = await usersDomainRepository.getManagementRelations(
      actorUserId,
      targetUserId
    )
    const managed = relations.filter(outranks)
    if (managed.length === 0) {
      throw new AppError(
        'You can only manage members ranked below you in a team you own or administer',
        403,
        'FORBIDDEN'
      )
    }

    // account_status is global, so the actor must outrank the target in every
    // team the target actively belongs to; one team cannot lock a user out of others.
    if (patch.accountStatus !== undefined) {
      const targetTeams = await usersDomainRepository.getActiveTeamIds(targetUserId)
      const managedTeams = new Set(managed.map((r) => r.teamId))
      if (targetTeams.some((id) => !managedTeams.has(id))) {
        throw new AppError(
          "This user belongs to teams you don't manage; suspend their team membership instead",
          403,
          'ACCOUNT_STATUS_OUT_OF_SCOPE'
        )
      }
    }

    const updated = await usersDomainRepository.adminUpdateUser(targetUserId, patch)
    if (!updated) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND')
    }

    await auditService.logAudit({
      actorUserId,
      action: 'user.admin_updated',
      resourceType: 'user',
      resourceId: targetUserId,
      ipAddress,
      metadata: patch,
    })

    return updated
  }

  public async getActivity(targetUserId: string, actorUserId: string) {
    if (targetUserId === actorUserId) {
      const own = await usersDomainRepository.getActivitySummary(targetUserId)
      return { ...own, scope: 'self' as const }
    }
    const relations = await usersDomainRepository.getManagementRelations(
      actorUserId,
      targetUserId
    )
    if (relations.length === 0) {
      throw new AppError('Not authorized to view user activity', 403, 'FORBIDDEN')
    }
    // Managers only see what the user did inside the teams they manage: the
    // counts and the event list are restricted to the same team set.
    const scoped = await usersDomainRepository.getActivitySummary(
      targetUserId,
      relations.map((r) => r.teamId)
    )
    return { ...scoped, scope: 'managedTeams' as const }
  }
}

export const usersService = new UsersService()
