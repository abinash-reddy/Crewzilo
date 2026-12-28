import { create } from 'zustand'
import { agentsApi, describeApiError } from '@/features/agents/api/agentsApi'
import { toManagedRecord, VISIBILITY_FROM_UI } from '@/features/agents/adapters/managedAgentAdapters'
import { INITIAL_MANAGED_AGENTS } from '@/features/agents/data/mockAgents'
import type {
  AgentLifecycleStatus,
  ManagedAgentRecord,
} from '@/features/agents/types/agentManagementTypes'

const MY_AGENTS_STORAGE_KEY = 'agentforge_my_agents_v1'

export type MyAgentsMode = 'live' | 'demo'
export type LiveLoadStatus = 'idle' | 'loading' | 'ready' | 'error'
export type LiveAgentAction = 'publish' | 'unpublish' | 'archive' | 'delete'

/** Outcome of a server action; the UI reports it only after the server answered. */
export interface LiveActionResult {
  ok: boolean
  message: string
}

export interface LiveBulkResult {
  succeeded: number
  failed: { name: string; message: string }[]
}

interface MyAgentsState {
  /** Rows for the active mode: live API data or the local demo catalogue. */
  agents: ManagedAgentRecord[]
  mode: MyAgentsMode
  demoAgents: ManagedAgentRecord[]
  liveStatus: LiveLoadStatus
  liveError: string | null
  selectedInsightsId: string
  setMode: (mode: MyAgentsMode) => void
  loadLive: () => Promise<void>
  runLiveAction: (id: string, action: LiveAgentAction) => Promise<LiveActionResult>
  runLiveBulk: (ids: string[], action: LiveAgentAction) => Promise<LiveBulkResult>
  duplicateLive: (id: string) => Promise<LiveActionResult>
  updateLiveVisibility: (id: string, visibility: ManagedAgentRecord['visibility']) => Promise<LiveActionResult>
  selectInsightsAgent: (id: string) => void
  // Demo-only actions (local, illustrative records) ---------------------------
  duplicateAgent: (id: string) => ManagedAgentRecord | null
  updateAgentStatus: (id: string, status: AgentLifecycleStatus) => void
  deleteAgent: (id: string) => void
  bulkUpdateStatus: (ids: string[], status: AgentLifecycleStatus) => void
  bulkDeleteAgents: (ids: string[]) => void
  updateAgentVisibility: (
    id: string,
    visibility: ManagedAgentRecord['visibility']
  ) => void
}

