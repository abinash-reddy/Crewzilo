import type { SafeUserView } from '../modules/auth/auth.repository.js'

export type RoleName = 'Owner' | 'Admin' | 'Developer' | 'Collaborator' | 'Viewer'

export interface AuthenticatedUser {
  id: string
  email: string
  role: RoleName
  permissions: string[]
  sessionId: string
  emailVerified: boolean
  accountStatus: string
  profile: SafeUserView
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  sortBy: string
  sortOrder: 'asc' | 'desc'
}

export interface ApiSuccessResponse<T> {
  success: true
  message?: string
  data: T
  meta?: PaginationMeta
  timestamp: string
}

export interface ApiErrorResponse {
  success: false
  error: {
    code: string
    message: string
    details?: unknown
  }
  timestamp: string
}
