import crypto from 'node:crypto'
import type { PoolClient } from 'pg'
import { BaseRepository } from '../../repositories/base.repository.js'
import type {
  AgentRow,
  AgentStatus,
  DbVisibility,
  ManagedAgentRow,
  PublishingAction,
  PublishingRecordRow,
  ReviewRow,
  ToolRow,
  VersionRow,
  VersionStatus,
} from './agents.types.js'
import type { ListAgentsQuery, MarketplaceQuery } from './agents.validator.js'

const ROLE_ORDER_SQL = `ARRAY['Owner','Admin','Developer','Collaborator','Viewer']::text[]`

/** Joined agent projection shared by every agent read. */
const AGENT_COLUMNS = `
  a.id, a.owner_id, u.username AS owner_username,
  COALESCE(p.full_name, u.username) AS owner_full_name,
  u.account_status AS owner_account_status,
  a.workspace_id, w.name AS workspace_name, w.team_id, t.name AS team_name,
  a.category_id, c.name AS category_name, c.slug AS category_slug,
  a.name, a.slug, a.short_description, a.full_description, a.icon_name, a.tags,
  a.visibility, a.status, a.model_config_ref, a.pricing_config,
  a.current_published_version_id, cv.version_number AS current_version_number,
  cv.published_at AS current_version_published_at,
  a.rating_avg::text AS rating_avg, a.review_count, a.execution_count::text AS execution_count,
  (SELECT COUNT(*) FROM agent_favorites f WHERE f.agent_id = a.id)::int AS favorite_count,
  a.created_at, a.updated_at`

const AGENT_JOINS = `
  JOIN users u ON u.id = a.owner_id
  LEFT JOIN user_profiles p ON p.user_id = u.id
  LEFT JOIN workspaces w ON w.id = a.workspace_id
  LEFT JOIN teams t ON t.id = w.team_id
  LEFT JOIN agent_categories c ON c.id = a.category_id
  LEFT JOIN agent_versions cv ON cv.id = a.current_published_version_id`

/**
 * Workspaces the user can reach and their effective role there. Mirrors
 * WorkspacesService.effectiveRoleIn: an active team membership is required;
 * then an active seat or team Owner/Admin; the stronger role wins.
 */
const WS_ACCESS_CTE = `
  ws_access AS (
    SELECT w.id AS workspace_id,
      CASE
        WHEN tm.role IN ('Owner','Admin')
             AND (wm.role IS NULL
                  OR array_position(${ROLE_ORDER_SQL}, tm.role::text) < array_position(${ROLE_ORDER_SQL}, wm.role::text))
          THEN tm.role
        ELSE wm.role
      END AS role
    FROM workspaces w
    JOIN team_members tm ON tm.team_id = w.team_id AND tm.user_id = $1 AND tm.membership_status = 'active'
    LEFT JOIN workspace_members wm ON wm.workspace_id = w.id AND wm.user_id = $1 AND wm.membership_status = 'active'
    WHERE wm.id IS NOT NULL OR tm.role IN ('Owner','Admin')
  )`

/** Visible-to-user predicate over `a` and `wa` (ws_access LEFT JOIN). */
const MANAGED_VISIBLE_SQL = `(
  (a.workspace_id IS NULL AND a.owner_id = $1)
  OR (wa.workspace_id IS NOT NULL
      AND (a.visibility <> 'private' OR a.owner_id = $1 OR wa.role IN ('Owner','Admin')))
)`

/** Marketplace eligibility: published, public, non-test, owner account active. */
const MARKETPLACE_SQL = `a.status = 'published' AND a.visibility = 'public' AND a.is_test = FALSE AND u.account_status = 'active'`

const VERSION_COLUMNS = `
  v.id, v.agent_id, v.version_number, v.status, v.title, v.changelog, v.changelog_entries,
  v.system_prompt, v.model_config, v.workflow_snapshot, v.source_version_id,
  sv.version_number AS source_version_number,
  v.created_by, cu.username AS created_by_username, v.published_by, v.published_at,
  v.created_at, v.updated_at`

