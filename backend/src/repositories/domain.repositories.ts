import { BaseRepository } from './base.repository.js'

export interface UserRow {
  id: string
  email: string
  username: string
  account_status: string
  email_verified: boolean
  created_at: string
}

export interface AgentRow {
  id: string
  owner_id: string
  name: string
  slug: string
  status: string
  visibility: string
  created_at: string
}

export class UsersRepository extends BaseRepository {
  constructor() {
    super({
      module: 'users',
      tablePlaceholder: 'users',
      endpoints: ['GET /api/v1/users', 'GET /api/v1/users/:id'],
    })
  }

  public async findByEmail(email: string): Promise<UserRow | null> {
    const res = await this.query<UserRow>(
      `SELECT id, email, username, account_status, email_verified, created_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [email]
    )
    return res.rows[0] ?? null
  }
}

export class AgentsRepository extends BaseRepository {
  constructor() {
    super({
      module: 'agents',
      tablePlaceholder: 'agents',
      endpoints: ['GET /api/v1/agents', 'GET /api/v1/agents/:id'],
    })
  }

  public async listPublished(limit = 20, offset = 0): Promise<AgentRow[]> {
    const res = await this.query<AgentRow>(
      `SELECT id, owner_id, name, slug, status, visibility, created_at
       FROM agents
       WHERE status = 'published' AND visibility = 'public'
       ORDER BY created_at DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    )
    return res.rows
  }
}

export const usersRepository = new UsersRepository()
export const agentsRepository = new AgentsRepository()
