import { create } from 'zustand'
import { ApiError } from '@/features/auth/api/authorizedRequest'
import {
  teamsApi,
  usersApi,
  type BackendUserProfile,
  type TeamRole,
} from '@/features/auth/api/userTeamWorkspaceApi'
import {
  INITIAL_DEMO_CUSTOMERS,
  INITIAL_DEMO_USERS,
  INITIAL_USER_PREFERENCES,
  INITIAL_USER_ROLES,
} from '@/features/users/data/mockUserManagementData'
import type {
  DemoCustomerRecord,
  DemoUserRecord,
  UserAccountType,
  UserActionResult,
  UserDataMode,
  UserManagementPreferences,
  UserRoleItem,
  UserStatus,
} from '@/features/users/types/userManagementTypes'

const STORAGE_KEY = 'agentforge_users_v1'

interface PersistedUserState {
  users: DemoUserRecord[]
  customers: DemoCustomerRecord[]
  roles: UserRoleItem[]
  preferences: UserManagementPreferences
}

function loadInitial(): PersistedUserState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedUserState>
      if (
        Array.isArray(parsed.users) &&
        Array.isArray(parsed.customers) &&
        Array.isArray(parsed.roles) &&
        parsed.preferences
      ) {
        return parsed as PersistedUserState
      }
    }
  } catch {
    // Fallback
  }
  return {
    users: INITIAL_DEMO_USERS,
    customers: INITIAL_DEMO_CUSTOMERS,
    roles: INITIAL_USER_ROLES,
    preferences: INITIAL_USER_PREFERENCES,
  }
}

