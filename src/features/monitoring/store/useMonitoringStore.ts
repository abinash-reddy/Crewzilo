import { create } from 'zustand'
import {
  INITIAL_AGENT_HEALTH,
  INITIAL_ALERTS,
  INITIAL_EXECUTION_LOGS,
  INITIAL_EXECUTIONS,
} from '@/features/monitoring/data/mockMonitoringData'
import type {
  AgentHealthRecord,
  ExecutionLogItem,
  ExecutionRecord,
  MonitoringAlert,
} from '@/features/monitoring/types/monitoringTypes'

const STORAGE_KEY = 'agentforge_monitoring_v1'

interface PersistedMonitoringState {
  executions: ExecutionRecord[]
  logs: ExecutionLogItem[]
  alerts: MonitoringAlert[]
  healthRecords: AgentHealthRecord[]
  realtimeEnabled: boolean
}

function loadInitial(): PersistedMonitoringState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedMonitoringState>
      if (
        Array.isArray(parsed.executions) &&
        Array.isArray(parsed.logs) &&
        Array.isArray(parsed.alerts) &&
        Array.isArray(parsed.healthRecords)
      ) {
        return {
          executions: parsed.executions,
          logs: parsed.logs,
          alerts: parsed.alerts,
          healthRecords: parsed.healthRecords,
          realtimeEnabled: parsed.realtimeEnabled ?? true,
        }
      }
    }
  } catch {
    // Fallback
  }
  return {
    executions: INITIAL_EXECUTIONS,
    logs: INITIAL_EXECUTION_LOGS,
    alerts: INITIAL_ALERTS,
    healthRecords: INITIAL_AGENT_HEALTH,
    realtimeEnabled: true,
  }
}

function persist(state: PersistedMonitoringState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota errors
  }
}

interface MonitoringStore extends PersistedMonitoringState {
  setRealtimeEnabled: (val: boolean) => void
  cancelExecution: (id: string) => void
  retryExecution: (id: string) => void
  appendSimulatedLog: (item: Omit<ExecutionLogItem, 'id'>) => void
  clearLogs: () => void
  acknowledgeAlert: (id: string) => void
  resolveAlert: (id: string) => void
  simulateHealthCheck: (id: string) => void
}

const initial = loadInitial()

export const useMonitoringStore = create<MonitoringStore>((set, get) => ({
  ...initial,

  setRealtimeEnabled: (realtimeEnabled) => {
    const s = get()
    persist({ ...s, realtimeEnabled })
    set({ realtimeEnabled })
  },

  cancelExecution: (id) => {
    const s = get()
    const next = s.executions.map((e) =>
      e.id === id ? { ...e, status: 'Cancelled' as const } : e
    )
    persist({ ...s, executions: next })
    set({ executions: next })
  },

  retryExecution: (id) => {
    const s = get()
    const target = s.executions.find((e) => e.id === id)
    if (!target) return
    const retried: ExecutionRecord = {
      ...target,
      id: `EXE-${Date.now().toString().slice(-6)}`,
      status: 'Running',
      startedAt: 'Just now',
      completedAt: null,
      duration: '0.8 s',
    }
    const next = [retried, ...s.executions]
    persist({ ...s, executions: next })
    set({ executions: next })
  },

  appendSimulatedLog: (item) => {
    const s = get()
    const nextLogs = [...s.logs, { ...item, id: `el-${Date.now()}` }].slice(-40)
    persist({ ...s, logs: nextLogs })
    set({ logs: nextLogs })
  },

  clearLogs: () => {
    const s = get()
    persist({ ...s, logs: [] })
    set({ logs: [] })
  },

  acknowledgeAlert: (id) => {
    const s = get()
    const next = s.alerts.map((a) =>
      a.id === id ? { ...a, status: 'Acknowledged' as const } : a
    )
    persist({ ...s, alerts: next })
    set({ alerts: next })
  },

  resolveAlert: (id) => {
    const s = get()
    const next = s.alerts.map((a) =>
      a.id === id ? { ...a, status: 'Resolved' as const } : a
    )
    persist({ ...s, alerts: next })
    set({ alerts: next })
  },

  simulateHealthCheck: (id) => {
    const s = get()
    const next = s.healthRecords.map((h) =>
      h.id === id
        ? {
            ...h,
            status: 'Healthy' as const,
            lastExecution: 'Just now (Demo)',
          }
        : h
    )
    persist({ ...s, healthRecords: next })
    set({ healthRecords: next })
  },
}))