function readStoredAgents(): ManagedAgentRecord[] | null {
  try {
    const raw = window.localStorage.getItem(MY_AGENTS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as ManagedAgentRecord[]
    // Only illustrative records ever belong here.
    return parsed.filter((a) => a.source !== 'live')
  } catch {
    return null
  }
}

/** Demo records only: live agent data is never persisted in the browser. */
function persistDemoAgents(agents: ManagedAgentRecord[]) {
  try {
    window.localStorage.setItem(
      MY_AGENTS_STORAGE_KEY,
      JSON.stringify(agents.filter((a) => a.source !== 'live'))
    )
  } catch {
    // ignore storage errors
  }
}

const ACTION_DONE: Record<LiveAgentAction, string> = {
  publish: 'published (listed in the marketplace; not deployed or run)',
  unpublish: 'unpublished',
  archive: 'archived',
  delete: 'deleted',
}

async function callAction(id: string, action: LiveAgentAction) {
  switch (action) {
    case 'publish':
      return agentsApi.publish(id)
    case 'unpublish':
      return agentsApi.unpublish(id)
    case 'archive':
      return agentsApi.archive(id)
    case 'delete':
      return agentsApi.remove(id)
  }
}

const initialDemo =
  (typeof window !== 'undefined' && readStoredAgents()) || INITIAL_MANAGED_AGENTS

export const useMyAgentsStore = create<MyAgentsState>((set, get) => {
  /** Applies a demo-catalogue change and mirrors it into `agents` when in demo mode. */
  const setDemo = (next: ManagedAgentRecord[], extra: Partial<MyAgentsState> = {}) => {
    persistDemoAgents(next)
    set((state) => ({
      demoAgents: next,
      ...(state.mode === 'demo' ? { agents: next } : {}),
      ...extra,
    }))
  }

  /** Replaces one live row with the server's version (or removes it). */
  const setLiveRow = (id: string, row: ManagedAgentRecord | null) => {
    set((state) => {
      if (state.mode !== 'live') return {}
      const agents = row
        ? state.agents.map((a) => (a.id === id ? row : a))
        : state.agents.filter((a) => a.id !== id)
      const selectedInsightsId =
        !row && state.selectedInsightsId === id ? agents[0]?.id ?? '' : state.selectedInsightsId
      return { agents, selectedInsightsId }
    })
  }

  return {
    agents: [],
    mode: 'live',
    demoAgents: initialDemo,
    liveStatus: 'idle',
    liveError: null,
    selectedInsightsId: '',

    setMode: (mode) => {
      if (mode === get().mode) return
      if (mode === 'demo') {
        const demo = get().demoAgents
        set({ mode, agents: demo, selectedInsightsId: demo[0]?.id ?? '' })
      } else {
        set({ mode, agents: [], selectedInsightsId: '', liveStatus: 'idle' })
        void get().loadLive()
      }
    },

    loadLive: async () => {
      set({ liveStatus: 'loading', liveError: null })
      try {
        const res = await agentsApi.list({ limit: 100, sortBy: 'updatedAt', sortOrder: 'desc' })
        if (get().mode !== 'live') return
        const rows = res.items.map(toManagedRecord)
        set((state) => ({
          agents: rows,
          liveStatus: 'ready',
          selectedInsightsId: rows.some((r) => r.id === state.selectedInsightsId)
            ? state.selectedInsightsId
            : rows[0]?.id ?? '',
        }))
      } catch (err) {
        if (get().mode !== 'live') return
        set({ liveStatus: 'error', liveError: describeApiError(err, 'Could not load your agents.'), agents: [] })
      }
    },

    runLiveAction: async (id, action) => {
      const name = get().agents.find((a) => a.id === id)?.name ?? 'Agent'
      try {
        const result = await callAction(id, action)
        if (action === 'delete') setLiveRow(id, null)
        else if (result && 'agent' in result) setLiveRow(id, toManagedRecord(result.agent))
        return { ok: true, message: `"${name}" ${ACTION_DONE[action]}.` }
      } catch (err) {
        return { ok: false, message: `${name}: ${describeApiError(err, `Could not ${action} the agent.`)}` }
      }
    },

    runLiveBulk: async (ids, action) => {
      const out: LiveBulkResult = { succeeded: 0, failed: [] }
      // Sequential on purpose: each call is authorised and validated on its own.
      for (const id of ids) {
        const res = await get().runLiveAction(id, action)
        if (res.ok) out.succeeded += 1
        else out.failed.push({ name: get().agents.find((a) => a.id === id)?.name ?? id, message: res.message })
      }
      return out
    },

    duplicateLive: async (id) => {
      try {
        const { agent } = await agentsApi.duplicate(id)
        const row = toManagedRecord(agent)
        set((state) => (state.mode === 'live' ? { agents: [row, ...state.agents] } : {}))
        return { ok: true, message: `Created private draft "${agent.name}". Versions, reviews and stats were not copied.` }
      } catch (err) {
        return { ok: false, message: describeApiError(err, 'Could not duplicate the agent.') }
      }
    },

    updateLiveVisibility: async (id, visibility) => {
      try {
        const { agent } = await agentsApi.update(id, { visibility: VISIBILITY_FROM_UI[visibility] })
        setLiveRow(id, toManagedRecord(agent))
        return { ok: true, message: `Visibility set to ${visibility}.` }
      } catch (err) {
        return { ok: false, message: describeApiError(err, 'Could not change visibility.') }
      }
    },

    selectInsightsAgent: (id) => set({ selectedInsightsId: id }),

    duplicateAgent: (id) => {
      const source = get().demoAgents.find((a) => a.id === id)
      if (!source) return null
      const copy: ManagedAgentRecord = {
        ...source,
        id: `${source.id}-copy-${Date.now().toString(36)}`,
        name: `${source.name} (Copy)`,
        status: 'Draft',
        executions: 0,
        executionsLabel: '0',
        users: 0,
        usersLabel: '0',
        earningsAda: 0,
        updatedAt: 'Just now',
        updatedOrder: 99,
        createdAt: 'Just now',
        createdOrder: 99,
      }
      setDemo([copy, ...get().demoAgents])
      return copy
    },

    updateAgentStatus: (id, status) =>
      setDemo(get().demoAgents.map((a) => (a.id === id ? { ...a, status, updatedAt: 'Just now' } : a))),

    deleteAgent: (id) => {
      const next = get().demoAgents.filter((a) => a.id !== id)
      const sel = get().selectedInsightsId
      setDemo(next, { selectedInsightsId: sel === id ? next[0]?.id ?? '' : sel })
    },

    bulkUpdateStatus: (ids, status) => {
      const idSet = new Set(ids)
      setDemo(get().demoAgents.map((a) => (idSet.has(a.id) ? { ...a, status, updatedAt: 'Just now' } : a)))
    },

    bulkDeleteAgents: (ids) => {
      const idSet = new Set(ids)
      const next = get().demoAgents.filter((a) => !idSet.has(a.id))
      const sel = get().selectedInsightsId
      setDemo(next, { selectedInsightsId: idSet.has(sel) ? next[0]?.id ?? '' : sel })
    },

    updateAgentVisibility: (id, visibility) =>
      setDemo(get().demoAgents.map((a) => (a.id === id ? { ...a, visibility } : a))),
  }
})
