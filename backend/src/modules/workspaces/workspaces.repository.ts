import crypto from 'node:crypto'
import { BaseRepository } from '../../repositories/base.repository.js'
import type { TeamRole } from '../teams/teams.repository.js'

export interface WorkspaceRecord {
  id: string
  teamId: string
  teamName?: string
  name: string
  slug: string
  description: string | null
  ownerId: string
  memberCount: number
  agentCount: number
  workflowCount: number
  myRole?: TeamRole
  createdAt: string
  updatedAt: string
}

export interface WorkspaceMemberRecord {
  id: string
  workspaceId: string
  userId: string
  fullName: string
  email: string
  username: string
  role: TeamRole
  membershipStatus: string
  joinedAt: string
}

const ROLE_ORDER_SQL = `ARRAY['Owner','Admin','Developer','Collaborator','Viewer']`

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
  return `${base || 'workspace'}-${crypto.randomBytes(3).toString('hex')}`
}

export class WorkspacesRepository extends BaseRepository {
  constructor() {
    super({
      module: 'workspaces',
      tablePlaceholder: 'workspaces',
      endpoints: ['/api/v1/workspaces'],
    })
  }

  public async getWorkspaceMembership(
    workspaceId: string,
    userId: string
  ): Promise<{ id: string; role: TeamRole; membershipStatus: string } | null> {
    const res = await this.query<{
      id: string
      role: TeamRole
      membership_status: string
    }>(
      `SELECT id, role, membership_status
       FROM workspace_members
       WHERE workspace_id = $1 AND user_id = $2
       LIMIT 1`,
      [workspaceId, userId]
    )
    if (!res.rows[0]) return null
    return {
      id: res.rows[0].id,
      role: res.rows[0].role,
      membershipStatus: res.rows[0].membership_status,
    }
  }

