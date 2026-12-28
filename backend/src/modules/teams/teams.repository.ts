import crypto from 'node:crypto'
import { AppError } from '../../utils/apiResponse.js'
import { BaseRepository } from '../../repositories/base.repository.js'

export type TeamRole = 'Owner' | 'Admin' | 'Developer' | 'Collaborator' | 'Viewer'

export interface TeamRecord {
  id: string
  name: string
  slug: string
  description: string | null
  ownerId: string
  memberCount: number
  workspaceCount: number
  myRole?: TeamRole
  createdAt: string
  updatedAt: string
}

export interface TeamMemberRecord {
  id: string
  teamId: string
  userId: string
  fullName: string
  email: string
  username: string
  role: TeamRole
  membershipStatus: 'active' | 'pending' | 'suspended'
  joinedAt: string
  lastActiveAt: string | null
}

export interface TeamInvitationRecord {
  id: string
  teamId: string
  teamName?: string
  invitedByUserId: string | null
  email: string
  role: Exclude<TeamRole, 'Owner'>
  workspaceId: string | null
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
  message: string | null
  expiresAt: string
  acceptedAt: string | null
  createdAt: string
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return `${base || 'team'}-${crypto.randomBytes(3).toString('hex')}`
}

export class TeamsRepository extends BaseRepository {
  constructor() {
    super({
      module: 'teams',
      tablePlaceholder: 'teams',
      endpoints: ['/api/v1/teams', '/api/v1/invitations'],
    })
  }

  public async getMembership(
    teamId: string,
    userId: string
  ): Promise<{ id: string; role: TeamRole; membershipStatus: string } | null> {
    const res = await this.query<{
      id: string
      role: TeamRole
      membership_status: string
    }>(
      `SELECT id, role, membership_status
       FROM team_members
       WHERE team_id = $1 AND user_id = $2
       LIMIT 1`,
      [teamId, userId]
    )
    if (!res.rows[0]) return null
    return {
      id: res.rows[0].id,
      role: res.rows[0].role,
      membershipStatus: res.rows[0].membership_status,
    }
  }