function persist(state: PersistedUserState & { mode?: UserDataMode }) {
  // Live directory data belongs to the server, never to demo localStorage.
  if (state.mode === 'live') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

const ROLE_RANK: Record<TeamRole, number> = {
  Owner: 1,
  Admin: 2,
  Developer: 3,
  Collaborator: 4,
  Viewer: 5,
}

const STATUS_FROM_API: Record<string, UserStatus> = {
  active: 'Active',
  pending: 'Pending',
  suspended: 'Suspended',
  deactivated: 'Inactive',
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function mapLiveUser(u: BackendUserProfile, role: string | undefined): DemoUserRecord {
  return {
    id: u.id,
    name: u.fullName || u.username,
    email: u.email,
    accountType: 'N/A',
    role: role ?? 'Member',
    status: STATUS_FROM_API[u.accountStatus] ?? 'Pending',
    joinedDate: formatDate(u.createdAt),
    lastActive: `Updated ${formatDate(u.updatedAt)}`,
  }
}

interface LiveUsersState {
  mode: UserDataMode
  syncing: boolean
  /** Why live data could not be shown (e.g. missing permission). */
  liveNotice: string | null
  liveTotal: number
}

interface UserManagementStore extends PersistedUserState, LiveUsersState {
  /** Load the signed-in manager's user directory from the API. */
  loadLiveUsers: () => Promise<void>
  switchToDemoUsers: () => void
  /** Live-mode admin update (PATCH /users/:id). */
  adminUpdateUser: (
    id: string,
    patch: { name?: string; status?: 'Active' | 'Suspended' }
  ) => Promise<UserActionResult>
  inviteUser: (input: {
    name: string
    email: string
    accountType: UserAccountType
    role: string
  }) => DemoUserRecord
  importUsers: (
    rows: {
      name: string
      email: string
      accountType: UserAccountType
      role: string
    }[]
  ) => void
  updateUser: (
    id: string,
    patch: Partial<
      Pick<DemoUserRecord, 'name' | 'email' | 'accountType' | 'role' | 'status'>
    >
  ) => void
  setUserStatus: (id: string, status: UserStatus) => void
  deleteUser: (id: string) => void
  addCustomerNote: (customerId: string, note: string) => void
  updateCustomer: (
    customerId: string,
    patch: Partial<Pick<DemoCustomerRecord, 'name' | 'email' | 'plan'>>
  ) => void
  toggleRolePermission: (roleId: string, permission: string) => void
  createRole: (name: string, description: string, permissions: string[]) => void
  duplicateRole: (id: string) => void
  deleteCustomRole: (id: string) => void
  updatePreferences: (patch: Partial<UserManagementPreferences>) => void
}

const initial = loadInitial()

export const useUserManagementStore = create<UserManagementStore>(
  (set, get) => ({
    ...initial,
    mode: 'demo',
    syncing: false,
    liveNotice: null,
    liveTotal: 0,

    loadLiveUsers: async () => {
      set({ syncing: true })
      try {
        const [directory, teams] = await Promise.all([
          usersApi.listUsers({ limit: 100, sortBy: 'createdAt', sortOrder: 'desc' }),
          teamsApi.listTeams(),
        ])
        // A user's displayed role is their highest role across your teams.
        const memberLists = await Promise.all(
          teams.items.map((t) =>
            teamsApi
              .listMembers(t.id)
              .then((r) => r.items)
              .catch(() => [])
          )
        )
        const bestRole = new Map<string, TeamRole>()
        for (const m of memberLists.flat()) {
          const prev = bestRole.get(m.userId)
          if (!prev || ROLE_RANK[m.role] < ROLE_RANK[prev]) bestRole.set(m.userId, m.role)
        }
        set({
          mode: 'live',
          users: directory.items.map((u) => mapLiveUser(u, bestRole.get(u.id))),
          liveTotal: directory.meta.total,
          liveNotice: null,
          syncing: false,
        })
      } catch (err) {
        const forbidden = err instanceof ApiError && err.status === 403
        set({
          ...loadInitial(),
          mode: 'demo',
          syncing: false,
          liveNotice: forbidden
            ? 'Only team Owners and Admins can list users. Showing demo data.'
            : `Could not load users from the server: ${
                err instanceof Error ? err.message : 'unknown error'
              }. Showing demo data.`,
        })
      }
    },

    switchToDemoUsers: () => {
      set({ ...loadInitial(), mode: 'demo', syncing: false, liveNotice: null, liveTotal: 0 })
    },

    adminUpdateUser: async (id, patch) => {
      const target = get().users.find((u) => u.id === id)
      if (!target) return { ok: false, message: 'User not found.' }
      const body: { fullName?: string; accountStatus?: 'active' | 'suspended' } = {}
      if (patch.name && patch.name !== target.name) body.fullName = patch.name
      if (patch.status && patch.status !== target.status) {
        body.accountStatus = patch.status === 'Suspended' ? 'suspended' : 'active'
      }
      if (!body.fullName && !body.accountStatus) {
        return { ok: true, message: 'No changes to save.' }
      }
      try {
        const { user } = await usersApi.adminUpdateUser(id, body)
        set((s) => ({
          users: s.users.map((u) => (u.id === id ? mapLiveUser(user, u.role) : u)),
        }))
        return { ok: true, message: `Updated ${user.fullName}.` }
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Could not update user',
        }
      }
    },

    inviteUser: ({ name, email, accountType, role }) => {
      const s = get()
      const user: DemoUserRecord = {
        id: `USR-${1016 + s.users.length}`,
        name,
        email,
        accountType,
        role,
        status: 'Pending',
        joinedDate: 'Mar 30, 2026',
        lastActive: 'Invited (Demo)',
      }
      const nextUsers = [user, ...s.users]
      persist({ ...s, users: nextUsers })
      set({ users: nextUsers })
      return user
    },

    importUsers: (rows) => {
      const s = get()
      const added: DemoUserRecord[] = rows.map((r, idx) => ({
        id: `USR-${1016 + s.users.length + idx}`,
        name: r.name,
        email: r.email,
        accountType: r.accountType,
        role: r.role,
        status: 'Pending',
        joinedDate: 'Mar 30, 2026',
        lastActive: 'Imported (Demo)',
      }))
      const nextUsers = [...added, ...s.users]
      persist({ ...s, users: nextUsers })
      set({ users: nextUsers })
    },

    updateUser: (id, patch) => {
      const s = get()
      const nextUsers = s.users.map((u) =>
        u.id === id ? { ...u, ...patch } : u
      )
      persist({ ...s, users: nextUsers })
      set({ users: nextUsers })
    },

    setUserStatus: (id, status) => {
      const s = get()
      const nextUsers = s.users.map((u) =>
        u.id === id ? { ...u, status } : u
      )
      persist({ ...s, users: nextUsers })
      set({ users: nextUsers })
    },

    deleteUser: (id) => {
      const s = get()
      const nextUsers = s.users.filter((u) => u.id !== id)
      persist({ ...s, users: nextUsers })
      set({ users: nextUsers })
    },

    addCustomerNote: (customerId, note) => {
      const s = get()
      const nextCustomers = s.customers.map((c) =>
        c.id === customerId ? { ...c, notes: [note, ...c.notes] } : c
      )
      persist({ ...s, customers: nextCustomers })
      set({ customers: nextCustomers })
    },

    updateCustomer: (customerId, patch) => {
      const s = get()
      const nextCustomers = s.customers.map((c) =>
        c.id === customerId ? { ...c, ...patch } : c
      )
      persist({ ...s, customers: nextCustomers })
      set({ customers: nextCustomers })
    },

    toggleRolePermission: (roleId, permission) => {
      const s = get()
      const nextRoles = s.roles.map((r) => {
        if (r.id !== roleId || r.name === 'Owner') return r
        const has = r.permissions.includes(permission)
        return {
          ...r,
          permissions: has
            ? r.permissions.filter((p) => p !== permission)
            : [...r.permissions, permission],
        }
      })
      persist({ ...s, roles: nextRoles })
      set({ roles: nextRoles })
    },

    createRole: (name, description, permissions) => {
      const s = get()
      const newRole: UserRoleItem = {
        id: `urole-${Date.now()}`,
        name,
        description,
        userCount: 0,
        isBuiltIn: false,
        permissions,
      }
      const nextRoles = [...s.roles, newRole]
      persist({ ...s, roles: nextRoles })
      set({ roles: nextRoles })
    },

    duplicateRole: (id) => {
      const s = get()
      const target = s.roles.find((r) => r.id === id)
      if (!target) return
      const copy: UserRoleItem = {
        ...target,
        id: `urole-${Date.now()}`,
        name: `${target.name} Copy`,
        userCount: 0,
        isBuiltIn: false,
        permissions: [...target.permissions],
      }
      const nextRoles = [...s.roles, copy]
      persist({ ...s, roles: nextRoles })
      set({ roles: nextRoles })
    },

    deleteCustomRole: (id) => {
      const s = get()
      const nextRoles = s.roles.filter((r) => r.id !== id || r.isBuiltIn)
      persist({ ...s, roles: nextRoles })
      set({ roles: nextRoles })
    },

    updatePreferences: (patch) => {
      const s = get()
      const nextPrefs = { ...s.preferences, ...patch }
      persist({ ...s, preferences: nextPrefs })
      set({ preferences: nextPrefs })
    },
  })
)
