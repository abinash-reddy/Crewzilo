import { Link } from 'react-router-dom'
import { BarChart3, Pencil, Play, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ManagedAgentRecord } from '@/features/agents/types/agentManagementTypes'

interface AgentDetailsDrawerProps {
  agent: ManagedAgentRecord | null
  onClose: () => void
}

export function AgentDetailsDrawer({ agent, onClose }: AgentDetailsDrawerProps) {
  if (!agent) return null

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`${agent.name} Details`}
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-6 shadow-2xl">
        <div>
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-forge">
                {agent.category} · {agent.version}
              </span>
              <h3 className="mt-1.5 font-display text-xl font-bold text-ink">
                {agent.name}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details drawer"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            {agent.description}
          </p>

          <dl className="mt-5 space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">Status</dt>
              <dd className="font-semibold text-forge-bright">{agent.status}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Created Date</dt>
              <dd className="font-medium text-ink">{agent.createdAt}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Last Updated</dt>
              <dd className="font-medium text-ink">{agent.updatedAt}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Executions (Demo)</dt>
              <dd className="font-bold text-ink">
                {agent.executionsLabel}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Users (Demo)</dt>
              <dd className="font-bold text-ink">{agent.usersLabel}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Earnings (Demo)</dt>
              <dd className="font-bold text-forge">
                {agent.metricsAvailable === false ? '—' : `${agent.earningsAda.toFixed(2)} ADA`}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Model</dt>
              <dd className="font-medium text-ink">{agent.model}</dd>
            </div>
          </dl>

          <div className="mt-4 rounded-2xl border border-slate-200/80 p-4 text-xs">
            <p className="font-display font-bold text-ink">
              Associated Workflow
            </p>
            <p className="mt-1 font-mono text-xs leading-relaxed text-slate-600">
              {agent.workflowSummary}
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-2 border-t border-slate-100 pt-4">
          <Link
            to={`/app/run/${agent.id}`}
            className="block"
          >
            <Button className="w-full bg-gradient-to-r from-forge to-forge-deep text-xs">
              <Play className="h-3.5 w-3.5" />
              Test Agent
            </Button>
          </Link>
          <div className="grid grid-cols-2 gap-2">
            <Link to={`/dev/agents/${agent.id}`}>
              <Button variant="outline" size="sm" className="w-full text-xs">
                <Pencil className="h-3.5 w-3.5" />
                Edit Agent
              </Button>
            </Link>
            <Link to={`/dev/analytics?agent=${agent.id}`}>
              <Button variant="outline" size="sm" className="w-full text-xs">
                <BarChart3 className="h-3.5 w-3.5" />
                View Analytics
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
