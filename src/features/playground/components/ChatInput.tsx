import { useState, type FormEvent } from 'react'
import { Paperclip, Send, Sparkles } from 'lucide-react'

interface ChatInputProps {
  agentName: string
  onSend: (prompt: string) => void
  disabled?: boolean
}

export function ChatInput({ agentName, onSend, disabled }: ChatInputProps) {
  const [value, setValue] = useState('')
  const [attachNotice, setAttachNotice] = useState(false)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!value.trim() || disabled) return
    onSend(value)
    setValue('')
  }

  return (
    <div className="border-t border-slate-100 bg-white p-3.5">
      {attachNotice && (
        <div className="mb-2 flex items-center justify-between rounded-lg border border-emerald-200/70 bg-emerald-50/70 px-3 py-1.5 text-xs text-slate-600">
          <span>
            Attachment preview: file upload is simulated in this frontend
            prototype.
          </span>
          <button
            type="button"
            onClick={() => setAttachNotice(false)}
            className="font-semibold text-forge cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-1.5 shadow-2xs focus-within:border-forge/60 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-100"
      >
        <button
          type="button"
          onClick={() => setAttachNotice((prev) => !prev)}
          aria-label="Attach file (Demo)"
          title="Attach file (Demo)"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-forge cursor-pointer"
        >
          <Paperclip className="h-4 w-4" />
        </button>

        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={`Ask ${agentName} anything...`}
          aria-label={`Ask ${agentName} anything`}
          className="h-9 min-w-0 flex-1 bg-transparent px-1 text-xs text-ink placeholder:text-slate-400 focus:outline-none sm:text-sm"
        />

        <span
          className="hidden items-center text-forge/70 sm:inline-flex"
          aria-hidden="true"
        >
          <Sparkles className="h-4 w-4" />
        </span>

        <button
          type="submit"
          disabled={disabled || !value.trim()}
          aria-label="Send message"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-sm transition-all hover:brightness-105 disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  )
}
