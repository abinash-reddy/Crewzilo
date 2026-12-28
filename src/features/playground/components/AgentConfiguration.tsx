import { Play, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ModelSelector } from '@/features/playground/components/ModelSelector'
import { ModelSettings } from '@/features/playground/components/ModelSettings'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'

export function AgentConfiguration() {
  const runUpdateAndTest = usePlaygroundStore((s) => s.runUpdateAndTest)
  const isTyping = usePlaygroundStore((s) => s.isTyping)

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <div className="flex items-center gap-2 pb-3">
        <Settings className="h-4 w-4 text-forge" />
        <h2 className="font-display text-sm font-bold text-ink">
          Agent Configuration
        </h2>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-3">
        <ModelSelector />
        <ModelSettings />

        <Button
          type="button"
          onClick={runUpdateAndTest}
          disabled={isTyping}
          className="mt-1 w-full bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold"
        >
          <Play className="h-3.5 w-3.5" />
          Update &amp; Test
        </Button>
      </div>
    </div>
  )
}
