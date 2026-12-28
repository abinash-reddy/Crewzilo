import { Trash2 } from 'lucide-react'
import { ChatInput } from '@/features/playground/components/ChatInput'
import { ChatMessage } from '@/features/playground/components/ChatMessage'
import { PlaygroundEmptyState } from '@/features/playground/components/PlaygroundEmptyState'
import { PLAYGROUND_AGENT_PRESETS } from '@/features/playground/data/playgroundMockData'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'

export function ChatWorkspace() {
  const selectedAgentId = usePlaygroundStore((s) => s.selectedAgentId)
  const messages = usePlaygroundStore((s) => s.messages)
  const isTyping = usePlaygroundStore((s) => s.isTyping)
  const sendMessage = usePlaygroundStore((s) => s.sendMessage)
  const clearMessages = usePlaygroundStore((s) => s.clearMessages)

  const preset =
    PLAYGROUND_AGENT_PRESETS.find((p) => p.agent.id === selectedAgentId) ??
    PLAYGROUND_AGENT_PRESETS[0]

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/85 bg-white shadow-card">
      {/* Subtle Top Bar */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
        <div className="min-w-0">
          <p className="truncate font-display text-xs font-bold text-ink">
            {preset.agent.name} · Interactive Demo Chat
          </p>
          <p className="truncate text-xs text-slate-400">
            {preset.agent.description}
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={clearMessages}
            aria-label="Clear conversation"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-rose-200 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Scrollable Conversation */}
      <div className="max-h-[560px] flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
        {messages.length === 0 ? (
          <PlaygroundEmptyState
            agentName={preset.agent.name}
            onTrySample={() =>
              sendMessage(
                `Show a sample ${preset.agent.category.toLowerCase()} demonstration for ${preset.agent.name}.`
              )
            }
          />
        ) : (
          messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              agentName={preset.agent.name}
            />
          ))
        )}

        {isTyping && (
          <div className="flex items-center gap-2.5 text-xs text-forge">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 font-display text-xs font-bold">
              A
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-100 bg-emerald-50/70 px-3 py-1">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-forge" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-forge [animation-delay:0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-forge [animation-delay:0.3s]" />
              <span className="ml-1 font-medium">
                {preset.agent.name} is thinking (Demo)...
              </span>
            </span>
          </div>
        )}
      </div>

      <ChatInput
        agentName={preset.agent.name}
        onSend={sendMessage}
        disabled={isTyping}
      />
    </div>
  )
}
