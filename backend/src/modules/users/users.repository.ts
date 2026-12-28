import { BaseRepository } from '../../repositories/base.repository.js'

export interface UserProfileRecord {
  id: string
  email: string
  username: string
  accountStatus: string
  emailVerified: boolean
  fullName: string
  avatarUrl: string | null
  bio: string | null
  title: string | null
  location: string | null
  phone: string | null
  websiteUrl: string | null
  socialLinks: Record<string, string>
  skills: string[]
  interests: string[]
  categories: string[]
  createdAt: string
  updatedAt: string
}

interface RawUserProfileRow {
  id: string
  email: string
  username: string
  account_status: string
  email_verified: boolean
  full_name: string | null
  avatar_url: string | null
  bio: string | null
  title: string | null
  location: string | null
  phone: string | null
  website_url: string | null
  social_links: Record<string, string> | null
  skills: string[] | null
  interests: string[] | null
  categories: string[] | null
  created_at: string
  updated_at: string
}

function mapRow(r: RawUserProfileRow): UserProfileRecord {
  return {
    id: r.id,
    email: r.email,
    username: r.username,
    accountStatus: r.account_status,
    emailVerified: r.email_verified,
    fullName: r.full_name ?? r.username,
    avatarUrl: r.avatar_url,
    bio: r.bio,
    title: r.title,
    location: r.location,
    phone: r.phone,
    websiteUrl: r.website_url,
    socialLinks: r.social_links ?? {},
    skills: r.skills ?? [],
    interests: r.interests ?? [],
    categories: r.categories ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

/** Users who belong to a team the manager actively owns or administers. */
const MANAGED_USERS_SQL = (managerParam: string) => `
  u.id IN (
    SELECT tm.user_id
    FROM team_members tm
    JOIN team_members mgr ON mgr.team_id = tm.team_id
    WHERE mgr.user_id = ${managerParam}
      AND mgr.membership_status = 'active'
      AND mgr.role IN ('Owner', 'Admin')
  )`

export interface TeamRelation {
  teamId: string
  actorRole: string
  targetRole: string
  targetStatus: string
}

export class UsersDomainRepository extends BaseRepository {
  constructor() {
    super({
      module: 'users',
      tablePlaceholder: 'users',
      endpoints: ['/api/v1/users'],
    })
  }

  public async listUsers(options: {
    page: number
    limit: number
    sortBy: 'createdAt' | 'username' | 'email' | 'fullName'
    sortOrder: 'asc' | 'desc'
    search?: string
    status?: string
    /** Only users sharing a team this user owns/administers are returned. */
    managerUserId: string
  }): Promise<{ items: UserProfileRecord[]; total: number }> {
    const params: unknown[] = [options.managerUserId]
    const conditions: string[] = [MANAGED_USERS_SQL('$1')]

    if (options.status) {
      params.push(options.status)
      conditions.push(`u.account_status = $${params.length}`)
    }

    if (options.search) {
      params.push(`%${options.search.toLowerCase()}%`)
      conditions.push(
        `(LOWER(u.email) LIKE $${params.length} OR LOWER(u.username) LIKE $${params.length} OR LOWER(COALESCE(p.full_name, '')) LIKE $${params.length})`
      )
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const sortColumnMap: Record<string, string> = {
      createdAt: 'u.created_at',
      username: 'u.username',
      email: 'u.email',
      fullName: 'p.full_name',
    }
    const sortCol = sortColumnMap[options.sortBy] ?? 'u.created_at'
    const sortDir = options.sortOrder === 'asc' ? 'ASC' : 'DESC'

    const countRes = await this.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ${whereSql}`,
      params
    )
    const total = Number(countRes.rows[0]?.total ?? 0)

    const offset = (options.page - 1) * options.limit
    const listParams = [...params, options.limit, offset]

    const rowsRes = await this.query<RawUserProfileRow>(
      `SELECT u.id, u.email, u.username, u.account_status, u.email_verified, u.created_at, u.updated_at,
              p.full_name, p.avatar_url, p.bio, p.title, p.location, p.phone, p.website_url,
              p.social_links, p.skills, p.interests, p.categories
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       ${whereSql}
       ORDER BY ${sortCol} ${sortDir}
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    )

    return {
      items: rowsRes.rows.map(mapRow),
      total,
    }
  }

  public async findById(userId: string): Promise<UserProfileRecord | null> {
    const res = await this.query<RawUserProfileRow>(
      `SELECT u.id, u.email, u.username, u.account_status, u.email_verified, u.created_at, u.updated_at,
              p.full_name, p.avatar_url, p.bio, p.title, p.location, p.phone, p.website_url,
              p.social_links, p.skills, p.interests, p.categories
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = $1
       LIMIT 1`,
      [userId]
    )
    return res.rows[0] ? mapRow(res.rows[0]) : null
  }

  /**
   * Teams in which the actor is an active Owner/Admin and the target is a member,
   * with both roles. Empty when the actor has no authority over the target.
   */
  public async getManagementRelations(
    actorUserId: string,
    targetUserId: string
  ): Promise<TeamRelation[]> {
    const res = await this.query<{
      team_id: string
      actor_role: string
      target_role: string
      target_status: string
    }>(
      `SELECT t.team_id, mgr.role AS actor_role, t.role AS target_role,
              t.membership_status AS target_status
       FROM team_members t
       JOIN team_members mgr ON mgr.team_id = t.team_id
       WHERE t.user_id = $2
         AND mgr.user_id = $1
         AND mgr.membership_status = 'active'
         AND mgr.role IN ('Owner', 'Admin')`,
      [actorUserId, targetUserId]
    )
    return res.rows.map((r) => ({
      teamId: r.team_id,
      actorRole: r.actor_role,
      targetRole: r.target_role,
      targetStatus: r.target_status,
    }))
  }

  /** IDs of teams where the user is an active member. */
  public async getActiveTeamIds(userId: string): Promise<string[]> {
    const res = await this.query<{ team_id: string }>(
      `SELECT team_id FROM team_members WHERE user_id = $1 AND membership_status = 'active'`,
      [userId]
    )
    return res.rows.map((r) => r.team_id)
  }

  public async isEmailOrUsernameTakenByOther(
    userId: string,
    email?: string,
    username?: string
  ): Promise<{ emailTaken: boolean; usernameTaken: boolean }> {
    if (!email && !username) {
      return { emailTaken: false, usernameTaken: false }
    }
    const res = await this.query<{ email: string; username: string }>(
      `SELECT LOWER(email) AS email, LOWER(username) AS username
       FROM users
       WHERE id <> $1 AND (
         ($2::text IS NOT NULL AND LOWER(email) = LOWER($2)) OR
         ($3::text IS NOT NULL AND LOWER(username) = LOWER($3))
       )`,
      [userId, email ?? null, username ?? null]
    )
    return {
      emailTaken: Boolean(
        email && res.rows.some((r) => r.email === email.toLowerCase())
      ),
      usernameTaken: Boolean(
        username && res.rows.some((r) => r.username === username.toLowerCase())
      ),
    }
  }

  public async updateSelf(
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
    }
  ): Promise<{ user: UserProfileRecord | null; emailChanged: boolean }> {
    let emailChanged = false
    await this.transaction(async (client) => {
      if (patch.email !== undefined || patch.username !== undefined) {
        // A changed address is unproven until the user verifies it again.
        const res = await this.query<{ email_changed: boolean }>(
          `UPDATE users u
           SET email = COALESCE($2, u.email),
               username = COALESCE($3, u.username),
               email_verified = CASE
                 WHEN $2::text IS NOT NULL AND LOWER($2::text) <> LOWER(old.email) THEN FALSE
                 ELSE u.email_verified
               END,
               updated_at = (NOW() AT TIME ZONE 'UTC')
           FROM (SELECT id, email FROM users WHERE id = $1 FOR UPDATE) old
           WHERE u.id = old.id
           RETURNING ($2::text IS NOT NULL AND LOWER($2::text) <> LOWER(old.email)) AS email_changed`,
          [
            userId,
            patch.email?.trim().toLowerCase() ?? null,
            patch.username?.trim().toLowerCase() ?? null,
          ],
          client
        )
        emailChanged = res.rows[0]?.email_changed === true
      }

      await this.query(
        `INSERT INTO user_profiles (
           user_id, full_name, avatar_url, bio, title, location, phone, website_url,
           social_links, skills, interests, categories
         ) VALUES ($1, COALESCE($2, 'Developer'), $3, $4, $5, $6, $7, $8,
           COALESCE($9::jsonb, '{}'::jsonb),
           COALESCE($10::text[], ARRAY[]::TEXT[]),
           COALESCE($11::text[], ARRAY[]::TEXT[]),
           COALESCE($12::text[], ARRAY[]::TEXT[])
         )
         ON CONFLICT (user_id) DO UPDATE SET
           full_name = COALESCE($2, user_profiles.full_name),
           avatar_url = COALESCE($3, user_profiles.avatar_url),
           bio = COALESCE($4, user_profiles.bio),
           title = COALESCE($5, user_profiles.title),
           location = COALESCE($6, user_profiles.location),
           phone = COALESCE($7, user_profiles.phone),
           website_url = COALESCE($8, user_profiles.website_url),
           social_links = COALESCE($9::jsonb, user_profiles.social_links),
           skills = COALESCE($10::text[], user_profiles.skills),
           interests = COALESCE($11::text[], user_profiles.interests),
           categories = COALESCE($12::text[], user_profiles.categories),
           updated_at = (NOW() AT TIME ZONE 'UTC')`,
        [
          userId,
          patch.fullName ?? null,
          patch.avatarUrl ?? null,
          patch.bio ?? null,
          patch.title ?? null,
          patch.location ?? null,
          patch.phone ?? null,
          patch.websiteUrl ?? null,
          patch.socialLinks ? JSON.stringify(patch.socialLinks) : null,
          patch.skills ?? null,
          patch.interests ?? null,
          patch.categories ?? null,
        ],
        client
      )
    })

    return { user: await this.findById(userId), emailChanged }
  }

  public async adminUpdateUser(
    userId: string,
    patch: { accountStatus?: string; fullName?: string; title?: string }
  ): Promise<UserProfileRecord | null> {
    await this.transaction(async (client) => {
      if (patch.accountStatus !== undefined) {
        await this.query(
          `UPDATE users
           SET account_status = $2,
               updated_at = (NOW() AT TIME ZONE 'UTC')
           WHERE id = $1`,
          [userId, patch.accountStatus],
          client
        )
      }
      if (patch.fullName !== undefined || patch.title !== undefined) {
        await this.query(
          `UPDATE user_profiles
           SET full_name = COALESCE($2, full_name),
               title = COALESCE($3, title),
               updated_at = (NOW() AT TIME ZONE 'UTC')
           WHERE user_id = $1`,
          [userId, patch.fullName ?? null, patch.title ?? null],
          client
        )
      }
    })
    return this.findById(userId)
  }

  /**
   * Activity summary for one user. Three set-based queries (no per-team loop).
   *
   * @param scopeTeamIds When set (a team manager viewing another member), every
   *   figure is restricted to these teams, so nothing about the user's other
   *   teams can be inferred:
   *   - teamCount: the user's active memberships among these teams only;
   *   - executionCount: executions run in a workspace that belongs to one of
   *     these teams (executions with no workspace are personal and excluded);
   *   - recentEvents: audit events recorded against one of these teams.
   *   When omitted (the user viewing themselves) all of the user's own activity
   *   is returned.
   */
  public async getActivitySummary(userId: string, scopeTeamIds?: string[]) {
    const scoped = scopeTeamIds !== undefined
    const params = scoped ? [userId, scopeTeamIds] : [userId]
    const [teamsRes, execRes, auditRes] = await Promise.all([
      this.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM team_members
         WHERE user_id = $1 AND membership_status = 'active'
           ${scoped ? 'AND team_id = ANY($2::uuid[])' : ''}`,
        params
      ),
      this.query<{ count: string }>(
        scoped
          ? `SELECT COUNT(*)::text AS count
             FROM executions e
             JOIN workspaces w ON w.id = e.workspace_id
             WHERE e.user_id = $1 AND w.team_id = ANY($2::uuid[])`
          : `SELECT COUNT(*)::text AS count FROM executions WHERE user_id = $1`,
        params
      ),
      this.query<{
        id: string
        action: string
        resource_type: string
        resource_id: string | null
        created_at: string
      }>(
        `SELECT id, action, resource_type, resource_id, created_at
         FROM audit_logs
         WHERE actor_user_id = $1
           ${scoped ? 'AND team_id = ANY($2::uuid[])' : ''}
         ORDER BY created_at DESC
         LIMIT 15`,
        params
      ),
    ])

    return {
      teamCount: Number(teamsRes.rows[0]?.count ?? 0),
      executionCount: Number(execRes.rows[0]?.count ?? 0),
      recentEvents: auditRes.rows.map((r) => ({
        id: r.id,
        action: r.action,
        resourceType: r.resource_type,
        resourceId: r.resource_id,
        createdAt: r.created_at,
      })),
    }
  }
}

export const usersDomainRepository = new UsersDomainRepository()
