export type TeamTabId =
  | 'overview'
  | 'members'
  | 'invitations'
  | 'workspaces'
  | 'roles'
  | 'activity'
  | 'settings'

export type MemberStatus = 'Active' | 'Pending' | 'Suspended'

export type InvitationStatus =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Expired'
  | 'Cancelled'

export type TeamActivityType =
  | 'Agent created'
  | 'Agent shared'
  | 'Workflow edited'
  | 'Workflow shared'
  | 'Member invited'
  | 'Member joined'
  | 'Role changed'
  | 'Deployment completed'
  | 'Workspace created'
  | 'Comment added'

export interface TeamMember {
  id: string
  /** Backend user id (live mode only). */
  userId?: string
  name: string
  email: string
  role: string
  status: MemberStatus
  joinedDate: string
  lastActive: string
  workspaces: string[]
  sharedAgents: string[]
  activitySummary: string
}

export interface TeamInvitation {
  id: string
  name: string
  email: string
  role: string
  workspace: string
  message: string
  status: InvitationStatus
  sentAt: string
  demoLink: string
}

export interface TeamWorkspace {
  id: string
  name: string
  description: string
  owner: string
  memberIds: string[]
  sharedAgents: string[]
  sharedWorkflows: string[]
  lastUpdated: string
}

export interface TeamRoleDefinition {
  id: string
  name: string
  description: string
  isBuiltIn: boolean
  permissions: string[]
}

export interface TeamActivityRecord {
  id: string
  type: TeamActivityType
  actor: string
  target: string
  workspace: string
  timestamp: string
  details: string
}

export interface TeamSettingsState {
  teamName: string
  teamDescription: string
  defaultWorkspace: string
  timezone: string
  defaultMemberRole: string
  allowInvitations: boolean
  requireOwnerApproval: boolean
  defaultWorkspaceAccess: string
  notifications: {
    activity: boolean
    sharedAgent: boolean
    workflowUpdate: boolean
    invitation: boolean
  }
}

/** Where the Team Management data comes from. */
export type TeamDataMode = 'demo' | 'live'

/** Outcome of a team action, suitable for a feedback toast. */
export interface TeamActionResult {
  ok: boolean
  message: string
}