  public async createWorkspace(input: {
    teamId: string
    name: string
    description?: string
    ownerId: string
  }): Promise<WorkspaceRecord> {
    return this.transaction(async (client) => {
      const slug = slugify(input.name)
      const wsRes = await this.query<{
        id: string
        team_id: string
        name: string
        slug: string
        description: string | null
        owner_id: string
        created_at: string
        updated_at: string
      }>(
        `INSERT INTO workspaces (team_id, name, slug, description, owner_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, team_id, name, slug, description, owner_id, created_at, updated_at`,
        [input.teamId, input.name, slug, input.description ?? null, input.ownerId],
        client
      )
      const ws = wsRes.rows[0]

      await this.query(
        `INSERT INTO workspace_members (workspace_id, user_id, role, membership_status)
         VALUES ($1, $2, 'Owner', 'active')`,
        [ws.id, input.ownerId],
        client
      )

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id)
         VALUES ($1, $2, 'workspace.created', 'workspace', $3)`,
        [input.ownerId, input.teamId, ws.id],
        client
      )

      return {
        id: ws.id,
        teamId: ws.team_id,
        name: ws.name,
        slug: ws.slug,
        description: ws.description,
        ownerId: ws.owner_id,
        memberCount: 1,
        agentCount: 0,
        workflowCount: 0,
        myRole: 'Owner',
        createdAt: ws.created_at,
        updatedAt: ws.updated_at,
      }
    })
  }

  public async listAccessibleWorkspaces(
    userId: string,
    options: { page: number; limit: number; search?: string; teamId?: string }
  ): Promise<{ items: WorkspaceRecord[]; total: number }> {
    const params: unknown[] = [userId]
    // Active parent-team membership is mandatory; then either an active seat
    // in the workspace or Owner/Admin authority over the whole team.
    const filters: string[] = [
      `(wm.id IS NOT NULL OR tm.role IN ('Owner', 'Admin'))`,
    ]

    if (options.teamId) {
      params.push(options.teamId)
      filters.push(`w.team_id = $${params.length}`)
    }
    if (options.search) {
      params.push(`%${options.search.toLowerCase()}%`)
      filters.push(
        `(LOWER(w.name) LIKE $${params.length} OR LOWER(COALESCE(w.description, '')) LIKE $${params.length})`
      )
    }

    const whereSql = `WHERE ${filters.join(' AND ')}`
    const countRes = await this.query<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM workspaces w
       JOIN team_members tm
         ON tm.team_id = w.team_id AND tm.user_id = $1 AND tm.membership_status = 'active'
       LEFT JOIN workspace_members wm
         ON wm.workspace_id = w.id AND wm.user_id = $1 AND wm.membership_status = 'active'
       ${whereSql}`,
      params
    )
    const total = Number(countRes.rows[0]?.total ?? 0)
    const offset = (options.page - 1) * options.limit

    const rowsRes = await this.query<{
      id: string
      team_id: string
      team_name: string
      name: string
      slug: string
      description: string | null
      owner_id: string
      created_at: string
      updated_at: string
      my_role: TeamRole
      member_count: string
      agent_count: string
      workflow_count: string
    }>(
      `SELECT w.id, w.team_id, t.name AS team_name, w.name, w.slug, w.description,
              w.owner_id, w.created_at, w.updated_at,
              CASE
                WHEN wm.role IS NULL THEN tm.role
                WHEN tm.role IN ('Owner', 'Admin')
                     AND array_position(${ROLE_ORDER_SQL}, tm.role::text)
                       < array_position(${ROLE_ORDER_SQL}, wm.role::text)
                  THEN tm.role
                ELSE wm.role
              END AS my_role,
              (SELECT COUNT(*)::text FROM workspace_members m WHERE m.workspace_id = w.id) AS member_count,
              (SELECT COUNT(*)::text FROM agents a WHERE a.workspace_id = w.id) AS agent_count,
              (SELECT COUNT(*)::text FROM workflows wf WHERE wf.workspace_id = w.id) AS workflow_count
       FROM workspaces w
       JOIN teams t ON t.id = w.team_id
       JOIN team_members tm
         ON tm.team_id = w.team_id AND tm.user_id = $1 AND tm.membership_status = 'active'
       LEFT JOIN workspace_members wm
         ON wm.workspace_id = w.id AND wm.user_id = $1 AND wm.membership_status = 'active'
       ${whereSql}
       ORDER BY w.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, options.limit, offset]
    )

    return {
      items: rowsRes.rows.map((r) => ({
        id: r.id,
        teamId: r.team_id,
        teamName: r.team_name,
        name: r.name,
        slug: r.slug,
        description: r.description,
        ownerId: r.owner_id,
        memberCount: Number(r.member_count),
        agentCount: Number(r.agent_count),
        workflowCount: Number(r.workflow_count),
        myRole: r.my_role,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      })),
      total,
    }
  }

  public async findById(workspaceId: string): Promise<WorkspaceRecord | null> {
    const res = await this.query<{
      id: string
      team_id: string
      team_name: string
      name: string
      slug: string
      description: string | null
      owner_id: string
      created_at: string
      updated_at: string
      member_count: string
      agent_count: string
      workflow_count: string
    }>(
      `SELECT w.id, w.team_id, t.name AS team_name, w.name, w.slug, w.description,
              w.owner_id, w.created_at, w.updated_at,
              (SELECT COUNT(*)::text FROM workspace_members m WHERE m.workspace_id = w.id) AS member_count,
              (SELECT COUNT(*)::text FROM agents a WHERE a.workspace_id = w.id) AS agent_count,
              (SELECT COUNT(*)::text FROM workflows wf WHERE wf.workspace_id = w.id) AS workflow_count
       FROM workspaces w
       JOIN teams t ON t.id = w.team_id
       WHERE w.id = $1
       LIMIT 1`,
      [workspaceId]
    )
    const r = res.rows[0]
    if (!r) return null
    return {
      id: r.id,
      teamId: r.team_id,
      teamName: r.team_name,
      name: r.name,
      slug: r.slug,
      description: r.description,
      ownerId: r.owner_id,
      memberCount: Number(r.member_count),
      agentCount: Number(r.agent_count),
      workflowCount: Number(r.workflow_count),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }
  }

  public async updateWorkspace(
    workspaceId: string,
    teamId: string,
    actorUserId: string,
    patch: { name?: string; description?: string; setAsDefault?: boolean }
  ): Promise<WorkspaceRecord | null> {
    await this.transaction(async (client) => {
      if (patch.name !== undefined || patch.description !== undefined) {
        await this.query(
          `UPDATE workspaces
           SET name = COALESCE($2, name),
               description = COALESCE($3, description),
               updated_at = (NOW() AT TIME ZONE 'UTC')
           WHERE id = $1`,
          [workspaceId, patch.name ?? null, patch.description ?? null],
          client
        )
      }

      if (patch.setAsDefault) {
        await this.query(
          `INSERT INTO user_preferences (user_id, default_workspace_id)
           VALUES ($1, $2)
           ON CONFLICT (user_id) DO UPDATE SET
             default_workspace_id = $2,
             updated_at = (NOW() AT TIME ZONE 'UTC')`,
          [actorUserId, workspaceId],
          client
        )
      }

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'workspace.updated', 'workspace', $3, $4::jsonb)`,
        [actorUserId, teamId, workspaceId, JSON.stringify(patch)],
        client
      )
    })

    return this.findById(workspaceId)
  }

  public async hasActiveResources(workspaceId: string): Promise<boolean> {
    const res = await this.query<{ total: string }>(
      `SELECT (
         (SELECT COUNT(*) FROM agents WHERE workspace_id = $1) +
         (SELECT COUNT(*) FROM workflows WHERE workspace_id = $1)
       )::text AS total`,
      [workspaceId]
    )
    return Number(res.rows[0]?.total ?? 0) > 0
  }

  public async deleteWorkspace(
    workspaceId: string,
    teamId: string,
    actorUserId: string
  ): Promise<void> {
    await this.transaction(async (client) => {
      await this.query(`DELETE FROM workspaces WHERE id = $1`, [workspaceId], client)
      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id)
         VALUES ($1, $2, 'workspace.deleted', 'workspace', $3)`,
        [actorUserId, teamId, workspaceId],
        client
      )
    })
  }

  public async listWorkspaceMembers(workspaceId: string): Promise<WorkspaceMemberRecord[]> {
    const res = await this.query<{
      id: string
      workspace_id: string
      user_id: string
      full_name: string | null
      email: string
      username: string
      role: TeamRole
      membership_status: string
      joined_at: string
    }>(
      `SELECT wm.id, wm.workspace_id, wm.user_id, p.full_name, u.email, u.username,
              wm.role, wm.membership_status, wm.joined_at
       FROM workspace_members wm
       JOIN users u ON u.id = wm.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE wm.workspace_id = $1
       ORDER BY wm.joined_at ASC`,
      [workspaceId]
    )
    return res.rows.map((r) => ({
      id: r.id,
      workspaceId: r.workspace_id,
      userId: r.user_id,
      fullName: r.full_name ?? r.username,
      email: r.email,
      username: r.username,
      role: r.role,
      membershipStatus: r.membership_status,
      joinedAt: r.joined_at,
    }))
  }

  public async findWorkspaceMemberById(
    workspaceId: string,
    memberId: string
  ): Promise<WorkspaceMemberRecord | null> {
    const res = await this.query<{
      id: string
      workspace_id: string
      user_id: string
      full_name: string | null
      email: string
      username: string
      role: TeamRole
      membership_status: string
      joined_at: string
    }>(
      `SELECT wm.id, wm.workspace_id, wm.user_id, p.full_name, u.email, u.username,
              wm.role, wm.membership_status, wm.joined_at
       FROM workspace_members wm
       JOIN users u ON u.id = wm.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE wm.workspace_id = $1 AND wm.id = $2
       LIMIT 1`,
      [workspaceId, memberId]
    )
    const r = res.rows[0]
    if (!r) return null
    return {
      id: r.id,
      workspaceId: r.workspace_id,
      userId: r.user_id,
      fullName: r.full_name ?? r.username,
      email: r.email,
      username: r.username,
      role: r.role,
      membershipStatus: r.membership_status,
      joinedAt: r.joined_at,
    }
  }

  public async addWorkspaceMember(input: {
    workspaceId: string
    teamId: string
    userId: string
    role: TeamRole
    actorUserId: string
  }): Promise<WorkspaceMemberRecord> {
    const memberId = await this.transaction(async (client) => {
      const ins = await this.query<{ id: string }>(
        `INSERT INTO workspace_members (workspace_id, user_id, role, membership_status)
         VALUES ($1, $2, $3, 'active')
         ON CONFLICT (workspace_id, user_id) DO UPDATE SET
           role = EXCLUDED.role,
           membership_status = 'active'
         RETURNING id`,
        [input.workspaceId, input.userId, input.role],
        client
      )

      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'workspace.member_assigned', 'workspace_member', $3, $4::jsonb)`,
        [
          input.actorUserId,
          input.teamId,
          ins.rows[0].id,
          JSON.stringify({ workspaceId: input.workspaceId, userId: input.userId, role: input.role }),
        ],
        client
      )
      return ins.rows[0].id
    })

    return (await this.findWorkspaceMemberById(input.workspaceId, memberId))!
  }

  public async updateWorkspaceMemberRole(
    workspaceId: string,
    memberId: string,
    teamId: string,
    role: TeamRole,
    actorUserId: string
  ): Promise<WorkspaceMemberRecord | null> {
    await this.transaction(async (client) => {
      await this.query(
        `UPDATE workspace_members SET role = $3 WHERE workspace_id = $1 AND id = $2`,
        [workspaceId, memberId, role],
        client
      )
      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'workspace.member_role_updated', 'workspace_member', $3, $4::jsonb)`,
        [actorUserId, teamId, memberId, JSON.stringify({ role })],
        client
      )
    })
    return this.findWorkspaceMemberById(workspaceId, memberId)
  }

  public async removeWorkspaceMember(
    workspaceId: string,
    memberId: string,
    teamId: string,
    targetUserId: string,
    actorUserId: string
  ): Promise<void> {
    await this.transaction(async (client) => {
      await this.query(
        `DELETE FROM workspace_members WHERE workspace_id = $1 AND id = $2`,
        [workspaceId, memberId],
        client
      )
      await this.query(
        `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, 'workspace.member_removed', 'workspace_member', $3, $4::jsonb)`,
        [actorUserId, teamId, memberId, JSON.stringify({ targetUserId })],
        client
      )
    })
  }
}

export const workspacesRepository = new WorkspacesRepository()
