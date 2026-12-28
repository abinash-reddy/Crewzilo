import { create } from 'zustand'
import {
  DEFAULT_AGENT_DRAFT,
  toolsWith,
  NODE_TEMPLATE_META,
} from '@/features/agent-builder/data/builderMockData'
import type {
  AgentBuilderDraft,
  BuilderFlowEdge,
  BuilderFlowNode,
  BuilderStep,
  WorkflowNodeKind,
} from '@/features/agent-builder/types/builderTypes'

const DRAFT_STORAGE_KEY = 'agentforge_builder_draft_v1'

interface FlowSnapshot {
  nodes: BuilderFlowNode[]
  edges: BuilderFlowEdge[]
}

interface AgentBuilderState {
  currentStep: BuilderStep
  completedSteps: BuilderStep[]
  draft: AgentBuilderDraft
  selectedNodeId: string | null
  historyPast: FlowSnapshot[]
  historyFuture: FlowSnapshot[]
  lastSavedAt: string | null
  hasSavedDraft: boolean
  isPublishedDemo: boolean
  /** Server agent being edited (null = not saved to the server yet). */
  liveAgentId: string | null
  liveAgentStatus: string | null
  /** Version number of the last successful server publish. */
  publishedVersion: string | null

  setStep: (step: BuilderStep) => void
  markStepCompleted: (step: BuilderStep) => void
  updateDraft: (patch: Partial<AgentBuilderDraft>) => void
  toggleTool: (toolId: string) => void

  // Workflow graph actions
  setNodes: (nodes: BuilderFlowNode[]) => void
  setEdges: (edges: BuilderFlowEdge[]) => void
  pushFlowHistory: () => void
  undoFlow: () => void
  redoFlow: () => void
  addWorkflowNode: (kind: WorkflowNodeKind) => void
  deleteWorkflowNode: (nodeId: string) => void
  updateNodeData: (
    nodeId: string,
    patch: Partial<BuilderFlowNode['data']>
  ) => void
  selectNode: (nodeId: string | null) => void

  // Persistence & Publish (isolated localStorage)
  saveDraft: () => void
  loadSavedDraft: () => boolean
  resetDraft: () => void
  setPublishedDemo: (val: boolean) => void
  /** Records the server agent this draft is bound to. */
  setLiveAgent: (id: string | null, status: string | null) => void
  /** Loads a server agent into the studio (replaces the working draft). */
  loadServerDraft: (draft: AgentBuilderDraft, id: string, status: string) => void
  setPublishedVersion: (version: string | null) => void
  /** Removes the legacy browser-only draft once it is safely on the server. */
  clearLocalDraft: () => void
}

function readStoredDraft(): AgentBuilderDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (!raw) return null
    // A draft saved before a field or tool existed is brought up to date.
    const stored = JSON.parse(raw) as Partial<AgentBuilderDraft>
    const enabled = (Array.isArray(stored.tools) ? stored.tools : []).filter((t) => t?.enabled).map((t) => t.id)
    return { ...DEFAULT_AGENT_DRAFT, ...stored, tools: toolsWith(enabled) }
  } catch {
    return null
  }
}

