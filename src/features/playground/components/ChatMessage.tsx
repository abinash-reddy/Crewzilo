import { BadgeCheck } from 'lucide-react'
import { CodeOutputPanel } from '@/features/playground/components/CodeOutputPanel'
import { ExplanationPanel } from '@/features/playground/components/ExplanationPanel'
import type { PlaygroundMessage } from '@/features/playground/types/playgroundTypes'

interface ChatMessageProps {
  message: PlaygroundMessage
  agentName: string
}

export function ChatMessage({ message, agentName }: ChatMessageProps) {
  if (message.role === 'user') {
    return (
      <div className="flex flex-col items-end gap-1">
        <span className="text-xs font-medium text-slate-400">
          {message.timestamp}
        </span>
        <div className="flex max-w-[88%] items-start gap-2.5">
          <div className="rounded-2xl rounded-tr-sm border border-emerald-200/70 bg-gradient-to-br from-mint to-[#EBE6FF] px-4 py-3 text-xs leading-relaxed text-ink shadow-2xs sm:text-[13px]">
            {message.text}
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-forge to-forge-bright text-xs font-semibold text-on-primary">
            AF
          </span>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-forge to-forge-deep font-display text-xs font-bold text-on-primary shadow-2xs">
        A
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-xs font-bold text-ink">
            {agentName}
          </span>
          <BadgeCheck className="h-3.5 w-3.5 text-forge-bright" />
          <span className="text-xs text-slate-400">
            {message.timestamp}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-slate-700 sm:text-[13px]">
          {message.text}
        </p>

        {message.code && (
          <CodeOutputPanel
            language={message.codeLanguage ?? 'tsx'}
            code={message.code}
            demoPreviewOutput={message.demoPreviewOutput}
          />
        )}

        {message.explanation && (
          <ExplanationPanel
            explanation={message.explanation}
            qualityChips={message.qualityChips}
          />
        )}
      </div>
    </div>
  )
}
