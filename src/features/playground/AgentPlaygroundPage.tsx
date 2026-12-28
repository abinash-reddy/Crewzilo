import { brand } from '@/config/brand'
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Bot, SlidersHorizontal } from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { AgentComparison } from '@/features/playground/components/AgentComparison'
import { AgentConfiguration } from '@/features/playground/components/AgentConfiguration'
import { AgentListPanel } from '@/features/playground/components/AgentListPanel'
import { AgentSelector } from '@/features/playground/components/AgentSelector'
import { ChatWorkspace } from '@/features/playground/components/ChatWorkspace'
import { EnabledTools } from '@/features/playground/components/EnabledTools'
import { ExecutionDetails } from '@/features/playground/components/ExecutionDetails'
import { PlaygroundHeader } from '@/features/playground/components/PlaygroundHeader'
import { SessionManager } from '@/features/playground/components/SessionManager'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'
import { isLiveAgentId } from '@/features/agents/api/agentsApi'
import { LivePlaygroundPanel } from '@/features/executions/components/LivePlaygroundPanel'
import { cn } from '@/lib/utils'

export function AgentPlaygroundPage() {
  const [searchParams] = useSearchParams()
  const { agentId: routeAgentId } = useParams<{ agentId: string }>()
  const selectAgent = usePlaygroundStore((s) => s.selectAgent)
  const saveCurrentSession = usePlaygroundStore((s) => s.saveCurrentSession)
  const fullscreen = usePlaygroundStore((s) => s.fullscreen)

  const [compareOpen, setCompareOpen] = useState(false)
  const [sessionsOpen, setSessionsOpen] = useState(false)
  const [shareCopied, setShareCopied] = useState(false)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)
  const [mobileView, setMobileView] = useState<'chat' | 'agents' | 'config'>(
    'chat'
  )
  const agentParam = searchParams.get('agent') ?? routeAgentId ?? null
  // Live runs on the execution engine by default; a demo agent slug in the
  // URL (or the toggle) opens the original illustrative chat workspace.
  const [mode, setMode] = useState<'live' | 'demo'>(() =>
    agentParam && !isLiveAgentId(agentParam) ? 'demo' : 'live'
  )

  useEffect(() => {
    if (agentParam && !isLiveAgentId(agentParam)) {
      selectAgent(agentParam)
    }
  }, [agentParam, selectAgent])

  const handleQuickSave = () => {
    const saved = saveCurrentSession()
    setStatusNotice(`Session "${saved.name}" saved locally.`)
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
    } catch {
      // ignore clipboard restrictions
    }
    setShareCopied(true)
    setStatusNotice('Playground URL copied to clipboard (local preview).')
    window.setTimeout(() => setShareCopied(false), 2000)
  }

  return (
    <DeveloperLayout
      mobileTitle="Agent Playground"
      mobileSubtitle="Test & Evaluate AI Agents"
    >
      {!fullscreen && <PlaygroundHeader />}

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
            ? `Live execution: runs are queued, executed by the ${brand.name} engine and recorded in your execution history.`
            : 'Demo playground: simulated chat, sessions and metrics stored only in this browser. Nothing is executed.'}
        </span>
        {mode !== 'live' && (
          <button
            type="button"
            onClick={() => setMode('live')}
            className="font-semibold underline underline-offset-2 cursor-pointer"
          >
            Back to live execution
          </button>
        )}
      </div>

      {mode === 'live' && <LivePlaygroundPanel initialAgentId={agentParam} />}

      {mode === 'demo' && (
      <>
      <AgentSelector
        onOpenCompare={() => setCompareOpen(true)}
        onOpenSessions={() => setSessionsOpen(true)}
        onQuickSave={handleQuickSave}
        onShare={handleShare}
        shareCopied={shareCopied}
      />

      {statusNotice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2 text-xs text-slate-700">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="font-semibold text-forge cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Mobile / Tablet View Switcher (< xl) */}
      {!fullscreen && (
        <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-white p-1 xl:hidden">
          <button
            type="button"
            onClick={() => setMobileView('chat')}
            className={cn(
              'flex-1 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
              mobileView === 'chat'
                ? 'bg-forge text-on-primary'
                : 'text-slate-600 hover:bg-slate-50'
            )}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setMobileView('agents')}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
              mobileView === 'agents'
                ? 'bg-forge text-on-primary'
                : 'text-slate-600 hover:bg-slate-50'
            )}
          >
            <Bot className="h-3.5 w-3.5" />
            Agents (6)
          </button>
          <button
            type="button"
            onClick={() => setMobileView('config')}
            className={cn(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
              mobileView === 'config'
                ? 'bg-forge text-on-primary'
                : 'text-slate-600 hover:bg-slate-50'
            )}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Config
          </button>
        </div>
      )}

      {/* 3-Column Playground Workspace */}
      {fullscreen ? (
        <div className="min-h-[600px]">
          <ChatWorkspace />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
          {/* Left: My Agents (6) */}
          <div
            className={cn(
              'min-w-0 xl:col-span-3 xl:block',
              mobileView === 'agents' ? 'block' : 'hidden'
            )}
          >
            <AgentListPanel onAgentPicked={() => setMobileView('chat')} />
          </div>

          {/* Center: Chat Workspace */}
          <div
            className={cn(
              'min-w-0 xl:col-span-6 xl:block',
              mobileView === 'chat' ? 'block' : 'hidden'
            )}
          >
            <ChatWorkspace />
          </div>

          {/* Right: Config + Enabled Tools + Execution Details */}
          <div
            className={cn(
              'min-w-0 space-y-4 xl:col-span-3 xl:block',
              mobileView === 'config' ? 'block' : 'hidden'
            )}
          >
            <AgentConfiguration />
            <EnabledTools />
            <ExecutionDetails />
          </div>
        </div>
      )}

      <SessionManager
        open={sessionsOpen}
        onClose={() => setSessionsOpen(false)}
      />
      <AgentComparison
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
      />
      </>
      )}
    </DeveloperLayout>
  )
}
