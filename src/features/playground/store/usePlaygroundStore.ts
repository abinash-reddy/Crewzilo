import { create } from 'zustand'
import {
  buildSimulatedReply,
  DEFAULT_PLAYGROUND_TOOLS,
  PLAYGROUND_AGENT_PRESETS,
  PLAYGROUND_MODEL_OPTIONS,
} from '@/features/playground/data/playgroundMockData'
import { sessionStorageService } from '@/features/playground/services/sessionStorageService'
import type {
  ExecutionMetrics,
  PlaygroundMessage,
  PlaygroundModelProvider,
  PlaygroundToolItem,
  ResponseStyleOption,
  SavedPlaygroundSession,
} from '@/features/playground/types/playgroundTypes'

interface PlaygroundState {
  selectedAgentId: string
  modelProvider: PlaygroundModelProvider
  modelName: string
  temperature: number
  maxTokens: number
  responseStyle: ResponseStyleOption
  tools: PlaygroundToolItem[]
  messages: PlaygroundMessage[]
  isTyping: boolean
  executionMetrics: ExecutionMetrics
  savedSessions: SavedPlaygroundSession[]
  fullscreen: boolean

  selectAgent: (agentId: string) => void
  setModelProvider: (provider: PlaygroundModelProvider) => void
  setModelName: (name: string) => void
  setTemperature: (val: number) => void
  setMaxTokens: (val: number) => void
  setResponseStyle: (style: ResponseStyleOption) => void
  toggleTool: (toolId: string) => void
  updateToolNote: (toolId: string, note: string) => void
  addCustomTool: (name: string) => void
  sendMessage: (prompt: string) => void
  runUpdateAndTest: () => void
  clearMessages: () => void
  setFullscreen: (val: boolean) => void

  // Sessions
  saveCurrentSession: (customName?: string) => SavedPlaygroundSession
  loadSession: (sessionId: string) => void
  renameSession: (sessionId: string, newName: string) => void
  deleteSession: (sessionId: string) => void
}

const DEFAULT_PRESET = PLAYGROUND_AGENT_PRESETS[0]

function getPreset(agentId: string) {
  const normalized = agentId === 'dataanalyst-ai' ? 'data-analyst-ai' : agentId
  return (
    PLAYGROUND_AGENT_PRESETS.find((p) => p.agent.id === normalized) ??
    DEFAULT_PRESET
  )
}

function buildToolsForPreset(enabledIds: string[]): PlaygroundToolItem[] {
  return DEFAULT_PLAYGROUND_TOOLS.map((t) => ({
    ...t,
    enabled: enabledIds.includes(t.id),
  }))
}

function getLatestMetrics(messages: PlaygroundMessage[]): ExecutionMetrics {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].metrics) return messages[i].metrics!
  }
  return {
    status: 'Idle',
    executionTime: '0.0 s',
    modelUsed: 'Gemini 2.5 Flash',
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostAda: '~ 0.00 ADA',
  }
}

