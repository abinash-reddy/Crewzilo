import { create } from 'zustand'
import {
  teamsApi,
  workspacesApi,
  type BackendTeam,
  type BackendTeamInvitation,
  type BackendTeamMember,
  type BackendWorkspace,
  type BackendWorkspaceMember,
  type InvitableRole,
  type MembershipStatus as BackendMembershipStatus,
  type TeamRole as BackendTeamRole,
} from '@/features/auth/api/userTeamWorkspaceApi'
import {
  INITIAL_INVITATIONS,
  INITIAL_TEAM_ACTIVITIES,
  INITIAL_TEAM_MEMBERS,
  INITIAL_TEAM_ROLES,
  INITIAL_TEAM_SETTINGS,
  INITIAL_WORKSPACES,
} from '@/features/team/data/mockTeamData'
import type {
  InvitationStatus,
  MemberStatus,
  TeamActionResult,
  TeamActivityRecord,
  TeamActivityType,
  TeamDataMode,
  TeamInvitation,
  TeamMember,
  TeamRoleDefinition,
  TeamSettingsState,
  TeamWorkspace,
} from '@/features/team/types/teamTypes'

const STORAGE_KEY = 'agentforge_team_v1'
const ACTIVE_TEAM_KEY = 'agentforge_active_team_id'
const INVITABLE_ROLES: InvitableRole[] = ['Admin', 'Developer', 'Collaborator', 'Viewer']
const isInvitableRole = (role: string): role is InvitableRole =>
  (INVITABLE_ROLES as string[]).includes(role)
const TEAM_ROLES: BackendTeamRole[] = ['Owner', ...INVITABLE_ROLES]
const isTeamRole = (role: string): role is BackendTeamRole =>
  (TEAM_ROLES as string[]).includes(role)

interface PersistedTeamState {
  members: TeamMember[]
  invitations: TeamInvitation[]
  workspaces: TeamWorkspace[]
  roles: TeamRoleDefinition[]
  activities: TeamActivityRecord[]
  settings: TeamSettingsState
}

function demoState(): PersistedTeamState {
  return {
    members: INITIAL_TEAM_MEMBERS,
    invitations: INITIAL_INVITATIONS,
    workspaces: INITIAL_WORKSPACES,
    roles: INITIAL_TEAM_ROLES,
    activities: INITIAL_TEAM_ACTIVITIES,
    settings: INITIAL_TEAM_SETTINGS,
  }
}

function loadDemo(): PersistedTeamState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedTeamState>
      if (
        Array.isArray(parsed.members) &&
        Array.isArray(parsed.invitations) &&
        Array.isArray(parsed.workspaces) &&
        Array.isArray(parsed.roles) &&
        Array.isArray(parsed.activities) &&
        parsed.settings
      ) {
        return parsed as PersistedTeamState
      }
    }
  } catch {
    // Fall back to the bundled demo data
  }
  return demoState()
}

