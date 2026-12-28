import { BaseRepository } from '../repositories/base.repository.js'
import { buildPaginationMeta, type ListQueryOptions } from '../utils/pagination.js'

/**
 * Base service class coordinating domain logic and repository calls.
 */
export class BaseService {
  protected readonly repository: BaseRepository

  constructor(repository: BaseRepository) {
    this.repository = repository
  }

  public getModuleSummary() {
    return {
      module: this.repository.descriptor.module,
      status: 'architecture-scaffold',
      endpoints: this.repository.descriptor.endpoints,
      note: 'Business logic and database persistence will be implemented in subsequent backend steps.',
    }
  }

  public async listScaffold(options: ListQueryOptions) {
    const result = await this.repository.findAllScaffold(options)
    return {
      items: result.items,
      meta: buildPaginationMeta(options, result.total),
    }
  }
}
