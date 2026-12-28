/**
 * Typed client for the Users, Teams, Invitations and Workspaces APIs.
 * One method per usable backend route (the always-refused direct
 * `POST /teams/:teamId/members` is deliberately omitted); shapes mirror the controllers
 * in backend/src/modules/{users,teams,workspaces}.
 */
import {
  authorizedPaginatedRequest,
  authorizedRequest,
  toQuery,
  type Paginated,
} from '@/features/auth/api/authorizedRequest'
import type { DevMailPreview } from '@/features/auth/types/authTypes'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TeamRole = 'Owner' | 'Admin' | 'Developer' | 'Collaborator' | 'Viewer'
export type InvitableRole = Exclude<TeamRole, 'Owner'>
export type AccountStatus = 'active' | 'pending' | 'suspended' | 'deactivated'
export type MembershipStatus = 'active' | 'pending' | 'suspended'
export type InvitationStatus = 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
export type SortOrder = 'asc' | 'desc'

export interface BackendUserProfile {
  id: string
  email: string
  username: string
  accountStatus: AccountStatus | string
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

/** Fields accepted by PATCH /users/me (see updateMeBodySchema). */
export interface UpdateMeInput {
  fullName?: string
  username?: string
  email?: string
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

export interface UpdateMeResult {
  user: BackendUserProfile
  /** Present when the email changed: the new address must be verified. */
  emailVerification: { required: true; devMailPreview: DevMailPreview | null } | null
}

export interface AdminUpdateUserInput {
  accountStatus?: AccountStatus
  fullName?: string
  title?: string
}

export interface UserActivity {
  /**
   * 'self': all of your own activity. 'managedTeams': another user's activity,
   * where every figure below covers only the teams you own or administer.
   */
  scope: 'self' | 'managedTeams'
  teamCount: number
  executionCount: number
  recentEvents: {
    id: string
    action: string
    resourceType: string
    resourceId: string | null
    createdAt: string
  }[]
}

export interface BackendTeam {
  id: string
  name: string
  slug: string
  description: string | null
  ownerId: string
  memberCount: number
  workspaceCount: number
  myRole?: TeamRole
  createdAt: string
  updatedAt: string
}

export interface BackendTeamMember {
  id: string
  teamId: string
  userId: string
  fullName: string
  email: string
  username: string
  role: TeamRole
  membershipStatus: MembershipStatus
  joinedAt: string
  lastActiveAt: string | null
}

export interface BackendTeamInvitation {
  id: string
  teamId: string
  teamName?: string
  invitedByUserId: string | null
  email: string
  role: InvitableRole
  workspaceId: string | null
  status: InvitationStatus
  message: string | null
  expiresAt: string
  acceptedAt: string | null
  createdAt: string
}

export interface BackendWorkspace {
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

export interface BackendWorkspaceMember {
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

export interface ListParams {
  page?: number
  limit?: number
  search?: string
  sortOrder?: SortOrder
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
})

// ---------------------------------------------------------------------------
// Users  (/users)
// ---------------------------------------------------------------------------

export const usersApi = {
  /** GET /users — users in teams you own or administer (requires team:manage). */
  listUsers(
    params: ListParams & {
      status?: AccountStatus
      sortBy?: 'createdAt' | 'username' | 'email' | 'fullName'
    } = {}
  ): Promise<Paginated<BackendUserProfile>> {
    return authorizedPaginatedRequest<BackendUserProfile>(`/users${toQuery({ ...params })}`)
  },
  /** GET /users/me */
  getMe() {
    return authorizedRequest<{ user: BackendUserProfile }>('/users/me')
  },
  /** PATCH /users/me */
  updateMe(patch: UpdateMeInput) {
    return authorizedRequest<UpdateMeResult>('/users/me', json('PATCH', patch))
  },
  /** GET /users/:id — yourself, or a member of a team you manage. */
  getUser(userId: string) {
    return authorizedRequest<{ user: BackendUserProfile }>(`/users/${userId}`)
  },
  /** PATCH /users/:id — only for members ranked below you in a team you manage. */
  adminUpdateUser(userId: string, patch: AdminUpdateUserInput) {
    return authorizedRequest<{ user: BackendUserProfile }>(`/users/${userId}`, json('PATCH', patch))
  },
  /** GET /users/:id/activity */
  getActivity(userId: string) {
    return authorizedRequest<{ activity: UserActivity }>(`/users/${userId}/activity`)
  },
}

// ---------------------------------------------------------------------------
// Teams  (/teams, /invitations)
// ---------------------------------------------------------------------------

export const teamsApi = {
  /** POST /teams — you become the Owner. */
  createTeam(input: { name: string; description?: string }) {
    return authorizedRequest<{ team: BackendTeam }>('/teams', json('POST', input))
  },
  /** GET /teams — teams you actively belong to. */
  listTeams(params: ListParams = {}): Promise<Paginated<BackendTeam>> {
    return authorizedPaginatedRequest<BackendTeam>(`/teams${toQuery({ limit: 100, ...params })}`)
  },
  /** GET /teams/:teamId */
  getTeam(teamId: string) {
    return authorizedRequest<{ team: BackendTeam }>(`/teams/${teamId}`)
  },
  /** PATCH /teams/:teamId (Owner/Admin) */
  updateTeam(teamId: string, patch: { name?: string; description?: string }) {
    return authorizedRequest<{ team: BackendTeam }>(`/teams/${teamId}`, json('PATCH', patch))
  },
  /** DELETE /teams/:teamId (Owner only; refused if audit/financial history exists) */
  deleteTeam(teamId: string) {
    return authorizedRequest<{ deleted: boolean }>(`/teams/${teamId}`, json('DELETE'))
  },

  /** GET /teams/:teamId/members */
  listMembers(
    teamId: string,
    params: ListParams & { role?: TeamRole; status?: MembershipStatus } = {}
  ): Promise<Paginated<BackendTeamMember>> {
    return authorizedPaginatedRequest<BackendTeamMember>(
      `/teams/${teamId}/members${toQuery({ limit: 100, ...params })}`
    )
  },
  // No addMember: POST /teams/:teamId/members always answers 403
  // INVITATION_REQUIRED. Members join only by accepting an invitation, so use
  // createInvitation + acceptInvitation.
  /** PATCH /teams/:teamId/members/:memberId (Owner/Admin) */
  updateMember(
    teamId: string,
    memberId: string,
    patch: { role?: TeamRole; membershipStatus?: MembershipStatus }
  ) {
    return authorizedRequest<{ member: BackendTeamMember }>(
      `/teams/${teamId}/members/${memberId}`,
      json('PATCH', patch)
    )
  },
  /** DELETE /teams/:teamId/members/:memberId (Owner/Admin) */
  removeMember(teamId: string, memberId: string) {
    return authorizedRequest<{ removed: boolean }>(
      `/teams/${teamId}/members/${memberId}`,
      json('DELETE')
    )
  },

  /** GET /teams/:teamId/invitations (Owner/Admin) */
  listInvitations(teamId: string) {
    return authorizedRequest<{ invitations: BackendTeamInvitation[] }>(
      `/teams/${teamId}/invitations`
    )
  },
  /** POST /teams/:teamId/invitations (Owner/Admin) */
  createInvitation(
    teamId: string,
    input: { email: string; role?: InvitableRole; workspaceId?: string; message?: string }
  ) {
    return authorizedRequest<{
      invitation: BackendTeamInvitation
      devMailPreview: DevMailPreview | null
    }>(`/teams/${teamId}/invitations`, json('POST', input))
  },
  /** POST /invitations/:id/accept — recipient only, verified email required. */
  acceptInvitation(invitationId: string, token: string) {
    return authorizedRequest<{ teamId: string; role: InvitableRole }>(
      `/invitations/${invitationId}/accept`,
      json('POST', { token })
    )
  },
  /** POST /invitations/:id/reject — recipient only, verified email required. */
  rejectInvitation(invitationId: string, token: string) {
    return authorizedRequest<{ rejected: boolean }>(
      `/invitations/${invitationId}/reject`,
      json('POST', { token })
    )
  },
  /** POST /invitations/:id/resend (Owner/Admin; pending or expired only) */
  resendInvitation(invitationId: string) {
    return authorizedRequest<{ invitationId: string; devMailPreview: DevMailPreview | null }>(
      `/invitations/${invitationId}/resend`,
      json('POST')
    )
  },
  /** DELETE /invitations/:id (Owner/Admin; pending only) */
  cancelInvitation(invitationId: string) {
    return authorizedRequest<{ cancelled: boolean }>(`/invitations/${invitationId}`, json('DELETE'))
  },
}

// ---------------------------------------------------------------------------
// Workspaces  (/workspaces)
// ---------------------------------------------------------------------------

export const workspacesApi = {
  /** POST /workspaces (team Owner/Admin/Developer) */
  createWorkspace(input: { teamId: string; name: string; description?: string }) {
    return authorizedRequest<{ workspace: BackendWorkspace }>('/workspaces', json('POST', input))
  },
  /** GET /workspaces — workspaces you can access, optionally for one team. */
  listWorkspaces(
    params: ListParams & { teamId?: string } = {}
  ): Promise<Paginated<BackendWorkspace>> {
    return authorizedPaginatedRequest<BackendWorkspace>(
      `/workspaces${toQuery({ limit: 100, ...params })}`
    )
  },
  /** GET /workspaces/:workspaceId */
  getWorkspace(workspaceId: string) {
    return authorizedRequest<{ workspace: BackendWorkspace }>(`/workspaces/${workspaceId}`)
  },
  /** PATCH /workspaces/:workspaceId (workspace Owner/Admin) */
  updateWorkspace(
    workspaceId: string,
    patch: { name?: string; description?: string; setAsDefault?: boolean }
  ) {
    return authorizedRequest<{ workspace: BackendWorkspace }>(
      `/workspaces/${workspaceId}`,
      json('PATCH', patch)
    )
  },
  /** DELETE /workspaces/:workspaceId (refused while agents/workflows are assigned) */
  deleteWorkspace(workspaceId: string) {
    return authorizedRequest<{ deleted: boolean }>(`/workspaces/${workspaceId}`, json('DELETE'))
  },

  /** GET /workspaces/:workspaceId/members */
  listMembers(workspaceId: string) {
    return authorizedRequest<{ members: BackendWorkspaceMember[] }>(
      `/workspaces/${workspaceId}/members`
    )
  },
  /** POST /workspaces/:workspaceId/members — user must be an active team member. */
  assignMember(workspaceId: string, input: { userId: string; role?: TeamRole }) {
    return authorizedRequest<{ member: BackendWorkspaceMember }>(
      `/workspaces/${workspaceId}/members`,
      json('POST', input)
    )
  },
  /** PATCH /workspaces/:workspaceId/members/:memberId */
  updateMember(workspaceId: string, memberId: string, role: TeamRole) {
    return authorizedRequest<{ member: BackendWorkspaceMember }>(
      `/workspaces/${workspaceId}/members/${memberId}`,
      json('PATCH', { role })
    )
  },
  /** DELETE /workspaces/:workspaceId/members/:memberId */
  removeMember(workspaceId: string, memberId: string) {
    return authorizedRequest<{ removed: boolean }>(
      `/workspaces/${workspaceId}/members/${memberId}`,
      json('DELETE')
    )
  },
}