export const useAgentBuilderStore = create<AgentBuilderState>((set, get) => ({
  currentStep: 1,
  completedSteps: [],
  draft: DEFAULT_AGENT_DRAFT,
  selectedNodeId: null,
  historyPast: [],
  historyFuture: [],
  lastSavedAt: null,
  hasSavedDraft: typeof window !== 'undefined' && Boolean(readStoredDraft()),
  isPublishedDemo: false,
  liveAgentId: null,
  liveAgentStatus: null,
  publishedVersion: null,

  setStep: (step) => set({ currentStep: step }),

  markStepCompleted: (step) =>
    set((state) => ({
      completedSteps: state.completedSteps.includes(step)
        ? state.completedSteps
        : [...state.completedSteps, step],
    })),

  updateDraft: (patch) =>
    set((state) => ({
      draft: { ...state.draft, ...patch },
    })),

  toggleTool: (toolId) =>
    set((state) => ({
      draft: {
        ...state.draft,
        tools: state.draft.tools.map((t) =>
          t.id === toolId ? { ...t, enabled: !t.enabled } : t
        ),
      },
    })),

  setNodes: (nodes) =>
    set((state) => ({
      draft: { ...state.draft, nodes },
    })),

  setEdges: (edges) =>
    set((state) => ({
      draft: { ...state.draft, edges },
    })),

  pushFlowHistory: () =>
    set((state) => ({
      historyPast: [
        ...state.historyPast.slice(-19),
        { nodes: state.draft.nodes, edges: state.draft.edges },
      ],
      historyFuture: [],
    })),

  undoFlow: () =>
    set((state) => {
      if (state.historyPast.length === 0) return state
      const previous = state.historyPast[state.historyPast.length - 1]
      return {
        historyPast: state.historyPast.slice(0, -1),
        historyFuture: [
          { nodes: state.draft.nodes, edges: state.draft.edges },
          ...state.historyFuture,
        ],
        draft: {
          ...state.draft,
          nodes: previous.nodes,
          edges: previous.edges,
        },
      }
    }),

  redoFlow: () =>
    set((state) => {
      if (state.historyFuture.length === 0) return state
      const next = state.historyFuture[0]
      return {
        historyPast: [
          ...state.historyPast,
          { nodes: state.draft.nodes, edges: state.draft.edges },
        ],
        historyFuture: state.historyFuture.slice(1),
        draft: {
          ...state.draft,
          nodes: next.nodes,
          edges: next.edges,
        },
      }
    }),

  addWorkflowNode: (kind) => {
    const { pushFlowHistory, draft } = get()
    pushFlowHistory()
    const meta = NODE_TEMPLATE_META[kind]
    const id = `node-${kind}-${Date.now().toString(36)}`
    const offset = (draft.nodes.length % 5) * 28
    const newNode: BuilderFlowNode = {
      id,
      type: 'agentNode',
      position: { x: 140 + offset, y: 180 + offset },
      data: {
        kind,
        label: meta.label,
        subtitle:
          kind === 'llm' ? draft.modelVariant || meta.subtitle : meta.subtitle,
        configNote: meta.configNote,
      },
    }
    set((state) => ({
      draft: { ...state.draft, nodes: [...state.draft.nodes, newNode] },
      selectedNodeId: id,
    }))
  },

  deleteWorkflowNode: (nodeId) => {
    const { pushFlowHistory } = get()
    pushFlowHistory()
    set((state) => ({
      draft: {
        ...state.draft,
        nodes: state.draft.nodes.filter((n) => n.id !== nodeId),
        edges: state.draft.edges.filter(
          (e) => e.source !== nodeId && e.target !== nodeId
        ),
      },
      selectedNodeId:
        state.selectedNodeId === nodeId ? null : state.selectedNodeId,
    }))
  },

  updateNodeData: (nodeId, patch) =>
    set((state) => ({
      draft: {
        ...state.draft,
        nodes: state.draft.nodes.map((n) =>
          n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n
        ),
      },
    })),

  selectNode: (nodeId) => set({ selectedNodeId: nodeId }),

  saveDraft: () => {
    const { draft } = get()
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
      set({
        lastSavedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        hasSavedDraft: true,
      })
    } catch {
      // ignore storage quota errors
    }
  },

  loadSavedDraft: () => {
    const stored = readStoredDraft()
    if (!stored) return false
    set({
      draft: stored,
      selectedNodeId: null,
      historyPast: [],
      historyFuture: [],
    })
    return true
  },

  resetDraft: () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // ignore
    }
    set({
      currentStep: 1,
      completedSteps: [],
      draft: DEFAULT_AGENT_DRAFT,
      selectedNodeId: null,
      historyPast: [],
      historyFuture: [],
      isPublishedDemo: false,
      lastSavedAt: null,
      hasSavedDraft: false,
      liveAgentId: null,
      liveAgentStatus: null,
      publishedVersion: null,
    })
  },

  setPublishedDemo: (val) => set({ isPublishedDemo: val }),

  setLiveAgent: (id, status) => set({ liveAgentId: id, liveAgentStatus: status }),

  loadServerDraft: (draft, id, status) =>
    set({
      draft,
      liveAgentId: id,
      liveAgentStatus: status,
      currentStep: 1,
      completedSteps: [],
      selectedNodeId: null,
      historyPast: [],
      historyFuture: [],
      isPublishedDemo: false,
      publishedVersion: null,
    }),

  setPublishedVersion: (version) => set({ publishedVersion: version }),

  clearLocalDraft: () => {
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // ignore
    }
    set({ hasSavedDraft: false })
  },
}))
