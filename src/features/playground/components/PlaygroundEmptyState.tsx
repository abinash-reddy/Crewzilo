import { MessageSquarePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface PlaygroundEmptyStateProps {
  agentName: string
  onTrySample: () => void
}

export function PlaygroundEmptyState({
  agentName,
  onTrySample,
}: PlaygroundEmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-10 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-forge">
        <MessageSquarePlus className="h-6 w-6" />
      </div>
      <h3 className="mt-4 font-display text-base font-bold text-ink">
        Start Testing {agentName}
      </h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">
        Send a prompt below or try a sample demonstration query to inspect
        generated output, token estimates, and explanations.
      </p>
      <Button
        variant="outline"
        size="sm"
        onClick={onTrySample}
        className="mt-4 text-xs"
      >
        Try Sample Prompt
      </Button>
    </div>
  )
}