// ---------------------------------------------------------------------------
// Backend -> UI mapping
// ---------------------------------------------------------------------------

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatRelative(iso: string | null | undefined): string {
  if (!iso) return '—'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const minutes = Math.round((Date.now() - then) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hr ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`
  return formatDate(iso)
}

function capitalize<T extends string>(value: string): T {
  return (value.charAt(0).toUpperCase() + value.slice(1)) as T
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

function mapMember(
  m: BackendTeamMember,
  workspaceNamesByUser: Map<string, string[]>
): TeamMember {
  return {
    id: m.id,
    userId: m.userId,
    name: m.fullName || m.username,
    email: m.email,
    role: m.role,
    status: capitalize<MemberStatus>(m.membershipStatus),
    joinedDate: formatDate(m.joinedAt),
    lastActive: formatRelative(m.lastActiveAt),
    workspaces: workspaceNamesByUser.get(m.userId) ?? [],
    sharedAgents: [],
    activitySummary: `@${m.username} · ${m.role} since ${formatDate(m.joinedAt)}`,
  }
}

function mapInvitation(
  inv: BackendTeamInvitation,
  workspaceNameById: Map<string, string>
): TeamInvitation {
  return {
    id: inv.id,
    name: inv.email.split('@')[0] ?? inv.email,
    email: inv.email,
    role: inv.role,
    workspace: (inv.workspaceId && workspaceNameById.get(inv.workspaceId)) || 'Team-wide',
    message: inv.message ?? '',
    status: capitalize<InvitationStatus>(inv.status),
    sentAt: formatDate(inv.createdAt),
    // Invite tokens are only ever delivered by email; never exposed in lists.
    demoLink: '',
  }
}

function mapWorkspace(
  ws: BackendWorkspace,
  wsMembers: BackendWorkspaceMember[],
  teamMembers: BackendTeamMember[]
): TeamWorkspace {
  const memberIdByUser = new Map(teamMembers.map((m) => [m.userId, m.id]))
  const owner = teamMembers.find((m) => m.userId === ws.ownerId)
  return {
    id: ws.id,
    name: ws.name,
    description: ws.description ?? '',
    owner: owner?.fullName ?? '—',
    memberIds: wsMembers
      .map((wm) => memberIdByUser.get(wm.userId) ?? wm.id)
      .filter(Boolean),
    sharedAgents: [],
    sharedWorkflows: [],
    lastUpdated: formatRelative(ws.createdAt),
  }
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

interface LiveState {
  mode: TeamDataMode
  teams: BackendTeam[]
  activeTeamId: string | null
  myRole: string | null
  syncing: boolean
  syncError: string | null
}

interface TeamStore extends PersistedTeamState, LiveState {
  /** Load the signed-in user's real team data from the API. */
  loadLive: () => Promise<void>
  /** Switch back to local demo data (e.g. after sign-out). */
  switchToDemoData: () => void
  selectTeam: (teamId: string) => Promise<void>
  createTeam: (name: string, description?: string) => Promise<TeamActionResult>

  inviteMember: (input: {
    name: string
    email: string
    role: string
    workspace: string
    message: string
  }) => Promise<TeamActionResult>
  updateMember: (
    id: string,
    patch: Partial<Pick<TeamMember, 'name' | 'email' | 'role' | 'status'>>
  ) => Promise<TeamActionResult>
  removeMember: (id: string) => Promise<TeamActionResult>
  resendInvitation: (id: string) => Promise<TeamActionResult>
  cancelInvitation: (id: string) => Promise<TeamActionResult>
  changeInvitationRole: (id: string, role: string) => Promise<TeamActionResult>
  upsertWorkspace: (
    ws: Omit<TeamWorkspace, 'id' | 'lastUpdated'>,
    existingId?: string
  ) => Promise<TeamActionResult>
  deleteWorkspace: (id: string) => Promise<TeamActionResult>
  toggleWorkspaceResource: (
    wsId: string,
    kind: 'agent' | 'workflow',
    name: string
  ) => Promise<TeamActionResult>
  toggleRolePermission: (roleId: string, permission: string) => void
  createCustomRole: (name: string, description: string, permissions: string[]) => void
  duplicateRole: (id: string) => void
  deleteCustomRole: (id: string) => void
  saveSettings: (settings: TeamSettingsState) => Promise<TeamActionResult>
  resetSettings: () => void
}

const ok = (message: string): TeamActionResult => ({ ok: true, message })
const fail = (message: string): TeamActionResult => ({ ok: false, message })

export const useTeamStore = create<TeamStore>((set, get) => {
  /** Apply a partial update; persist to localStorage only for demo data. */
  const commit = (patch: Partial<PersistedTeamState>) => {
    set(patch)
    const s = get()
    if (s.mode !== 'demo') return
    const snapshot: PersistedTeamState = {
      members: s.members,
      invitations: s.invitations,
      workspaces: s.workspaces,
      roles: s.roles,
      activities: s.activities,
      settings: s.settings,
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
    } catch {
      // Ignore storage quota errors
    }
  }

  const logActivity = (
    type: TeamActivityType,
    target: string,
    details: string,
    workspace = '—'
  ) => {
    const s = get()
    const record: TeamActivityRecord = {
      id: `tact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      actor: s.mode === 'live' ? 'You' : 'Abhinav Reddy',
      target,
      workspace,
      timestamp: 'Just now',
      details,
    }
    commit({ activities: [record, ...s.activities].slice(0, 100) })
  }

  /** Run a live mutation, then reload so the UI reflects server truth. */
  const liveAction = async (
    work: () => Promise<string>,
    fallback: string
  ): Promise<TeamActionResult> => {
    try {
      const message = await work()
      await get().loadLive()
      return ok(message)
    } catch (err) {
      return fail(errorMessage(err, fallback))
    }
  }

  const loadTeamData = async (team: BackendTeam) => {
    const [members, workspaces, invitations] = await Promise.all([
      teamsApi.listMembers(team.id).then((r) => r.items),
      workspacesApi.listWorkspaces({ teamId: team.id }).then((r) => r.items),
      // Only Owners/Admins may list invitations; others just see none.
      teamsApi
        .listInvitations(team.id)
        .then((r) => r.invitations)
        .catch(() => [] as BackendTeamInvitation[]),
    ])

    const wsMembers = await Promise.all(
      workspaces.map((ws) =>
        workspacesApi
          .listMembers(ws.id)
          .then((r) => r.members)
          .catch(() => [] as BackendWorkspaceMember[])
      )
    )

    const workspaceNamesByUser = new Map<string, string[]>()
    workspaces.forEach((ws, i) => {
      for (const wm of wsMembers[i] ?? []) {
        const list = workspaceNamesByUser.get(wm.userId) ?? []
        list.push(ws.name)
        workspaceNamesByUser.set(wm.userId, list)
      }
    })
    const workspaceNameById = new Map(workspaces.map((w) => [w.id, w.name]))

    set((s) => ({
      members: members.map((m) => mapMember(m, workspaceNamesByUser)),
      invitations: invitations.map((inv) => mapInvitation(inv, workspaceNameById)),
      workspaces: workspaces.map((ws, i) => mapWorkspace(ws, wsMembers[i] ?? [], members)),
      settings: {
        ...s.settings,
        teamName: team.name,
        teamDescription: team.description ?? '',
        defaultWorkspace: workspaces[0]?.name ?? s.settings.defaultWorkspace,
      },
    }))
  }

  const findMember = (id: string) => get().members.find((m) => m.id === id)

  return {
    ...loadDemo(),
    mode: 'demo',
    teams: [],
    activeTeamId: null,
    myRole: null,
    syncing: false,
    syncError: null,

    loadLive: async () => {
      const wasLive = get().mode === 'live'
      set({ syncing: true, syncError: null })
      try {
        const teams = (await teamsApi.listTeams()).items
        const preferred = get().activeTeamId ?? localStorage.getItem(ACTIVE_TEAM_KEY)
        const active = teams.find((t) => t.id === preferred) ?? teams[0] ?? null

        set({
          mode: 'live',
          teams,
          activeTeamId: active?.id ?? null,
          myRole: active?.myRole ?? null,
          // Demo activity must not leak into a real team's feed.
          ...(wasLive ? {} : { activities: [] }),
        })

        if (!active) {
          set({ members: [], invitations: [], workspaces: [], syncing: false })
          return
        }

        localStorage.setItem(ACTIVE_TEAM_KEY, active.id)
        await loadTeamData(active)
        set({ syncing: false })
      } catch (err) {
        set({ syncing: false, syncError: errorMessage(err, 'Could not load team data') })
      }
    },

    switchToDemoData: () => {
      set({
        ...loadDemo(),
        mode: 'demo',
        teams: [],
        activeTeamId: null,
        myRole: null,
        syncing: false,
        syncError: null,
      })
    },

    selectTeam: async (teamId) => {
      set({ activeTeamId: teamId })
      localStorage.setItem(ACTIVE_TEAM_KEY, teamId)
      await get().loadLive()
    },

    createTeam: async (name, description) => {
      try {
        const { team } = await teamsApi.createTeam({
          name: name.trim(),
          ...(description?.trim() ? { description: description.trim() } : {}),
        })
        set({ activeTeamId: team.id })
        localStorage.setItem(ACTIVE_TEAM_KEY, team.id)
        await get().loadLive()
        logActivity('Workspace created', team.name, `Created team "${team.name}".`)
        return ok(`Created team "${team.name}".`)
      } catch (err) {
        return fail(errorMessage(err, 'Could not create team'))
      }
    },

    inviteMember: async ({ name, email, role, workspace, message }) => {
      const s = get()
      if (s.mode === 'live') {
        const teamId = s.activeTeamId
        if (!teamId) return fail('Create a team before inviting members.')
        if (!isInvitableRole(role)) {
          return fail(`Invitations can grant ${INVITABLE_ROLES.join(', ')} roles only.`)
        }
        const workspaceId = s.workspaces.find((w) => w.name === workspace)?.id
        return liveAction(async () => {
          const res = await teamsApi.createInvitation(teamId, {
            email,
            role,
            ...(workspaceId ? { workspaceId } : {}),
            ...(message ? { message } : {}),
          })
          logActivity('Member invited', email, `${email} was invited as ${role}.`, workspace)
          if (!res.devMailPreview) return `Invitation sent to ${email}.`
          // Development only: the backend returns the preview link because no
          // mail provider is configured. Nothing was emailed.
          const origin = typeof window !== 'undefined' ? window.location.origin : ''
          return `Invitation created for ${email}. No mail provider is configured, so no email was sent. Dev preview link for the invitee: ${origin}${res.devMailPreview.previewPath}`
        }, 'Could not send invitation')
      }

      const newInv: TeamInvitation = {
        id: `INV-${504 + s.invitations.length}`,
        name,
        email,
        role,
        workspace,
        message,
        status: 'Pending',
        sentAt: formatDate(new Date().toISOString()),
        demoLink: `https://example.invalid/invite/demo-${Date.now().toString().slice(-4)}`,
      }
      const newMember: TeamMember = {
        id: `mem-${Date.now()}`,
        name,
        email,
        role,
        status: 'Pending',
        joinedDate: formatDate(new Date().toISOString()),
        lastActive: '—',
        workspaces: [workspace],
        sharedAgents: [],
        activitySummary: `Invited to ${workspace} (Demo).`,
      }
      commit({
        invitations: [newInv, ...s.invitations],
        members: [newMember, ...s.members],
      })
      logActivity('Member invited', name, `${name} (${email}) was invited as ${role} (Demo).`, workspace)
      return ok(`Simulated invitation sent to ${name} (${email}). No real email was sent.`)
    },

    updateMember: async (id, patch) => {
      const s = get()
      const target = findMember(id)
      if (!target) return fail('Member not found.')

      if (s.mode === 'live') {
        const teamId = s.activeTeamId
        if (!teamId) return fail('No active team.')
        const body: { role?: BackendTeamRole; membershipStatus?: BackendMembershipStatus } = {}
        if (patch.role && patch.role !== target.role) {
          if (!isTeamRole(patch.role)) return fail(`Unknown role "${patch.role}".`)
          body.role = patch.role
        }
        if (patch.status && patch.status !== target.status) {
          body.membershipStatus = patch.status.toLowerCase() as BackendMembershipStatus
        }
        const nameChanged = Boolean(patch.name && patch.name !== target.name)
        if (!body.role && !body.membershipStatus) {
          return nameChanged
            ? fail('Members edit their own display name from Settings.')
            : ok('No changes to save.')
        }
        return liveAction(async () => {
          await teamsApi.updateMember(teamId, id, body)
          if (body.role) {
            logActivity('Role changed', target.name, `${target.name} is now ${body.role}.`)
          }
          const note = nameChanged ? ' (Display names are edited by each member in Settings.)' : ''
          return `Updated ${target.name}.${note}`
        }, 'Could not update member')
      }

      const ownerCount = s.members.filter((m) => m.role === 'Owner').length
      if (target.role === 'Owner' && patch.role && patch.role !== 'Owner' && ownerCount <= 1) {
        return fail('Cannot demote the final Owner.')
      }
      commit({ members: s.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
      return ok(`Updated ${target.name} (Demo).`)
    },

    removeMember: async (id) => {
      const s = get()
      const target = findMember(id)
      if (!target) return fail('Member not found.')

      if (s.mode === 'live') {
        const teamId = s.activeTeamId
        if (!teamId) return fail('No active team.')
        return liveAction(async () => {
          await teamsApi.removeMember(teamId, id)
          return `Removed ${target.name} from the team.`
        }, 'Could not remove member')
      }

      const ownerCount = s.members.filter((m) => m.role === 'Owner').length
      if (target.role === 'Owner' && ownerCount <= 1) {
        return fail('Cannot remove the final Owner.')
      }
      commit({ members: s.members.filter((m) => m.id !== id) })
      return ok(`Removed ${target.name} (Demo).`)
    },

    resendInvitation: async (id) => {
      const s = get()
      const inv = s.invitations.find((i) => i.id === id)
      if (!inv) return fail('Invitation not found.')
      if (s.mode === 'live') {
        return liveAction(async () => {
          await teamsApi.resendInvitation(id)
          return `Invitation to ${inv.email} resent with a fresh link.`
        }, 'Could not resend invitation')
      }
      commit({
        invitations: s.invitations.map((i) =>
          i.id === id ? { ...i, status: 'Pending' as const, sentAt: `${formatDate(new Date().toISOString())} (Resent)` } : i
        ),
      })
      return ok(`Resent demo invite ${id}.`)
    },

    cancelInvitation: async (id) => {
      const s = get()
      const inv = s.invitations.find((i) => i.id === id)
      if (!inv) return fail('Invitation not found.')
      if (s.mode === 'live') {
        return liveAction(async () => {
          await teamsApi.cancelInvitation(id)
          return `Cancelled the invitation to ${inv.email}.`
        }, 'Could not cancel invitation')
      }
      commit({
        invitations: s.invitations.map((i) =>
          i.id === id ? { ...i, status: 'Cancelled' as const } : i
        ),
      })
      return ok(`Cancelled demo invite ${id}.`)
    },

    changeInvitationRole: async (id, role) => {
      const s = get()
      if (s.mode === 'live') {
        return fail("An invitation's role can't be changed after it is sent. Cancel it and invite again.")
      }
      commit({
        invitations: s.invitations.map((i) => (i.id === id ? { ...i, role } : i)),
      })
      return ok(`Invitation ${id} now grants ${role} (Demo).`)
    },

    upsertWorkspace: async (wsInput, existingId) => {
      const s = get()
      if (s.mode === 'live') {
        const teamId = s.activeTeamId
        if (!teamId) return fail('Create a team before adding workspaces.')
        return liveAction(async () => {
          if (existingId) {
            await workspacesApi.updateWorkspace(existingId, {
              name: wsInput.name,
              description: wsInput.description,
            })
            return `Updated workspace "${wsInput.name}".`
          }
          await workspacesApi.createWorkspace({
            teamId,
            name: wsInput.name,
            description: wsInput.description,
          })
          logActivity('Workspace created', wsInput.name, `Created workspace "${wsInput.name}".`, wsInput.name)
          return `Created workspace "${wsInput.name}".`
        }, 'Could not save workspace')
      }

      const nextWs = existingId
        ? s.workspaces.map((w) =>
            w.id === existingId ? { ...w, ...wsInput, lastUpdated: 'Just now' } : w
          )
        : [...s.workspaces, { ...wsInput, id: `ws-${Date.now()}`, lastUpdated: 'Just now' }]
      commit({ workspaces: nextWs })
      return ok(
        existingId
          ? `Updated workspace "${wsInput.name}" (Demo).`
          : `Created workspace "${wsInput.name}" (Demo).`
      )
    },

    deleteWorkspace: async (id) => {
      const s = get()
      const ws = s.workspaces.find((w) => w.id === id)
      if (!ws) return fail('Workspace not found.')
      if (s.mode === 'live') {
        return liveAction(async () => {
          await workspacesApi.deleteWorkspace(id)
          return `Deleted workspace "${ws.name}".`
        }, 'Could not delete workspace')
      }
      commit({ workspaces: s.workspaces.filter((w) => w.id !== id) })
      return ok(`Deleted workspace "${ws.name}" (Demo).`)
    },

    toggleWorkspaceResource: async (wsId, kind, name) => {
      const s = get()
      if (s.mode === 'live') {
        return fail('Sharing agents and workflows into a workspace is not available from the API yet.')
      }
      const nextWs = s.workspaces.map((w) => {
        if (w.id !== wsId) return w
        if (kind === 'agent') {
          const has = w.sharedAgents.includes(name)
          return {
            ...w,
            sharedAgents: has ? w.sharedAgents.filter((a) => a !== name) : [...w.sharedAgents, name],
          }
        }
        const has = w.sharedWorkflows.includes(name)
        return {
          ...w,
          sharedWorkflows: has
            ? w.sharedWorkflows.filter((wf) => wf !== name)
            : [...w.sharedWorkflows, name],
        }
      })
      commit({ workspaces: nextWs })
      return ok(`Updated shared ${kind}s (Demo).`)
    },

    toggleRolePermission: (roleId, permission) => {
      const s = get()
      commit({
        roles: s.roles.map((r) => {
          if (r.id !== roleId || r.name === 'Owner') return r
          const has = r.permissions.includes(permission)
          return {
            ...r,
            permissions: has
              ? r.permissions.filter((p) => p !== permission)
              : [...r.permissions, permission],
          }
        }),
      })
    },

    createCustomRole: (name, description, permissions) => {
      const s = get()
      commit({
        roles: [
          ...s.roles,
          { id: `trole-${Date.now()}`, name, description, isBuiltIn: false, permissions },
        ],
      })
    },

    duplicateRole: (id) => {
      const s = get()
      const target = s.roles.find((r) => r.id === id)
      if (!target) return
      commit({
        roles: [
          ...s.roles,
          {
            ...target,
            id: `trole-${Date.now()}`,
            name: `${target.name} Copy`,
            isBuiltIn: false,
            permissions: [...target.permissions],
          },
        ],
      })
    },

    deleteCustomRole: (id) => {
      const s = get()
      commit({ roles: s.roles.filter((r) => r.id !== id || r.isBuiltIn) })
    },

    saveSettings: async (settings) => {
      const s = get()
      if (s.mode === 'live' && s.activeTeamId) {
        const patch: { name?: string; description?: string } = {}
        if (settings.teamName.trim() !== s.settings.teamName) patch.name = settings.teamName.trim()
        if (settings.teamDescription.trim() !== s.settings.teamDescription) {
          patch.description = settings.teamDescription.trim()
        }
        try {
          if (patch.name !== undefined || patch.description !== undefined) {
            await teamsApi.updateTeam(s.activeTeamId, patch)
          }
          commit({ settings })
          await get().loadLive()
          return ok('Team settings saved. Name and description are stored on the server; other preferences apply to this browser session.')
        } catch (err) {
          return fail(errorMessage(err, 'Could not save team settings'))
        }
      }
      commit({ settings })
      return ok('Team settings saved (Demo).')
    },

    resetSettings: () => {
      commit({ settings: INITIAL_TEAM_SETTINGS })
    },
  }
})
