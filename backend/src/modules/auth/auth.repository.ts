import crypto from 'node:crypto'
import { BaseRepository } from '../../repositories/base.repository.js'
import type { RoleName } from '../../types/api.types.js'

export interface AuthUserRecord {
  id: string
  email: string
  username: string
  password_hash: string
  account_status: 'active' | 'pending' | 'suspended' | 'deactivated'
  email_verified: boolean
  created_at: string
}

export interface SafeUserView {
  id: string
  email: string
  username: string
  fullName: string
  title: string | null
  avatarUrl: string | null
  accountStatus: string
  emailVerified: boolean
  role: RoleName
  permissions: string[]
  createdAt: string
}

export interface RefreshTokenRecord {
  id: string
  session_id: string
  user_id: string
  family_id: string
  expires_at: string
  used_at: string | null
  revoked_at: string | null
}

export interface SessionListItem {
  id: string
  deviceName: string | null
  browser: string | null
  lastActiveAt: string
  expiresAt: string
  revokedAt: string | null
  createdAt: string
}

export class AuthRepository extends BaseRepository {
  constructor() {
    super({
      module: 'auth',
      tablePlaceholder: 'users',
      endpoints: ['/api/v1/auth/*'],
    })
  }

  public async findUserByEmailOrUsername(
    identifier: string
  ): Promise<AuthUserRecord | null> {
    const normalized = identifier.trim().toLowerCase()
    const res = await this.query<AuthUserRecord>(
      `SELECT id, email, username, password_hash, account_status, email_verified, created_at
       FROM users
       WHERE LOWER(email) = $1 OR LOWER(username) = $1
       LIMIT 1`,
      [normalized]
    )
    return res.rows[0] ?? null
  }

