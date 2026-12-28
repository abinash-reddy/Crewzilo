import type { PaginationMeta } from '../types/api.types.js'

export interface ListQueryOptions {
  page: number
  limit: number
  sortBy: string
  sortOrder: 'asc' | 'desc'
  search?: string
  status?: string
}

export function buildPaginationMeta(
  options: ListQueryOptions,
  total: number
): PaginationMeta {
  return {
    page: options.page,
    limit: options.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / options.limit)),
    sortBy: options.sortBy,
    sortOrder: options.sortOrder,
  }
}
