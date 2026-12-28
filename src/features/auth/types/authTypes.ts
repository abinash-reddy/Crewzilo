export type AuthRole = 'Owner' | 'Admin' | 'Developer' | 'Collaborator' | 'Viewer'

export interface AuthUser {
  id: string
  email: string
  username: string
  fullName: string
  title: string | null
  avatarUrl: string | null
  accountStatus: string
  emailVerified: boolean
  role: AuthRole
  permissions: string[]
  createdAt: string
}

export interface DevMailPreview {
  provider: 'dev-preview-mock'
  delivered: false
  to: string
  subject: string
  previewPath: string
  note: string
}

export interface AuthSessionPayload {
  accessToken: string
  user: AuthUser
  sessionId: string
}

export interface RegisterResponsePayload {
  user: AuthUser
  devMailPreview: DevMailPreview | null
}