  public async findUserByEmail(email: string): Promise<AuthUserRecord | null> {
    const res = await this.query<AuthUserRecord>(
      `SELECT id, email, username, password_hash, account_status, email_verified, created_at
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email.trim().toLowerCase()]
    )
    return res.rows[0] ?? null
  }

  public async existsByEmailOrUsername(
    email: string,
    username: string
  ): Promise<{ emailExists: boolean; usernameExists: boolean }> {
    const res = await this.query<{ email: string; username: string }>(
      `SELECT LOWER(email) AS email, LOWER(username) AS username
       FROM users
       WHERE LOWER(email) = $1 OR LOWER(username) = $2`,
      [email.toLowerCase(), username.toLowerCase()]
    )
    return {
      emailExists: res.rows.some((r) => r.email === email.toLowerCase()),
      usernameExists: res.rows.some((r) => r.username === username.toLowerCase()),
    }
  }

  public async createUserWithProfile(input: {
    email: string
    username: string
    fullName: string
    passwordHash: string
    verificationTokenHash: string
    verificationExpiresAt: Date
  }): Promise<{ userId: string }> {
    return this.transaction(async (client) => {
      const userRes = await this.query<{ id: string }>(
        `INSERT INTO users (email, username, password_hash, account_status, email_verified)
         VALUES ($1, $2, $3, 'active', FALSE)
         RETURNING id`,
        [input.email, input.username, input.passwordHash],
        client
      )
      const userId = userRes.rows[0].id

      await this.query(
        `INSERT INTO user_profiles (user_id, full_name, title)
         VALUES ($1, $2, 'AI Agent Explorer')`,
        [userId, input.fullName],
        client
      )

      await this.query(
        `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
         VALUES ($1, $2, $3)`,
        [userId, input.verificationTokenHash, input.verificationExpiresAt.toISOString()],
        client
      )

      return { userId }
    })
  }

  public async getSafeUserById(userId: string): Promise<SafeUserView | null> {
    const userRes = await this.query<{
      id: string
      email: string
      username: string
      account_status: string
      email_verified: boolean
      created_at: string
      full_name: string | null
      title: string | null
      avatar_url: string | null
    }>(
      `SELECT u.id, u.email, u.username, u.account_status, u.email_verified, u.created_at,
              p.full_name, p.title, p.avatar_url
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = $1
       LIMIT 1`,
      [userId]
    )

    const row = userRes.rows[0]
    if (!row) return null

    const rbac = await this.getUserRoleAndPermissions(userId)

    return {
      id: row.id,
      email: row.email,
      username: row.username,
      fullName: row.full_name ?? row.username,
      title: row.title,
      avatarUrl: row.avatar_url,
      accountStatus: row.account_status,
      emailVerified: row.email_verified,
      role: rbac.role,
      permissions: rbac.permissions,
      createdAt: row.created_at,
    }
  }

  /**
   * Resolves the user's highest-privilege trusted role and permissions from PostgreSQL.
   * Defaults to 'Viewer' if no explicit team/workspace membership exists.
   */
  public async getUserRoleAndPermissions(
    userId: string,
    workspaceId?: string
  ): Promise<{ role: RoleName; permissions: string[]; isWorkspaceMember: boolean }> {
    let role: RoleName = 'Viewer'
    let isWorkspaceMember = false

    if (workspaceId) {
      const wsRes = await this.query<{ role: RoleName }>(
        `SELECT role FROM workspace_members
         WHERE workspace_id = $1 AND user_id = $2 AND membership_status = 'active'
         LIMIT 1`,
        [workspaceId, userId]
      )
      if (wsRes.rows[0]) {
        role = wsRes.rows[0].role
        isWorkspaceMember = true
      }
    } else {
      const teamRes = await this.query<{ role: RoleName }>(
        `SELECT role FROM team_members
         WHERE user_id = $1 AND membership_status = 'active'
         ORDER BY CASE role
           WHEN 'Owner' THEN 1
           WHEN 'Admin' THEN 2
           WHEN 'Developer' THEN 3
           WHEN 'Collaborator' THEN 4
           ELSE 5
         END
         LIMIT 1`,
        [userId]
      )
      if (teamRes.rows[0]) {
        role = teamRes.rows[0].role
      }
    }

    return {
      role,
      permissions: await this.getPermissionsForRole(role),
      isWorkspaceMember,
    }
  }

  /** Permission codes granted to a role by the seeded RBAC tables. */
  public async getPermissionsForRole(role: RoleName): Promise<string[]> {
    const permRes = await this.query<{ code: string }>(
      `SELECT p.code
       FROM roles r
       JOIN role_permissions rp ON rp.role_id = r.id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE r.name = $1`,
      [role]
    )
    return permRes.rows.map((r) => r.code)
  }

  /** Every role's permission codes in one query (for list endpoints). */
  public async getRolePermissionMap(): Promise<Record<string, string[]>> {
    const res = await this.query<{ role: string; code: string }>(
      `SELECT r.name AS role, p.code
       FROM roles r
       JOIN role_permissions rp ON rp.role_id = r.id
       JOIN permissions p ON p.id = rp.permission_id`
    )
    const map: Record<string, string[]> = {}
    for (const row of res.rows) (map[row.role] ??= []).push(row.code)
    return map
  }

  public async createSessionAndRefreshToken(input: {
    userId: string
    refreshTokenHash: string
    deviceName: string | null
    browser: string | null
    ipAddress: string | null
    expiresAt: Date
  }): Promise<{ sessionId: string; familyId: string }> {
    return this.transaction(async (client) => {
      const familyId = crypto.randomUUID()
      const sessionRes = await this.query<{ id: string }>(
        `INSERT INTO user_sessions (
           user_id, token_hash, device_name, browser, ip_address, expires_at
         ) VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id`,
        [
          input.userId,
          input.refreshTokenHash,
          input.deviceName,
          input.browser,
          input.ipAddress,
          input.expiresAt.toISOString(),
        ],
        client
      )
      const sessionId = sessionRes.rows[0].id

      await this.query(
        `INSERT INTO refresh_tokens (session_id, user_id, family_id, token_hash, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          sessionId,
          input.userId,
          familyId,
          input.refreshTokenHash,
          input.expiresAt.toISOString(),
        ],
        client
      )

      return { sessionId, familyId }
    })
  }

  public async findRefreshTokenByHash(
    tokenHash: string
  ): Promise<RefreshTokenRecord | null> {
    const res = await this.query<RefreshTokenRecord>(
      `SELECT id, session_id, user_id, family_id, expires_at, used_at, revoked_at
       FROM refresh_tokens
       WHERE token_hash = $1
       LIMIT 1`,
      [tokenHash]
    )
    return res.rows[0] ?? null
  }

  public async rotateRefreshToken(input: {
    oldTokenId: string
    sessionId: string
    userId: string
    familyId: string
    newTokenHash: string
    expiresAt: Date
  }): Promise<boolean> {
    return this.transaction(async (client) => {
      // Atomically claim the old token. If another concurrent request already
      // rotated it, no row matches and we must not mint a second child token.
      const claimed = await this.query(
        `UPDATE refresh_tokens
         SET used_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 AND used_at IS NULL AND revoked_at IS NULL`,
        [input.oldTokenId],
        client
      )
      if ((claimed.rowCount ?? 0) === 0) {
        return false
      }

      await this.query(
        `INSERT INTO refresh_tokens (
           session_id, user_id, family_id, token_hash, parent_token_id, expires_at
         ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          input.sessionId,
          input.userId,
          input.familyId,
          input.newTokenHash,
          input.oldTokenId,
          input.expiresAt.toISOString(),
        ],
        client
      )

      await this.query(
        `UPDATE user_sessions
         SET token_hash = $1, last_active_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $2`,
        [input.newTokenHash, input.sessionId],
        client
      )
      return true
    })
  }

  public async revokeTokenFamilyAndSession(
    familyId: string,
    sessionId: string
  ): Promise<void> {
    await this.transaction(async (client) => {
      await this.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE family_id = $1`,
        [familyId],
        client
      )
      await this.query(
        `UPDATE user_sessions
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE id = $1`,
        [sessionId],
        client
      )
    })
  }

  public async isSessionActive(sessionId: string, userId: string): Promise<boolean> {
    const res = await this.query<{ id: string }>(
      `SELECT id FROM user_sessions
       WHERE id = $1 AND user_id = $2
         AND revoked_at IS NULL
         AND expires_at > (NOW() AT TIME ZONE 'UTC')
       LIMIT 1`,
      [sessionId, userId]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async revokeSessionById(
    sessionId: string,
    userId: string
  ): Promise<boolean> {
    return this.transaction(async (client) => {
      const res = await this.query<{ id: string }>(
        `UPDATE user_sessions
         SET revoked_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
         RETURNING id`,
        [sessionId, userId],
        client
      )
      if ((res.rowCount ?? 0) === 0) return false

      await this.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE session_id = $1`,
        [sessionId],
        client
      )
      return true
    })
  }

  public async revokeAllUserSessions(userId: string): Promise<void> {
    await this.transaction(async (client) => {
      await this.query(
        `UPDATE user_sessions
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId],
        client
      )
      await this.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [userId],
        client
      )
    })
  }

  public async listUserSessions(userId: string): Promise<SessionListItem[]> {
    const res = await this.query<{
      id: string
      device_name: string | null
      browser: string | null
      last_active_at: string
      expires_at: string
      revoked_at: string | null
      created_at: string
    }>(
      `SELECT id, device_name, browser, last_active_at, expires_at, revoked_at, created_at
       FROM user_sessions
       WHERE user_id = $1
       ORDER BY last_active_at DESC
       LIMIT 25`,
      [userId]
    )
    return res.rows.map((r) => ({
      id: r.id,
      deviceName: r.device_name,
      browser: r.browser,
      lastActiveAt: r.last_active_at,
      expiresAt: r.expires_at,
      revokedAt: r.revoked_at,
      createdAt: r.created_at,
    }))
  }

  public async createEmailVerificationToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<void> {
    await this.query(
      `INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt.toISOString()]
    )
  }

  public async consumeEmailVerificationToken(
    tokenHash: string
  ): Promise<{ userId: string } | null> {
    return this.transaction(async (client) => {
      const tokenRes = await this.query<{
        id: string
        user_id: string
        expires_at: string
        used_at: string | null
      }>(
        `SELECT id, user_id, expires_at, used_at
         FROM email_verification_tokens
         WHERE token_hash = $1
         LIMIT 1
         FOR UPDATE`,
        [tokenHash],
        client
      )
      const row = tokenRes.rows[0]
      if (!row || row.used_at !== null || new Date(row.expires_at) <= new Date()) {
        return null
      }

      await this.query(
        `UPDATE email_verification_tokens
         SET used_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1`,
        [row.id],
        client
      )

      await this.query(
        `UPDATE users
         SET email_verified = TRUE,
             email_verified_at = (NOW() AT TIME ZONE 'UTC'),
             updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1`,
        [row.user_id],
        client
      )

      return { userId: row.user_id }
    })
  }

  public async createPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<void> {
    await this.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [userId, tokenHash, expiresAt.toISOString()]
    )
  }

  public async consumePasswordResetTokenAndRevokeSessions(
    tokenHash: string,
    newPasswordHash: string
  ): Promise<{ userId: string } | null> {
    return this.transaction(async (client) => {
      const tokenRes = await this.query<{
        id: string
        user_id: string
        expires_at: string
        used_at: string | null
      }>(
        `SELECT id, user_id, expires_at, used_at
         FROM password_reset_tokens
         WHERE token_hash = $1
         LIMIT 1
         FOR UPDATE`,
        [tokenHash],
        client
      )
      const row = tokenRes.rows[0]
      if (!row || row.used_at !== null || new Date(row.expires_at) <= new Date()) {
        return null
      }

      await this.query(
        `UPDATE password_reset_tokens
         SET used_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1`,
        [row.id],
        client
      )

      await this.query(
        `UPDATE users
         SET password_hash = $1,
             updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $2`,
        [newPasswordHash, row.user_id],
        client
      )

      await this.query(
        `UPDATE user_sessions
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [row.user_id],
        client
      )

      await this.query(
        `UPDATE refresh_tokens
         SET revoked_at = COALESCE(revoked_at, (NOW() AT TIME ZONE 'UTC'))
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [row.user_id],
        client
      )

      return { userId: row.user_id }
    })
  }
}

export const authRepository = new AuthRepository()
