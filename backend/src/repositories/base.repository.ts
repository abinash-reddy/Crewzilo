import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg'
import { dbPool, withTransaction } from '../config/database.js'
import type { ListQueryOptions } from '../utils/pagination.js'

export interface ResourceDescriptor {
  module: string
  tablePlaceholder: string
  endpoints: string[]
}

/**
 * Base repository class providing PostgreSQL pool, parameterized query,
 * and transaction helpers for domain repositories.
 */
export class BaseRepository {
  protected readonly pool: Pool = dbPool
  public readonly descriptor: ResourceDescriptor

  constructor(descriptor: ResourceDescriptor) {
    this.descriptor = descriptor
  }

  protected async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
    client?: PoolClient
  ): Promise<QueryResult<T>> {
    const runner = client ?? this.pool
    return runner.query<T>(text, params)
  }

  protected async transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
    return withTransaction(work)
  }

  public async findAllScaffold(options: ListQueryOptions): Promise<{
    items: Record<string, unknown>[]
    total: number
    options: ListQueryOptions
  }> {
    return {
      items: [],
      total: 0,
      options,
    }
  }
}
