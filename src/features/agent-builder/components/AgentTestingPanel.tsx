import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowUpRight, Loader2, Send, Trash2, User } from 'lucide-react'
import { ArtImage } from '@/components/illustrations/ArtImage'
import { BuilderAgentIcon } from '@/features/agent-builder/components/AgentProfilePreview'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import {
  describeExecutionError,
  executionsApi,
  explainFailure,
  formatDuration,
  isTerminalStatus,
  newIdempotencyKey,
  type Execution,
} from '@/features/executions/api/executionsApi'

interface TestTurn {
  id: string
  prompt: string
  run: Execution | null
  error: string | null
}

/**
 * Runs the current draft on the real engine, in test mode. `prepare` stores the
 * draft and returns the version to run, or null when it is not ready (the page
 * shows why).
 */
export function AgentTestingPanel({ prepare }: { prepare: () => Promise<{ agentId: string; versionId: string } | null> }) {
  const draft = useAgentBuilderStore((s) => s.draft)
  const [turns, setTurns] = useState<TestTurn[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const alive = useRef(true)
  const listRef = useRef<HTMLDivElement>(null)
  const name = draft.name.trim() || 'Your agent'

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [turns])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const prompt = input.trim()
    if (!prompt || busy) return
    setBusy(true)
    const id = newIdempotencyKey()
    const patch = (p: Partial<TestTurn>) => {
      if (alive.current) setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...p } : t)))
    }
    try {
      const target = await prepare()
      if (!target || !alive.current) return
      setInput('')
      setTurns((all) => [...all, { id, prompt, run: null, error: null }])
      let { execution } = await executionsApi.start({ ...target, input: { message: prompt }, idempotencyKey: id })
      patch({ run: execution })
      while (alive.current && !isTerminalStatus(execution.status)) {
        await new Promise((r) => setTimeout(r, 1200))
        execution = (await executionsApi.get(execution.id)).execution
        patch({ run: execution })
      }
    } catch (err) {
      patch({ error: describeExecutionError(err, 'The test could not be started.') })
    } finally {
      if (alive.current) setBusy(false)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="font-brand text-sm font-bold text-ink">Test your agent</h2>
          <p className="text-xs text-ink-soft">Real runs of this draft</p>
        </div>
        {turns.length > 0 && !busy && (
          <button
            type="button"
            onClick={() => setTurns([])}
            aria-label="Clear tests"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-mist hover:text-ink"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      <div ref={listRef} aria-live="polite" className="max-h-[560px] min-h-[260px] flex-1 space-y-3 overflow-y-auto p-4">
        {turns.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center py-4 text-center">
            <ArtImage name="run" className="h-32 w-auto" />
            <p className="mt-3 text-sm font-semibold text-ink">Give it a first task</p>
            <p className="mt-1 max-w-[16rem] text-sm text-ink-soft">
              The draft is saved privately, then runs on the engine. Each test is a separate run.
            </p>
          </div>
        )}
        {turns.map(({ id, prompt, run, error }) => {
          const failure = error ?? (run?.error ? (explainFailure(run.error.code) ?? run.error.message ?? 'The run failed.') : null)
          const done = run !== null && isTerminalStatus(run.status)
          return (
            <div key={id} className="space-y-2">
              <div className="flex items-start gap-2 rounded-xl bg-mist p-3 text-sm text-ink">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-label="You" />
                <p className="min-w-0 whitespace-pre-wrap break-words">{prompt}</p>
              </div>
              <div className="rounded-xl border border-line p-3 text-sm">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-forge text-on-primary">
                    <BuilderAgentIcon iconKey={draft.iconKey} className="h-3.5 w-3.5" />
                  </span>
                  <span className="truncate">{name}</span>
                </p>
                {failure ? (
                  <p role="alert" className="mt-2 flex items-start gap-2 text-danger">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {failure}
                  </p>
                ) : done ? (
                  <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-ink">
                    {run.output?.text || (run.status === 'completed' ? 'The model returned an empty answer.' : 'The run was cancelled.')}
                  </p>
                ) : (
                  <p className="mt-2 flex items-center gap-2 text-ink-soft">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {run?.status === 'running' ? 'Working…' : 'Waiting for the engine…'}
                  </p>
                )}
                {run && done && (
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-xs text-ink-soft">
                    <span>{formatDuration(run.durationMs)}</span>
                    {run.output?.provider?.model && <span>{run.output.provider.model}</span>}
                    {run.output?.provider?.simulated && <span className="text-wait">Simulated answer</span>}
                    {run.output?.provider?.fallback && <span className="text-wait">Fallback model used</span>}
                    <Link to={`/app/runs/${run.id}`} className="ml-auto inline-flex items-center gap-1 font-semibold text-ink hover:underline">
                      Steps and log <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </p>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <form onSubmit={(e) => void send(e)} className="border-t border-line p-3">
        <div className="flex items-center gap-2 rounded-xl border border-line bg-white p-1.5 focus-within:border-ink">
          <input
            id="studio-test-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask ${name}…`}
            aria-label="Test task"
            maxLength={20_000}
            className="h-9 min-w-0 flex-1 bg-transparent px-2 text-sm text-ink placeholder:text-ink-soft focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Run test"
            disabled={busy || !input.trim()}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forge text-on-primary hover:bg-forge-deep disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          </button>
        </div>
      </form>
    </div>
  )
}
