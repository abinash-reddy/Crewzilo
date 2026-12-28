import {
  Check,
  Columns2,
  FolderOpen,
  Maximize2,
  Minimize2,
  Save,
  Share2,
} from 'lucide-react'
import { PLAYGROUND_AGENT_PRESETS } from '@/features/playground/data/playgroundMockData'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'

interface AgentSelectorProps {
  onOpenCompare: () => void
  onOpenSessions: () => void
  onQuickSave: () => void
  onShare: () => void
  shareCopied: boolean
}

export function AgentSelector({
  onOpenCompare,
  onOpenSessions,
  onQuickSave,
  onShare,
  shareCopied,
}: AgentSelectorProps) {
  const selectedAgentId = usePlaygroundStore((s) => s.selectedAgentId)
  const selectAgent = usePlaygroundStore((s) => s.selectAgent)
  const fullscreen = usePlaygroundStore((s) => s.fullscreen)
  const setFullscreen = usePlaygroundStore((s) => s.setFullscreen)
  const savedSessionsCount = usePlaygroundStore((s) => s.savedSessions.length)

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/85 bg-white px-4 py-3 shadow-card">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-semibold text-slate-500">
          Select Agent
        </span>

        <select
          value={selectedAgentId}
          onChange={(e) => selectAgent(e.target.value)}
          aria-label="Select AI Agent"
          className="h-9 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-xs font-semibold text-ink outline-none transition-colors hover:border-emerald-200 focus:border-forge cursor-pointer"
        >
          {PLAYGROUND_AGENT_PRESETS.map((preset) => (
            <option key={preset.agent.id} value={preset.agent.id}>
              {preset.agent.name} ({preset.agent.category})
            </option>
          ))}
        </select>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1 text-xs font-semibold text-forge-bright">
          <span className="h-1.5 w-1.5 rounded-full bg-forge-bright" />
          Active
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenCompare}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
        >
          <Columns2 className="h-3.5 w-3.5" />
          <span>Compare</span>
        </button>

        <button
          type="button"
          onClick={onQuickSave}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Session</span>
        </button>

        <button
          type="button"
          onClick={onOpenSessions}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
        >
          <FolderOpen className="h-3.5 w-3.5" />
          <span>Sessions ({savedSessionsCount})</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
        >
          {shareCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-forge-bright" />
              <span className="text-forge-bright">Copied</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setFullscreen(!fullscreen)}
          aria-label={fullscreen ? 'Exit fullscreen chat' : 'Fullscreen chat'}
          title={fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
        >
          {fullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  )
}