  public async createTeamWithOwner(input: {
    name: string
    description?: string
    ownerId: string
  }): Promise<TeamRecord> {
    return this.transaction(async (client) => {
      const slug = slugify(input.name)
      const teamRes = await this.query<{
        id: string
        name: string
        slug: string
        description: string | null
        owner_id: string
        created_at: string
        updated_at: string
      }>(
        `INSERT INTO teams (name, slug, description, owner_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, slug, description, owner_id, created_at, updated_at`,
        [input.name, slug, input.description ?? null, input.ownerId],
        client
      )
      const team = teamRes.rows[0]

      await this.query(
        `INSERT INTO team_members (team_id, user_id, role, membership_status)
         VALUES ($1, $2, 'Owner', 'active')`,
        [team.id, input.ownerId],
        client
      )

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id)
         VALUES ($1, $2, 'team.created', 'team', $3)`,
        [input.ownerId, team.id, team.id],
        client
      )

      return {
        id: team.id,
        name: team.name,
        slug: team.slug,
        description: team.description,
        ownerId: team.owner_id,
        memberCount: 1,
        workspaceCount: 0,
        myRole: 'Owner',
        createdAt: team.created_at,
        updatedAt: team.updated_at,
      }
    })
  }

  public async listUserTeams(
    userId: string,
    options: { page: number; limit: number; search?: string }
  ): Promise<{ items: TeamRecord[]; total: number }> {
    const params: unknown[] = [userId]
    let searchSql = ''
    if (options.search) {
      params.push(`%${options.search.toLowerCase()}%`)
      searchSql = `AND (LOWER(t.name) LIKE $${params.length} OR LOWER(COALESCE(t.description, '')) LIKE $${params.length})`
    }

    const countRes = await this.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM teams t
       JOIN team_members tm ON tm.team_id = t.id
       WHERE tm.user_id = $1 AND tm.membership_status = 'active' ${searchSql}`,
      params
    )
    const total = Number(countRes.rows[0]?.total ?? 0)

    const offset = (options.page - 1) * options.limit
    const listRes = await this.query<{
      id: string
      name: string
      slug: string
      description: string | null
      owner_id: string
      created_at: string
      updated_at: string
      my_role: TeamRole
      member_count: string
      workspace_count: string
    }>(
      `SELECT t.id, t.name, t.slug, t.description, t.owner_id, t.created_at, t.updated_at,
              tm.role AS my_role,
              (SELECT COUNT(*)::text FROM team_members m WHERE m.team_id = t.id) AS member_count,
              (SELECT COUNT(*)::text FROM workspaces w WHERE w.team_id = t.id) AS workspace_count
       FROM teams t
       JOIN team_members tm ON tm.team_id = t.id
       WHERE tm.user_id = $1 AND tm.membership_status = 'active' ${searchSql}
       ORDER BY t.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, options.limit, offset]
    )

    return {
      items: listRes.rows.map((r) => ({
        id: r.id,
        name: r.name,
        slug: r.slug,
        description: r.description,
        ownerId: r.owner_id,
        memberCount: Number(r.member_count),
        workspaceCount: Number(r.workspace_count),
        myRole: r.my_role,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
      total,
    }
  }

  public async findTeamById(teamId: string): Promise<TeamRecord | null> {
    const res = await this.query<{
      id: string
      name: string
      slug: string
      description: string | null
      owner_id: string
      created_at: string
      updated_at: string
      member_count: string
      workspace_count: string
    }>(
      `SELECT t.id, t.name, t.slug, t.description, t.owner_id, t.created_at, t.updated_at,
              (SELECT COUNT(*)::text FROM team_members m WHERE m.team_id = t.id) AS member_count,
              (SELECT COUNT(*)::text FROM workspaces w WHERE w.team_id = t.id) AS workspace_count
       FROM teams t
       WHERE t.id = $1
       LIMIT 1`,
      [teamId]
    )
    const r = res.rows[0]
    if (!r) return null
    return {
      id: r.id,
      name: r.name,
      slug: r.slug,
      description: r.description,
      ownerId: r.owner_id,
      memberCount: Number(r.member_count),
      workspaceCount: Number(r.workspace_count),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }
  }

  public async updateTeam(
    teamId: string,
    actorUserId: string,
    patch: { name?: string; description?: string }
  ): Promise<TeamRecord | null> {
    await this.transaction(async (client) => {
      await this.query(
        `UPDATE teams
         SET name = COALESCE($2, name),
             description = COALESCE($3, description),
             updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1`,
        [teamId, patch.name ?? null, patch.description ?? null],
        client
      )

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'team.updated', 'team', $3, $4::jsonb)`,
        [actorUserId, teamId, teamId, JSON.stringify(patch)],
        client
      )
    })
    return this.findTeamById(teamId)
  }

  public async hasAuditOrFinancialDependencies(teamId: string): Promise<boolean> {
    const res = await this.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM audit_logs
       WHERE team_id = $1 AND action <> 'team.created' AND action <> 'team.updated'`,
      [teamId]
    )
    return Number(res.rows[0]?.count ?? 0) > 0
  }

  public async deleteTeam(teamId: string, actorUserId: string): Promise<void> {
    await this.transaction(async (client) => {
      // Remove team-scoped audit logs that reference team_id (ON DELETE RESTRICT) only if safe,
      // or set team_id = NULL on team creation/update logs while preserving actor audit trail.
      await this.query(
        `UPDATE audit_logs SET team_id = NULL WHERE team_id = $1`,
        [teamId],
        client
      )
      await this.query(`DELETE FROM teams WHERE id = $1`, [teamId], client)
      await this.query(
        `INSERT INTO audit_logs (actor_user_id, action, resource_type, resource_id)
         VALUES ($1, 'team.deleted', 'team', $2)`,
        [actorUserId, teamId],
        client
      )
    })
  }

  public async listMembers(
    teamId: string,
    options: { page: number; limit: number; search?: string; role?: string; status?: string }
  ): Promise<{ items: TeamMemberRecord[]; total: number }> {
    const params: unknown[] = [teamId]
    const filters: string[] = ['tm.team_id = $1']

    if (options.role) {
      params.push(options.role)
      filters.push(`tm.role = $${params.length}`)
    }
    if (options.status) {
      params.push(options.status)
      filters.push(`tm.membership_status = $${params.length}`)
    }
    if (options.search) {
      params.push(`%${options.search.toLowerCase()}%`)
      filters.push(
        `(LOWER(u.email) LIKE $${params.length} OR LOWER(u.username) LIKE $${params.length} OR LOWER(COALESCE(p.full_name, '')) LIKE $${params.length})`
      )
    }

    const whereSql = `WHERE ${filters.join(' AND ')}`
    const countRes = await this.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ${whereSql}`,
      params
    )
    const total = Number(countRes.rows[0]?.total ?? 0)
    const offset = (options.page - 1) * options.limit

    const rowsRes = await this.query<{
      id: string
      team_id: string
      user_id: string
      full_name: string | null
      email: string
      username: string
      role: TeamRole
      membership_status: 'active' | 'pending' | 'suspended'
      joined_at: string
      last_active_at: string | null
    }>(
      `SELECT tm.id, tm.team_id, tm.user_id, p.full_name, u.email, u.username,
              tm.role, tm.membership_status, tm.joined_at, tm.last_active_at
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ${whereSql}
       ORDER BY tm.joined_at ASC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, options.limit, offset]
    )

    return {
      items: rowsRes.rows.map((r) => ({
        id: r.id,
        teamId: r.team_id,
        userId: r.user_id,
        fullName: r.full_name ?? r.username,
        email: r.email,
        username: r.username,
        role: r.role,
        membershipStatus: r.membership_status,
        joinedAt: r.joined_at,
        lastActiveAt: r.last_active_at,
      })),
      total,
    }
  }

  public async findMemberById(
    teamId: string,
    memberId: string
  ): Promise<TeamMemberRecord | null> {
    const res = await this.query<{
      id: string
      team_id: string
      user_id: string
      full_name: string | null
      email: string
      username: string
      role: TeamRole
      membership_status: 'active' | 'pending' | 'suspended'
      joined_at: string
      last_active_at: string | null
    }>(
      `SELECT tm.id, tm.team_id, tm.user_id, p.full_name, u.email, u.username,
              tm.role, tm.membership_status, tm.joined_at, tm.last_active_at
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE tm.team_id = $1 AND tm.id = $2
       LIMIT 1`,
      [teamId, memberId]
    )
    const r = res.rows[0]
    if (!r) return null
    return {
      id: r.id,
      teamId: r.team_id,
      userId: r.user_id,
      fullName: r.full_name ?? r.username,
      email: r.email,
      username: r.username,
      role: r.role,
      membershipStatus: r.membership_status,
      joinedAt: r.joined_at,
      lastActiveAt: r.last_active_at,
    }
  }

  public async countOwners(teamId: string): Promise<number> {
    const res = await this.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM team_members
       WHERE team_id = $1 AND role = 'Owner' AND membership_status = 'active'`,
      [teamId]
    )
    return Number(res.rows[0]?.total ?? 0)
  }

  public async updateMember(
    teamId: string,
    memberId: string,
    actorUserId: string,
    patch: { role?: TeamRole; membershipStatus?: string }
  ): Promise<TeamMemberRecord | null> {
    await this.transaction(async (client) => {
      await this.query(
        `UPDATE team_members
         SET role = COALESCE($3, role),
             membership_status = COALESCE($4, membership_status)
         WHERE team_id = $1 AND id = $2`,
        [teamId, memberId, patch.role ?? null, patch.membershipStatus ?? null],
        client
      )

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'team.member_updated', 'team_member', $3, $4::jsonb)`,
        [actorUserId, teamId, memberId, JSON.stringify(patch)],
        client
      )
    })

    return this.findMemberById(teamId, memberId)
  }

  public async removeMember(
    teamId: string,
    memberId: string,
    targetUserId: string,
    actorUserId: string
  ): Promise<void> {
    await this.transaction(async (client) => {
      await this.query(
        `DELETE FROM workspace_members
         WHERE user_id = $1 AND workspace_id IN (SELECT id FROM workspaces WHERE team_id = $2)`,
        [targetUserId, teamId],
        client
      )
      await this.query(
        `DELETE FROM team_members WHERE team_id = $1 AND id = $2`,
        [teamId, memberId],
        client
      )
      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'team.member_removed', 'team_member', $3, $4::jsonb)`,
        [actorUserId, teamId, memberId, JSON.stringify({ targetUserId })],
        client
      )
    })
  }

  public async getWorkspaceTeamId(workspaceId: string): Promise<string | null> {
    const res = await this.query<{ team_id: string }>(
      `SELECT team_id FROM workspaces WHERE id = $1`,
      [workspaceId]
    )
    return res.rows[0]?.team_id ?? null
  }

  public async isEmailTeamMember(teamId: string, email: string): Promise<boolean> {
    const res = await this.query<{ id: string }>(
      `SELECT tm.id FROM team_members tm
       JOIN users u ON u.id = tm.user_id
       WHERE tm.team_id = $1 AND LOWER(u.email) = $2
       LIMIT 1`,
      [teamId, email.toLowerCase()]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async hasActiveInvitation(teamId: string, email: string): Promise<boolean> {
    const res = await this.query<{ id: string }>(
      `SELECT id FROM team_invitations
       WHERE team_id = $1 AND LOWER(email) = $2 AND status = 'pending'
         AND expires_at > (NOW() AT TIME ZONE 'UTC')
       LIMIT 1`,
      [teamId, email.toLowerCase()]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async createInvitation(input: {
    teamId: string
    invitedByUserId: string
    email: string
    role: Exclude<TeamRole, 'Owner'>
    workspaceId?: string
    tokenHash: string
    message?: string
    expiresAt: Date
  }): Promise<TeamInvitationRecord> {
    const res = await this.query<{
      id: string
      team_id: string
      invited_by_user_id: string | null
      email: string
      role: Exclude<TeamRole, 'Owner'>
      workspace_id: string | null
      status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
      message: string | null
      expires_at: string
      accepted_at: string | null
      created_at: string
    }>(
      `INSERT INTO team_invitations (
         team_id, invited_by_user_id, email, role, workspace_id, token_hash, status, message, expires_at
       ) VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8)
       RETURNING id, team_id, invited_by_user_id, email, role, workspace_id, status, message, expires_at, accepted_at, created_at`,
      [
        input.teamId,
        input.invitedByUserId,
        input.email.toLowerCase(),
        input.role,
        input.workspaceId ?? null,
        input.tokenHash,
        input.message ?? null,
        input.expiresAt.toISOString(),
      ]
    )
    const r = res.rows[0]
    return {
      id: r.id,
      teamId: r.team_id,
      invitedByUserId: r.invited_by_user_id,
      email: r.email,
      role: r.role,
      workspaceId: r.workspace_id,
      status: r.status,
      message: r.message,
      expiresAt: r.expires_at,
      acceptedAt: r.accepted_at,
      createdAt: r.created_at,
    }
  }

  public async listTeamInvitations(teamId: string): Promise<TeamInvitationRecord[]> {
    const res = await this.query<{
      id: string
      team_id: string
      invited_by_user_id: string | null
      email: string
      role: Exclude<TeamRole, 'Owner'>
      workspace_id: string | null
      status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
      message: string | null
      expires_at: string
      accepted_at: string | null
      created_at: string
    }>(
      `SELECT id, team_id, invited_by_user_id, email, role, workspace_id,
              CASE WHEN status = 'pending' AND expires_at <= (NOW() AT TIME ZONE 'UTC')
                   THEN 'expired' ELSE status END AS status,
              message, expires_at, accepted_at, created_at
       FROM team_invitations
       WHERE team_id = $1
       ORDER BY created_at DESC`,
      [teamId]
    )
    return res.rows.map((r) => ({
      id: r.id,
      teamId: r.team_id,
      invitedByUserId: r.invited_by_user_id,
      email: r.email,
      role: r.role,
      workspaceId: r.workspace_id,
      status: r.status,
      message: r.message,
      expiresAt: r.expires_at,
      acceptedAt: r.accepted_at,
      createdAt: r.created_at,
    }))
  }

  public async findInvitationById(invitationId: string) {
    const res = await this.query<{
      id: string
      team_id: string
      team_name: string
      invited_by_user_id: string | null
      email: string
      role: Exclude<TeamRole, 'Owner'>
      workspace_id: string | null
      token_hash: string
      status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
      message: string | null
      expires_at: string
      accepted_at: string | null
      created_at: string
    }>(
      `SELECT i.id, i.team_id, t.name AS team_name, i.invited_by_user_id, i.email, i.role,
              i.workspace_id, i.token_hash, i.status, i.message, i.expires_at, i.accepted_at, i.created_at
       FROM team_invitations i
       JOIN teams t ON t.id = i.team_id
       WHERE i.id = $1
       LIMIT 1`,
      [invitationId]
    )
    return res.rows[0] ?? null
  }

  public async acceptInvitationTransactional(input: {
    invitationId: string
    teamId: string
    userId: string
    role: Exclude<TeamRole, 'Owner'>
    workspaceId: string | null
  }): Promise<void> {
    await this.transaction(async (client) => {
      const upd = await this.query<{ id: string }>(
        `UPDATE team_invitations
         SET status = 'accepted',
             accepted_at = (NOW() AT TIME ZONE 'UTC'),
             updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 AND status = 'pending'
         RETURNING id`,
        [input.invitationId],
        client
      )
      if ((upd.rowCount ?? 0) === 0) {
        throw new AppError('Invitation is no longer pending', 409, 'INVITATION_NOT_PENDING')
      }

      // Never let an invitation change an existing membership: that could
      // demote the final Owner or silently re-activate a suspended member.
      const inserted = await this.query(
        `INSERT INTO team_members (team_id, user_id, role, membership_status)
         VALUES ($1, $2, $3, 'active')
         ON CONFLICT (team_id, user_id) DO NOTHING`,
        [input.teamId, input.userId, input.role],
        client
      )
      if ((inserted.rowCount ?? 0) === 0) {
        throw new AppError('You are already a member of this team', 409, 'ALREADY_MEMBER')
      }

      if (input.workspaceId) {
        await this.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role, membership_status)
           SELECT $1, $2, $3, 'active'
           WHERE EXISTS (SELECT 1 FROM workspaces WHERE id = $1 AND team_id = $4)
           ON CONFLICT (workspace_id, user_id) DO NOTHING`,
          [input.workspaceId, input.userId, input.role, input.teamId],
          client
        )
      }

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id)
         VALUES ($1, $2, 'team.invitation_accepted', 'team_invitation', $3)`,
        [input.userId, input.teamId, input.invitationId],
        client
      )
    })
  }

  /** Moves a still-pending invitation to a final state. Returns false if it was not pending. */
  public async updatePendingInvitationStatus(
    invitationId: string,
    status: 'rejected' | 'cancelled',
    actorUserId: string,
    teamId: string
  ): Promise<boolean> {
    return this.transaction(async (client) => {
      const upd = await this.query(
        `UPDATE team_invitations
         SET status = $2, updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 AND status = 'pending'`,
        [invitationId, status],
        client
      )
      if ((upd.rowCount ?? 0) === 0) return false
      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'team.invitation_updated', 'team_invitation', $3, $4::jsonb)`,
        [actorUserId, teamId, invitationId, JSON.stringify({ status })],
        client
      )
      return true
    })
  }

  public async refreshInvitationToken(
    invitationId: string,
    newTokenHash: string,
    newExpiresAt: Date
  ): Promise<boolean> {
    const res = await this.query(
      `UPDATE team_invitations
       SET token_hash = $2,
           expires_at = $3,
           status = 'pending',
           updated_at = (NOW() AT TIME ZONE 'UTC')
       WHERE id = $1 AND status IN ('pending', 'expired')`,
      [invitationId, newTokenHash, newExpiresAt.toISOString()]
    )
    return (res.rowCount ?? 0) > 0
  }
}

export const teamsRepository = new TeamsRepository()