export const usePlaygroundStore = create<PlaygroundState>((set, get) => ({
  selectedAgentId: DEFAULT_PRESET.agent.id,
  modelProvider: DEFAULT_PRESET.defaultModelProvider,
  modelName: DEFAULT_PRESET.defaultModelName,
  temperature: 0.7,
  maxTokens: 4096,
  responseStyle: 'Detailed',
  tools: buildToolsForPreset(DEFAULT_PRESET.defaultEnabledTools),
  messages: DEFAULT_PRESET.initialMessages,
  isTyping: false,
  executionMetrics: getLatestMetrics(DEFAULT_PRESET.initialMessages),
  savedSessions:
    typeof window !== 'undefined' ? sessionStorageService.listSessions() : [],
  fullscreen: false,

  selectAgent: (agentId) => {
    const preset = getPreset(agentId)
    set({
      selectedAgentId: preset.agent.id,
      modelProvider: preset.defaultModelProvider,
      modelName: preset.defaultModelName,
      tools: buildToolsForPreset(preset.defaultEnabledTools),
      messages: preset.initialMessages,
      isTyping: false,
      executionMetrics: getLatestMetrics(preset.initialMessages),
    })
  },

  setModelProvider: (provider) => {
    const match = PLAYGROUND_MODEL_OPTIONS.find((m) => m.provider === provider)
    set({
      modelProvider: provider,
      modelName: match?.models[0] ?? provider,
    })
  },

  setModelName: (name) => set({ modelName: name }),
  setTemperature: (val) => set({ temperature: val }),
  setMaxTokens: (val) => set({ maxTokens: val }),
  setResponseStyle: (style) => set({ responseStyle: style }),

  toggleTool: (toolId) =>
    set((state) => ({
      tools: state.tools.map((t) =>
        t.id === toolId ? { ...t, enabled: !t.enabled } : t
      ),
    })),

  updateToolNote: (toolId, note) =>
    set((state) => ({
      tools: state.tools.map((t) =>
        t.id === toolId ? { ...t, configNote: note } : t
      ),
    })),

  addCustomTool: (name) => {
    const cleaned = name.trim()
    if (!cleaned) return
    set((state) => ({
      tools: [
        ...state.tools,
        {
          id: `custom-${Date.now().toString(36)}`,
          name: cleaned,
          iconName: 'code',
          enabled: true,
          configNote: 'Custom demo tool',
        },
      ],
    }))
  },

  sendMessage: (prompt) => {
    const trimmed = prompt.trim()
    if (!trimmed) return
    const { selectedAgentId, modelName, responseStyle, tools } = get()
    const preset = getPreset(selectedAgentId)
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    })

    const userMsg: PlaygroundMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: `Today, ${nowTime}`,
    }

    set((state) => ({
      messages: [...state.messages, userMsg],
      isTyping: true,
      executionMetrics: {
        ...state.executionMetrics,
        status: 'Running',
        modelUsed: modelName,
      },
    }))

    window.setTimeout(() => {
      const enabledNames = tools.filter((t) => t.enabled).map((t) => t.name)
      const simulated = buildSimulatedReply(
        preset,
        trimmed,
        modelName,
        responseStyle,
        enabledNames
      )
      const botMsg: PlaygroundMessage = {
        id: `bot-${Date.now()}`,
        role: 'assistant',
        timestamp: nowTime,
        ...simulated,
      }
      set((state) => ({
        messages: [...state.messages, botMsg],
        isTyping: false,
        executionMetrics: simulated.metrics,
      }))
    }, 450)
  },

  runUpdateAndTest: () => {
    const { selectedAgentId, modelName, responseStyle, sendMessage } = get()
    const preset = getPreset(selectedAgentId)
    sendMessage(
      `Test ${preset.agent.name} with ${modelName} (${responseStyle} style)`
    )
  },

  clearMessages: () =>
    set((state) => ({
      messages: [],
      isTyping: false,
      executionMetrics: {
        ...state.executionMetrics,
        status: 'Idle',
        executionTime: '0.0 s',
        inputTokens: 0,
        outputTokens: 0,
      },
    })),

  setFullscreen: (val) => set({ fullscreen: val }),

  saveCurrentSession: (customName) => {
    const state = get()
    const preset = getPreset(state.selectedAgentId)
    const session: SavedPlaygroundSession = {
      id: `sess-${Date.now().toString(36)}`,
      name:
        customName?.trim() ||
        `${preset.agent.name} · ${new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}`,
      agentId: state.selectedAgentId,
      modelProvider: state.modelProvider,
      modelName: state.modelName,
      temperature: state.temperature,
      maxTokens: state.maxTokens,
      responseStyle: state.responseStyle,
      messages: state.messages,
      updatedAt: new Date().toLocaleString(),
    }
    const next = [session, ...state.savedSessions]
    sessionStorageService.saveAll(next)
    set({ savedSessions: next })
    return session
  },

  loadSession: (sessionId) => {
    const state = get()
    const found = state.savedSessions.find((s) => s.id === sessionId)
    if (!found) return
    const preset = getPreset(found.agentId)
    set({
      selectedAgentId: preset.agent.id,
      modelProvider: found.modelProvider,
      modelName: found.modelName,
      temperature: found.temperature,
      maxTokens: found.maxTokens,
      responseStyle: found.responseStyle,
      messages: found.messages,
      executionMetrics: getLatestMetrics(found.messages),
      isTyping: false,
    })
  },

  renameSession: (sessionId, newName) => {
    const cleaned = newName.trim()
    if (!cleaned) return
    set((state) => {
      const next = state.savedSessions.map((s) =>
        s.id === sessionId ? { ...s, name: cleaned } : s
      )
      sessionStorageService.saveAll(next)
      return { savedSessions: next }
    })
  },

  deleteSession: (sessionId) => {
    set((state) => {
      const next = state.savedSessions.filter((s) => s.id !== sessionId)
      sessionStorageService.saveAll(next)
      return { savedSessions: next }
    })
  },
}))
