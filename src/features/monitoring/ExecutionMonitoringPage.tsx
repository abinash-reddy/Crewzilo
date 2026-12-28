import { brand } from '@/config/brand'
import { PageHero } from '@/components/ui/PageHero'
import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Download,
  Radio,
} from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { Button } from '@/components/ui/button'
import { AgentHealthPanel } from '@/features/monitoring/components/AgentHealthPanel'
import { ErrorAlertsDashboard } from '@/features/monitoring/components/ErrorAlertsDashboard'
import { ExecutionByAgentChart } from '@/features/monitoring/components/ExecutionByAgentChart'
import { ExecutionLogViewer } from '@/features/monitoring/components/ExecutionLogViewer'
import { ExecutionStats } from '@/features/monitoring/components/ExecutionStats'
import { ExecutionTrendChart } from '@/features/monitoring/components/ExecutionTrendChart'
import { LiveExecutionsPanel } from '@/features/monitoring/components/LiveExecutionsPanel'
import { MonitoringTabs } from '@/features/monitoring/components/MonitoringTabs'
import { PerformanceDashboard } from '@/features/monitoring/components/PerformanceDashboard'
import { RecentAlertsPanel } from '@/features/monitoring/components/RecentAlertsPanel'
import { ResourceUsagePanel } from '@/features/monitoring/components/ResourceUsagePanel'
import { UsageAnalyticsDashboard } from '@/features/monitoring/components/UsageAnalyticsDashboard'
import { useMonitoringStore } from '@/features/monitoring/store/useMonitoringStore'
import { LiveExecutionMonitor } from '@/features/executions/components/LiveExecutionMonitor'
import type { MonitoringTabId } from '@/features/monitoring/types/monitoringTypes'
import { cn } from '@/lib/utils'

export function ExecutionMonitoringPage() {
  const realtimeEnabled = useMonitoringStore((s) => s.realtimeEnabled)
  const setRealtimeEnabled = useMonitoringStore((s) => s.setRealtimeEnabled)
  const logs = useMonitoringStore((s) => s.logs)

  const [activeTab, setActiveTab] = useState<MonitoringTabId>('overview')
  const [mode, setMode] = useState<'live' | 'demo'>('live')
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 4000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const handleExportLogs = () => {
    const header = 'Timestamp,Level,Agent,Execution ID,Message\n'
    const body = logs
      .map(
        (l) =>
          `"${l.timestamp}","${l.level}","${l.agent}","${l.executionId}","${l.message}"`
      )
      .join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agentforge-execution-logs-demo.csv'
    a.click()
    URL.revokeObjectURL(url)
    setFeedback('Exported demonstration execution logs CSV.')
  }

  return (
    <DeveloperLayout>
      <div className="space-y-5">
        {/* Header */}
        <PageHero
          art="logs"
          title="Runs & logs"
          description="Follow each run live, read its log line by line and see exactly why one failed."
          badge={mode === 'live' ? 'Live data' : 'Demo data'}
        >
              {mode === 'demo' && (
              <>
              <button
                type="button"
                onClick={() => {
                  setRealtimeEnabled(!realtimeEnabled)
                  setFeedback(
                    !realtimeEnabled
                      ? 'Enabled simulated real-time log stream.'
                      : 'Paused simulated real-time log stream.'
                  )
                }}
                className={cn(
                  'inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold cursor-pointer',
                  realtimeEnabled
                    ? 'border-emerald-200 bg-white text-forge-bright'
                    : 'border-slate-200 bg-white text-slate-600'
                )}
              >
                <Radio
                  className={cn(
                    'h-3.5 w-3.5',
                    realtimeEnabled && 'animate-pulse'
                  )}
                />
                <span>
                  Real-time View: {realtimeEnabled ? 'On (Demo)' : 'Paused'}
                </span>
              </button>

              <Button
                type="button"
                variant="outline"
                onClick={handleExportLogs}
                className="h-9 rounded-xl border-slate-200 bg-white px-3.5 text-xs font-semibold text-ink hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export Logs
              </Button>
              </>
              )}
</PageHero>

        {feedback && (
          <div
            role="status"
            className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-2.5 text-xs font-medium text-forge"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {feedback}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-xs font-semibold underline hover:text-ink cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs',
            mode === 'live'
              ? 'border-emerald-200/80 bg-emerald-50/60 text-emerald-800'
              : 'border-amber-200/80 bg-amber-50/70 text-amber-800'
          )}
        >
          <span>
            {mode === 'live'
              ? `Live execution history from the ${brand.name} API. Refreshes automatically while runs are active.`
              : 'Demo monitoring: illustrative charts, alerts, health and resource figures. Not real data.'}
          </span>
          {mode !== 'live' && (
            <button
              type="button"
              onClick={() => setMode('live')}
              className="font-semibold underline underline-offset-2 cursor-pointer"
            >
              Back to live executions
            </button>
          )}
        </div>

        {mode === 'live' && <LiveExecutionMonitor />}

        {mode === 'demo' && (
        <>
        <ExecutionStats />

        <MonitoringTabs activeTab={activeTab} onTabChange={setActiveTab} />

        {activeTab === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="xl:col-span-7">
                <ExecutionTrendChart />
              </div>
              <div className="xl:col-span-5">
                <ExecutionByAgentChart />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="xl:col-span-5">
                <LiveExecutionsPanel
                  compact
                  onViewAll={() => setActiveTab('live')}
                  onInspectLogs={() => setActiveTab('logs')}
                  onFeedback={setFeedback}
                />
              </div>
              <div className="xl:col-span-4">
                <AgentHealthPanel
                  compact
                  onViewHealth={() => setActiveTab('health')}
                />
              </div>
              <div className="xl:col-span-3">
                <ResourceUsagePanel />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="xl:col-span-8">
                <ExecutionLogViewer compact onFeedback={setFeedback} />
              </div>
              <div className="xl:col-span-4">
                <RecentAlertsPanel
                  onViewAllAlerts={() => setActiveTab('alerts')}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'live' && (
          <LiveExecutionsPanel
            onInspectLogs={() => setActiveTab('logs')}
            onFeedback={setFeedback}
          />
        )}

        {activeTab === 'logs' && <ExecutionLogViewer onFeedback={setFeedback} />}

        {activeTab === 'performance' && (
          <PerformanceDashboard onFeedback={setFeedback} />
        )}

        {activeTab === 'alerts' && (
          <ErrorAlertsDashboard onFeedback={setFeedback} />
        )}

        {activeTab === 'usage' && (
          <UsageAnalyticsDashboard onFeedback={setFeedback} />
        )}

        {activeTab === 'health' && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-8">
              <AgentHealthPanel onFeedback={setFeedback} />
            </div>
            <div className="xl:col-span-4">
              <ResourceUsagePanel />
            </div>
          </div>
        )}
        </>
        )}
      </div>
    </DeveloperLayout>
  )
}