const VERSION_JOINS = `
  LEFT JOIN agent_versions sv ON sv.id = v.source_version_id
  LEFT JOIN users cu ON cu.id = v.created_by`

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
  return `${base || 'agent'}-${crypto.randomBytes(3).toString('hex')}`
}

export interface AgentWriteInput {
  name?: string
  shortDescription?: string
  fullDescription?: string | null
  categoryId?: string | null
  tags?: string[]
  iconName?: string | null
  visibility?: DbVisibility
  config?: Record<string, unknown>
  pricing?: Record<string, unknown>
}

export class AgentsRepository extends BaseRepository {
  constructor() {
    super({ module: 'agents', tablePlaceholder: 'agents', endpoints: [] })
  }

  public run<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    return this.transaction(work)
  }

  // -------------------------------------------------------------------------
  // Categories
  // -------------------------------------------------------------------------

  public async listCategories() {
    const res = await this.query<{
      id: string
      name: string
      slug: string
      description: string | null
      sort_order: number
    }>(`SELECT id, name, slug, description, sort_order FROM agent_categories ORDER BY sort_order, name`)
    return res.rows
  }

  /** Categories with the number of marketplace-eligible agents in each. */
  public async listCategoriesWithCounts() {
    const res = await this.query<{
      id: string
      name: string
      slug: string
      description: string | null
      agent_count: number
    }>(
      `SELECT c.id, c.name, c.slug, c.description, COUNT(a.id)::int AS agent_count
       FROM agent_categories c
       LEFT JOIN agents a ON a.category_id = c.id
         AND a.status = 'published' AND a.visibility = 'public' AND a.is_test = FALSE
         AND EXISTS (SELECT 1 FROM users u WHERE u.id = a.owner_id AND u.account_status = 'active')
       GROUP BY c.id
       ORDER BY c.sort_order, c.name`
    )
    return res.rows
  }

  public async categoryExists(id: string): Promise<boolean> {
    const res = await this.query('SELECT 1 FROM agent_categories WHERE id = $1', [id])
    return (res.rowCount ?? 0) > 0
  }

  // -------------------------------------------------------------------------
  // Agents
  // -------------------------------------------------------------------------

  public async findById(agentId: string, client?: PoolClient): Promise<AgentRow | null> {
    const res = await this.query<AgentRow>(
      `SELECT ${AGENT_COLUMNS} FROM agents a ${AGENT_JOINS} WHERE a.id = $1`,
      [agentId],
      client
    )
    return res.rows[0] ?? null
  }

  /** Locks the agent row for the rest of the transaction. */
  public async lock(client: PoolClient, agentId: string): Promise<void> {
    await this.query('SELECT id FROM agents WHERE id = $1 FOR UPDATE', [agentId], client)
  }

  public async listManaged(userId: string, q: ListAgentsQuery) {
    const params: unknown[] = [userId]
    const where: string[] = [MANAGED_VISIBLE_SQL]
    const add = (sql: string, value: unknown) => {
      params.push(value)
      where.push(sql.replaceAll('?', `$${params.length}`))
    }
    if (q.scope === 'mine') where.push('a.owner_id = $1')
    if (q.status) add('a.status = ?', q.status)
    if (q.visibility) add('a.visibility = ?', q.visibility === 'team' ? 'workspace' : q.visibility)
    if (q.workspaceId) add('a.workspace_id = ?', q.workspaceId)
    if (q.categoryId) add('a.category_id = ?', q.categoryId)
    if (q.search) {
      add('(a.name ILIKE ? OR a.short_description ILIKE ?)', `%${escapeLike(q.search)}%`)
    }

    const order = { updatedAt: 'a.updated_at', createdAt: 'a.created_at', name: 'LOWER(a.name)' }[q.sortBy]
    const dir = q.sortOrder === 'asc' ? 'ASC' : 'DESC'
    const whereSql = where.join(' AND ')
    const base = `WITH ${WS_ACCESS_CTE}
      SELECT %COLS% FROM agents a ${AGENT_JOINS}
      LEFT JOIN ws_access wa ON wa.workspace_id = a.workspace_id
      WHERE ${whereSql}`

    const [countRes, rowsRes] = await Promise.all([
      this.query<{ total: number }>(base.replace('%COLS%', 'COUNT(*)::int AS total'), params),
      this.query<ManagedAgentRow>(
        `${base.replace('%COLS%', `${AGENT_COLUMNS}, wa.role AS access_role`)}
         ORDER BY ${order} ${dir}, a.id ${dir}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, q.limit, (q.page - 1) * q.limit]
      ),
    ])
    return { rows: rowsRes.rows, total: countRes.rows[0]?.total ?? 0 }
  }

  public async insert(
    client: PoolClient,
    input: Required<Pick<AgentWriteInput, 'name' | 'shortDescription' | 'visibility'>> &
      AgentWriteInput & { ownerId: string; workspaceId: string | null }
  ): Promise<string> {
    const res = await this.query<{ id: string }>(
      `INSERT INTO agents (
         owner_id, workspace_id, category_id, name, slug, short_description, full_description,
         icon_name, tags, visibility, status, model_config_ref, pricing_config
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'draft', $11::jsonb, $12::jsonb)
       RETURNING id`,
      [
        input.ownerId,
        input.workspaceId,
        input.categoryId ?? null,
        input.name,
        slugify(input.name),
        input.shortDescription,
        input.fullDescription ?? null,
        input.iconName ?? null,
        input.tags ?? [],
        input.visibility,
        JSON.stringify(input.config ?? {}),
        JSON.stringify(input.pricing ?? {}),
      ],
      client
    )
    return res.rows[0].id
  }

  public async update(client: PoolClient, agentId: string, patch: AgentWriteInput): Promise<void> {
    const columns: Record<keyof AgentWriteInput, string> = {
      name: 'name',
      shortDescription: 'short_description',
      fullDescription: 'full_description',
      categoryId: 'category_id',
      tags: 'tags',
      iconName: 'icon_name',
      visibility: 'visibility',
      config: 'model_config_ref',
      pricing: 'pricing_config',
    }
    const sets: string[] = []
    const params: unknown[] = [agentId]
    for (const [key, column] of Object.entries(columns) as [keyof AgentWriteInput, string][]) {
      const value = patch[key]
      if (value === undefined) continue
      const isJson = key === 'config' || key === 'pricing'
      params.push(isJson ? JSON.stringify(value) : value)
      sets.push(`${column} = $${params.length}${isJson ? '::jsonb' : ''}`)
    }
    if (sets.length === 0) return
    await this.query(
      `UPDATE agents SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $1`,
      params,
      client
    )
  }

  public async setStatus(
    client: PoolClient,
    agentId: string,
    status: AgentStatus,
    currentVersionId?: string | null
  ): Promise<void> {
    if (currentVersionId === undefined) {
      await this.query(
        'UPDATE agents SET status = $2, updated_at = NOW() WHERE id = $1',
        [agentId, status],
        client
      )
    } else {
      await this.query(
        `UPDATE agents SET status = $2, current_published_version_id = $3, updated_at = NOW() WHERE id = $1`,
        [agentId, status, currentVersionId],
        client
      )
    }
  }

  public async setCurrentVersion(client: PoolClient, agentId: string, versionId: string) {
    await this.query(
      'UPDATE agents SET current_published_version_id = $2, updated_at = NOW() WHERE id = $1',
      [agentId, versionId],
      client
    )
  }

  /** Rows that reference the agent with ON DELETE RESTRICT (execution/financial history). */
  public async countHistory(agentId: string, client?: PoolClient): Promise<number> {
    const res = await this.query<{ n: number }>(
      `SELECT (
         (SELECT COUNT(*) FROM executions WHERE agent_id = $1) +
         (SELECT COUNT(*) FROM revenue_records WHERE agent_id = $1) +
         (SELECT COUNT(*) FROM c402_usage_records WHERE agent_id = $1)
       )::int AS n`,
      [agentId],
      client
    )
    return res.rows[0]?.n ?? 0
  }

  public async delete(client: PoolClient, agentId: string): Promise<void> {
    // Versions reference each other (source_version_id) and the agent row
    // (current_published_version_id); clear the latter first so the cascade
    // from agents -> agent_versions has nothing pointing back.
    await this.query('UPDATE agents SET current_published_version_id = NULL WHERE id = $1', [agentId], client)
    await this.query('DELETE FROM agents WHERE id = $1', [agentId], client)
  }

  public async audit(
    client: PoolClient | undefined,
    input: {
      actorUserId: string
      teamId: string | null
      action: string
      agentId: string
      metadata?: Record<string, unknown>
    }
  ): Promise<void> {
    await this.query(
      `INSERT INTO audit_logs (actor_user_id, team_id, action, resource_type, resource_id, metadata)
       VALUES ($1, $2, $3, 'agent', $4, $5::jsonb)`,
      [input.actorUserId, input.teamId, input.action, input.agentId, JSON.stringify(input.metadata ?? {})],
      client
    )
  }

  // -------------------------------------------------------------------------
  // Publishing records
  // -------------------------------------------------------------------------

  public async insertPublishingRecord(
    client: PoolClient,
    input: {
      agentId: string
      versionId: string | null
      actorUserId: string
      action: PublishingAction
      notes?: string | null
    }
  ): Promise<void> {
    await this.query(
      `INSERT INTO agent_publishing_records (agent_id, agent_version_id, actor_user_id, action, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.agentId, input.versionId, input.actorUserId, input.action, input.notes ?? null],
      client
    )
  }

  public async listPublishingRecords(agentId: string, page: number, limit: number) {
    const [countRes, rowsRes] = await Promise.all([
      this.query<{ total: number }>(
        'SELECT COUNT(*)::int AS total FROM agent_publishing_records WHERE agent_id = $1',
        [agentId]
      ),
      this.query<PublishingRecordRow>(
        `SELECT r.id, r.action, r.notes, r.agent_version_id, v.version_number,
                r.actor_user_id, au.username AS actor_username, r.created_at
         FROM agent_publishing_records r
         LEFT JOIN agent_versions v ON v.id = r.agent_version_id
         LEFT JOIN users au ON au.id = r.actor_user_id
         WHERE r.agent_id = $1
         ORDER BY r.created_at DESC, r.id DESC
         LIMIT $2 OFFSET $3`,
        [agentId, limit, (page - 1) * limit]
      ),
    ])
    return { rows: rowsRes.rows, total: countRes.rows[0]?.total ?? 0 }
  }

  // -------------------------------------------------------------------------
  // Tools
  // -------------------------------------------------------------------------

  public async listTools(agentId: string, client?: PoolClient): Promise<ToolRow[]> {
    const res = await this.query<ToolRow>(
      `SELECT id, tool_key, tool_name, description, is_enabled, config, updated_at
       FROM agent_tools WHERE agent_id = $1 ORDER BY tool_name, tool_key`,
      [agentId],
      client
    )
    return res.rows
  }

  /** Makes the agent's tool set exactly `tools` (upsert + delete the rest). */
  public async replaceTools(
    client: PoolClient,
    agentId: string,
    tools: {
      toolKey: string
      toolName: string
      description?: string | null
      isEnabled: boolean
      config: Record<string, unknown>
    }[]
  ): Promise<void> {
    await this.query(
      `DELETE FROM agent_tools WHERE agent_id = $1 AND NOT (tool_key = ANY($2::text[]))`,
      [agentId, tools.map((t) => t.toolKey)],
      client
    )
    for (const t of tools) {
      await this.query(
        `INSERT INTO agent_tools (agent_id, tool_key, tool_name, description, is_enabled, config)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         ON CONFLICT (agent_id, tool_key) DO UPDATE
           SET tool_name = EXCLUDED.tool_name,
               description = EXCLUDED.description,
               is_enabled = EXCLUDED.is_enabled,
               config = EXCLUDED.config,
               updated_at = NOW()`,
        [agentId, t.toolKey, t.toolName, t.description ?? null, t.isEnabled, JSON.stringify(t.config)],
        client
      )
    }
  }

  // -------------------------------------------------------------------------
  // Versions
  // -------------------------------------------------------------------------

  /** @param releasedOnly hide versions that were never published (non-editors). */
  public async listVersions(agentId: string, page: number, limit: number, releasedOnly: boolean) {
    const released = releasedOnly ? 'AND v.published_at IS NOT NULL' : ''
    const [countRes, rowsRes] = await Promise.all([
      this.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM agent_versions v WHERE v.agent_id = $1 ${released}`,
        [agentId]
      ),
      this.query<VersionRow>(
        `SELECT ${VERSION_COLUMNS} FROM agent_versions v ${VERSION_JOINS}
         WHERE v.agent_id = $1 ${released}
         ORDER BY v.created_at DESC, v.id DESC
         LIMIT $2 OFFSET $3`,
        [agentId, limit, (page - 1) * limit]
      ),
    ])
    return { rows: rowsRes.rows, total: countRes.rows[0]?.total ?? 0 }
  }

  public async findVersion(
    agentId: string,
    versionId: string,
    client?: PoolClient
  ): Promise<VersionRow | null> {
    const res = await this.query<VersionRow>(
      `SELECT ${VERSION_COLUMNS} FROM agent_versions v ${VERSION_JOINS}
       WHERE v.agent_id = $1 AND v.id = $2`,
      [agentId, versionId],
      client
    )
    return res.rows[0] ?? null
  }

  public async latestDraftVersionId(client: PoolClient, agentId: string): Promise<string | null> {
    const res = await this.query<{ id: string }>(
      `SELECT id FROM agent_versions WHERE agent_id = $1 AND status = 'draft'
       ORDER BY created_at DESC, id DESC LIMIT 1`,
      [agentId],
      client
    )
    return res.rows[0]?.id ?? null
  }

  public async versionNumbers(agentId: string, client?: PoolClient): Promise<string[]> {
    const res = await this.query<{ version_number: string }>(
      'SELECT version_number FROM agent_versions WHERE agent_id = $1',
      [agentId],
      client
    )
    return res.rows.map((r) => r.version_number)
  }

  /** Inserts a version; returns null when the version number already exists. */
  public async insertVersion(
    client: PoolClient,
    input: {
      agentId: string
      versionNumber: string
      status: VersionStatus
      title: string | null
      changelog: string | null
      changelogEntries: unknown[]
      systemPrompt: string | null
      modelConfig: Record<string, unknown>
      workflowSnapshot: Record<string, unknown>
      sourceVersionId: string | null
      createdBy: string
      publishedBy?: string | null
    }
  ): Promise<string | null> {
    const res = await this.query<{ id: string }>(
      `INSERT INTO agent_versions (
         agent_id, version_number, status, title, changelog, changelog_entries, system_prompt,
         model_config, workflow_snapshot, source_version_id, created_by, published_by, published_at
       ) VALUES ($1, $2, $3::varchar, $4, $5, $6::jsonb, $7, $8::jsonb, $9::jsonb, $10, $11, $12,
                 CASE WHEN $3::varchar = 'published' THEN NOW() ELSE NULL END)
       ON CONFLICT (agent_id, version_number) DO NOTHING
       RETURNING id`,
      [
        input.agentId,
        input.versionNumber,
        input.status,
        input.title,
        input.changelog,
        JSON.stringify(input.changelogEntries),
        input.systemPrompt,
        JSON.stringify(input.modelConfig),
        JSON.stringify(input.workflowSnapshot),
        input.sourceVersionId,
        input.createdBy,
        input.publishedBy ?? null,
      ],
      client
    )
    return res.rows[0]?.id ?? null
  }

  /** Updates a draft version's content; returns false when it is no longer a draft. */
  public async updateDraftVersion(
    client: PoolClient,
    versionId: string,
    patch: {
      title?: string | null
      changelog?: string | null
      changelogEntries?: unknown[]
      systemPrompt?: string | null
      modelConfig?: Record<string, unknown>
      workflowSnapshot?: Record<string, unknown>
    }
  ): Promise<boolean> {
    const columns = {
      title: ['title', false],
      changelog: ['changelog', false],
      changelogEntries: ['changelog_entries', true],
      systemPrompt: ['system_prompt', false],
      modelConfig: ['model_config', true],
      workflowSnapshot: ['workflow_snapshot', true],
    } as const
    const sets: string[] = []
    const params: unknown[] = [versionId]
    for (const [key, [column, isJson]] of Object.entries(columns)) {
      const value = patch[key as keyof typeof patch]
      if (value === undefined) continue
      params.push(isJson ? JSON.stringify(value) : value)
      sets.push(`${column} = $${params.length}${isJson ? '::jsonb' : ''}`)
    }
    if (sets.length === 0) return true
    const res = await this.query(
      `UPDATE agent_versions SET ${sets.join(', ')}, updated_at = NOW()
       WHERE id = $1 AND status = 'draft'`,
      params,
      client
    )
    return (res.rowCount ?? 0) > 0
  }

  /** Conditional status change; returns false when the version was not in `from`. */
  public async transitionVersion(
    client: PoolClient,
    versionId: string,
    from: VersionStatus[],
    to: VersionStatus,
    actorUserId?: string
  ): Promise<boolean> {
    const res = await this.query(
      `UPDATE agent_versions
       SET status = $3::varchar,
           published_by = CASE WHEN $3::varchar = 'published' THEN $4::uuid ELSE published_by END,
           published_at = CASE WHEN $3::varchar = 'published' THEN NOW() ELSE published_at END,
           updated_at = NOW()
       WHERE id = $1 AND status = ANY($2::text[])`,
      [versionId, from, to, actorUserId ?? null],
      client
    )
    return (res.rowCount ?? 0) > 0
  }

  // -------------------------------------------------------------------------
  // Marketplace
  // -------------------------------------------------------------------------

  public async listMarketplace(q: MarketplaceQuery) {
    const params: unknown[] = []
    const where: string[] = [MARKETPLACE_SQL]
    const add = (sql: string, value: unknown) => {
      params.push(value)
      where.push(sql.replaceAll('?', `$${params.length}`))
    }
    if (q.search) {
      add(
        '(a.name ILIKE ? OR a.short_description ILIKE ? OR COALESCE(a.full_description, \'\') ILIKE ?)',
        `%${escapeLike(q.search)}%`
      )
    }
    if (q.category?.length) add('c.slug = ANY(?::text[])', q.category)
    if (q.tags?.length) add('a.tags && ?::text[]', q.tags)
    if (q.pricing) {
      const tierSql = `COALESCE(a.pricing_config->>'tier',
        CASE a.pricing_config->>'model' WHEN 'pay_per_use_c402' THEN 'c402' ELSE a.pricing_config->>'model' END,
        'free')`
      where.push(q.pricing === 'free' ? `${tierSql} = 'free'` : `${tierSql} <> 'free'`)
    }
    if (q.minRating !== undefined && q.minRating > 0) {
      add('(a.review_count > 0 AND a.rating_avg >= ?)', q.minRating)
    }

    // Every ordering ends with a.id so pages never overlap or skip rows. The
    // outer query sees the projected (text) counters, hence the casts.
    const order = {
      popular:
        'a.execution_count::bigint DESC, a.favorite_count DESC, a.review_count DESC, a.created_at DESC, a.id DESC',
      rating:
        'a.rating_avg::numeric DESC, a.review_count DESC, a.created_at DESC, a.id DESC',
      newest: 'a.created_at DESC, a.id DESC',
      name: 'LOWER(a.name) ASC, a.id ASC',
    }[q.sort]

    const whereSql = where.join(' AND ')
    const [countRes, rowsRes] = await Promise.all([
      this.query<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM agents a ${AGENT_JOINS} WHERE ${whereSql}`,
        params
      ),
      this.query<AgentRow>(
        `SELECT * FROM (SELECT ${AGENT_COLUMNS} FROM agents a ${AGENT_JOINS} WHERE ${whereSql}) a
         ORDER BY ${order}
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, q.limit, (q.page - 1) * q.limit]
      ),
    ])
    return { rows: rowsRes.rows, total: countRes.rows[0]?.total ?? 0 }
  }

  public async ratingDistribution(agentId: string) {
    const res = await this.query<{ rating: number; count: number }>(
      `SELECT rating, COUNT(*)::int AS count FROM agent_reviews WHERE agent_id = $1 GROUP BY rating`,
      [agentId]
    )
    return res.rows
  }

  /** Released versions (public changelog), newest first. */
  public async listReleasedVersions(agentId: string, limit: number) {
    const res = await this.query<{
      id: string
      version_number: string
      title: string | null
      changelog: string | null
      changelog_entries: { category: string; text: string }[]
      published_at: string
    }>(
      `SELECT id, version_number, title, changelog, changelog_entries, published_at
       FROM agent_versions
       WHERE agent_id = $1 AND published_at IS NOT NULL
       ORDER BY published_at DESC, id DESC
       LIMIT $2`,
      [agentId, limit]
    )
    return res.rows
  }

  // -------------------------------------------------------------------------
  // Reviews
  // -------------------------------------------------------------------------

  public async listReviews(agentId: string, page: number, limit: number, sort: string) {
    const order = {
      newest: 'r.created_at DESC, r.id DESC',
      highest: 'r.rating DESC, r.created_at DESC, r.id DESC',
      lowest: 'r.rating ASC, r.created_at DESC, r.id DESC',
    }[sort as 'newest' | 'highest' | 'lowest']
    const [countRes, rowsRes] = await Promise.all([
      this.query<{ total: number }>(
        'SELECT COUNT(*)::int AS total FROM agent_reviews WHERE agent_id = $1',
        [agentId]
      ),
      this.query<ReviewRow>(
        `SELECT r.id, r.agent_id, r.user_id, u.username AS author_username,
                COALESCE(p.full_name, u.username) AS author_full_name,
                r.rating, r.title, r.comment, r.created_at, r.updated_at
         FROM agent_reviews r
         JOIN users u ON u.id = r.user_id
         LEFT JOIN user_profiles p ON p.user_id = u.id
         WHERE r.agent_id = $1
         ORDER BY ${order}
         LIMIT $2 OFFSET $3`,
        [agentId, limit, (page - 1) * limit]
      ),
    ])
    return { rows: rowsRes.rows, total: countRes.rows[0]?.total ?? 0 }
  }

  public async findReview(agentId: string, reviewId: string, client?: PoolClient) {
    const res = await this.query<ReviewRow>(
      `SELECT r.id, r.agent_id, r.user_id, u.username AS author_username,
              COALESCE(p.full_name, u.username) AS author_full_name,
              r.rating, r.title, r.comment, r.created_at, r.updated_at
       FROM agent_reviews r
       JOIN users u ON u.id = r.user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE r.agent_id = $1 AND r.id = $2`,
      [agentId, reviewId],
      client
    )
    return res.rows[0] ?? null
  }

  /** Returns the new id, or null when the user already reviewed the agent. */
  public async insertReview(
    client: PoolClient,
    input: { agentId: string; userId: string; rating: number; title: string | null; comment: string | null }
  ): Promise<string | null> {
    const res = await this.query<{ id: string }>(
      `INSERT INTO agent_reviews (agent_id, user_id, rating, title, comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (agent_id, user_id) DO NOTHING
       RETURNING id`,
      [input.agentId, input.userId, input.rating, input.title, input.comment],
      client
    )
    return res.rows[0]?.id ?? null
  }

  /** Updates a review only if it belongs to `userId`. */
  public async updateOwnReview(
    client: PoolClient,
    reviewId: string,
    userId: string,
    patch: { rating?: number; title?: string | null; comment?: string | null }
  ): Promise<boolean> {
    const sets: string[] = []
    const params: unknown[] = [reviewId, userId]
    for (const key of ['rating', 'title', 'comment'] as const) {
      if (patch[key] === undefined) continue
      params.push(patch[key])
      sets.push(`${key} = $${params.length}`)
    }
    const res = await this.query(
      `UPDATE agent_reviews SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $1 AND user_id = $2`,
      params,
      client
    )
    return (res.rowCount ?? 0) > 0
  }

  public async deleteOwnReview(client: PoolClient, reviewId: string, userId: string): Promise<boolean> {
    const res = await this.query(
      'DELETE FROM agent_reviews WHERE id = $1 AND user_id = $2',
      [reviewId, userId],
      client
    )
    return (res.rowCount ?? 0) > 0
  }

  /** Recomputes the denormalised rating from the actual review rows. */
  public async recomputeRating(client: PoolClient, agentId: string): Promise<void> {
    await this.query(
      `UPDATE agents a
       SET rating_avg = COALESCE(r.avg_rating, 0), review_count = COALESCE(r.cnt, 0)
       FROM (
         SELECT ROUND(AVG(rating)::numeric, 2) AS avg_rating, COUNT(*)::int AS cnt
         FROM agent_reviews WHERE agent_id = $1
       ) r
       WHERE a.id = $1`,
      [agentId],
      client
    )
  }

  // -------------------------------------------------------------------------
  // Favourites
  // -------------------------------------------------------------------------

  public async addFavorite(agentId: string, userId: string): Promise<boolean> {
    const res = await this.query(
      `INSERT INTO agent_favorites (agent_id, user_id) VALUES ($1, $2)
       ON CONFLICT (agent_id, user_id) DO NOTHING`,
      [agentId, userId]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async removeFavorite(agentId: string, userId: string): Promise<boolean> {
    const res = await this.query(
      'DELETE FROM agent_favorites WHERE agent_id = $1 AND user_id = $2',
      [agentId, userId]
    )
    return (res.rowCount ?? 0) > 0
  }

  public async isFavorite(agentId: string, userId: string): Promise<boolean> {
    const res = await this.query(
      'SELECT 1 FROM agent_favorites WHERE agent_id = $1 AND user_id = $2',
      [agentId, userId]
    )
    return (res.rowCount ?? 0) > 0
  }

  /**
   * The user's favourites that are still visible to them: marketplace-eligible
   * agents, or published agents they can still reach through a workspace.
   */
  public async listFavorites(userId: string, page: number, limit: number) {
    const base = `WITH ${WS_ACCESS_CTE}
      SELECT %COLS% FROM agent_favorites fav
      JOIN agents a ON a.id = fav.agent_id
      ${AGENT_JOINS}
      LEFT JOIN ws_access wa ON wa.workspace_id = a.workspace_id
      WHERE fav.user_id = $1
        AND a.status = 'published'
        AND (
          (a.visibility IN ('public','unlisted') AND u.account_status = 'active')
          OR ${MANAGED_VISIBLE_SQL}
        )`
    const [countRes, rowsRes] = await Promise.all([
      this.query<{ total: number }>(base.replace('%COLS%', 'COUNT(*)::int AS total'), [userId]),
      this.query<AgentRow & { favorited_at: string }>(
        `${base.replace('%COLS%', `${AGENT_COLUMNS}, fav.created_at AS favorited_at`)}
         ORDER BY fav.created_at DESC, fav.id DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, (page - 1) * limit]
      ),
    ])
    return { rows: rowsRes.rows, total: countRes.rows[0]?.total ?? 0 }
  }
}

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`)
}

export const agentsRepository = new AgentsRepository()
