export type MonitoringTabId =
  | 'overview'
  | 'live'
  | 'logs'
  | 'performance'
  | 'alerts'
  | 'usage'
  | 'health'

export type ExecutionStatus =
  | 'Queued'
  | 'Running'
  | 'Completed'
  | 'Failed'
  | 'Cancelled'

export type ExecutionLogLevel =
  | 'INFO'
  | 'DEBUG'
  | 'WARN'
  | 'ERROR'
  | 'SUCCESS'

export type AlertSeverity =
  | 'Critical'
  | 'High'
  | 'Medium'
  | 'Low'
  | 'Informational'

export type AlertStatus = 'Open' | 'Acknowledged' | 'Resolved'

export type AgentHealthStatus =
  | 'Healthy'
  | 'Degraded'
  | 'Unavailable'
  | 'Maintenance'

export interface ExecutionRecord {
  id: string
  agent: string
  workflow: string
  model: string
  status: ExecutionStatus
  startedAt: string
  completedAt: string | null
  duration: string
  tokensUsed: number
  costAda: number
  inputSummary: string
  outputSummary: string
  toolCalls: string[]
  stages: string[]
}

export interface ExecutionLogItem {
  id: string
  timestamp: string
  level: ExecutionLogLevel
  agent: string
  executionId: string
  message: string
}

export interface MonitoringAlert {
  id: string
  agent: string
  errorType: string
  severity: AlertSeverity
  description: string
  timestamp: string
  status: AlertStatus
}

export interface AgentHealthRecord {
  id: string
  agent: string
  healthScore: number
  availability: string
  successRate: number
  avgLatencySec: number
  recentFailures: number
  lastExecution: string
  status: AgentHealthStatus
}
