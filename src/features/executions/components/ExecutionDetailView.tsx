import { useState } from 'react'
import { AlertTriangle, ArrowRightLeft, CheckCircle2, Circle, Cpu, Download, Loader2, XCircle } from 'lucide-react'
import {
  STATUS_LABELS,
  describeExecutionError,
  executionsApi,
  explainFailure,
  formatDuration,
  type Execution,
  type ExecutionArtifact,
  type ExecutionStatus,
  type ModelCall,
} from '@/features/executions/api/executionsApi'
import type { ExecutionDetail } from '@/features/executions/store/useExecutionStores'
import { MarkdownOutput } from '@/components/ui/MarkdownOutput'
import { cn } from '@/lib/utils'

const STATUS_STYLES: Record<ExecutionStatus, string> = {
  queued: 'border-slate-200 bg-slate-50 text-slate-600',
  pending: 'border-sky-200 bg-sky-50 text-sky-700',
  running: 'border-emerald-200 bg-emerald-50 text-forge',
  completed: 'border-green-200 bg-green-50 text-[#0F8A5F]',
  failed: 'border-rose-200 bg-rose-50 text-rose-600',
  cancelled: 'border-slate-200 bg-slate-100 text-slate-500',
  timed_out: 'border-amber-200 bg-amber-50 text-amber-700',
}

export function ExecutionStatusBadge({ status }: { status: ExecutionStatus }) {
  const active = status === 'queued' || status === 'pending' || status === 'running'
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold tracking-wide',
        STATUS_STYLES[status]
      )}
    >
      {active && <Loader2 className="h-3 w-3 animate-spin" />}
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

const LEVEL_STYLES: Record<string, string> = {
  DEBUG: 'text-slate-400',
  INFO: 'text-sky-600',
  WARN: 'text-amber-600',
  ERROR: 'text-rose-600',
}

function StepIcon({ status }: { status: string }) {
  if (status === 'completed') return <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8A5F]" />
  if (status === 'running') return <Loader2 className="h-3.5 w-3.5 animate-spin text-forge" />
  if (status === 'failed') return <XCircle className="h-3.5 w-3.5 text-rose-500" />
  if (status === 'timed_out' || status === 'cancelled') return <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
  return <Circle className="h-3.5 w-3.5 text-slate-300" />
}

export function ArtifactDownloadButton({ artifact }: { artifact: ExecutionArtifact }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const download = async () => {
    setBusy(true)
    setError(null)
    try {
      const { blob, filename } = await executionsApi.downloadArtifact(artifact.executionId, artifact.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename ?? artifact.filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(describeExecutionError(err, 'Download failed'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-ink">{artifact.filename}</p>
        <p className="text-xs text-slate-500">
          {artifact.mimeType} · {(artifact.sizeBytes / 1024).toFixed(1)} KB
          {artifact.expiresAt && ` · kept until ${new Date(artifact.expiresAt).toLocaleDateString()}`}
        </p>
        {error && <p className="text-xs text-rose-600">{error}</p>}
      </div>
      <button
        type="button"
        onClick={download}
        disabled={busy}
        className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-700 hover:border-emerald-200 hover:text-forge disabled:opacity-50 cursor-pointer"
      >
        {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
        Download
      </button>
    </div>
  )
}

const PROVIDER_NAMES: Record<string, string> = { openai: 'OpenAI', anthropic: 'Anthropic', gemini: 'Gemini', nvidia: 'NVIDIA', mock: 'Mock' }
const providerName = (id: string | null | undefined) => (id ? (PROVIDER_NAMES[id] ?? id) : '—')
const tokens = (n: number | null) => (n === null ? '—' : n.toLocaleString())

/** Which model answered, whose key was used, and any visible fallback. */
function ModelInfo({ e, calls }: { e: Execution; calls: ModelCall[] }) {
  const p = e.output?.provider
  const last = calls.at(-1)
  const name = p?.name ?? last?.provider
  const model = p?.model ?? last?.model
  if (!name) return null
  const fallback = p?.fallback ?? null
  const fallbackCall = !fallback ? calls.find((c) => c.fallbackReason) : undefined
  const source = p?.credentialSource ?? last?.credentialSource
  return (
    <div className="space-y-1.5">
      <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
        <Cpu className="h-3.5 w-3.5 text-forge" />
        <span className="font-semibold text-ink">{providerName(name)}</span>
        <span className="font-mono text-xs">{model}</span>
        {source && source !== 'none' && (
          <span className="rounded-full border border-slate-200 px-1.5 py-px text-xs text-slate-500">
            {source === 'user' ? 'your API key' : 'server key'}
          </span>
        )}
      </p>
      {(fallback || fallbackCall) && (
        <p className="flex gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
          <ArrowRightLeft className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            {providerName(fallback?.fromProvider ?? fallbackCall?.requestedProvider)}{' '}
            {fallback?.fromModel ?? fallbackCall?.requestedModel} could not be used (
            {fallback?.reason ?? fallbackCall?.fallbackReason}), so this run switched to the configured fallback{' '}
            {providerName(fallback?.toProvider ?? fallbackCall?.provider)} {fallback?.toModel ?? fallbackCall?.model}.
          </span>
        </p>
      )}
    </div>
  )
}

/** Per-call usage. Unreported tokens show as a dash, never as zero; cost only with verified pricing. */
function ModelCallsTable({ calls }: { calls: ModelCall[] }) {
  return (
    <section>
      <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
        Model calls <span className="font-normal normal-case text-slate-400">({calls.length})</span>
      </h4>
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-2.5 py-1.5 font-semibold">#</th>
              <th className="px-2.5 py-1.5 font-semibold">Provider · model</th>
              <th className="px-2.5 py-1.5 font-semibold">Result</th>
              <th className="px-2.5 py-1.5 text-right font-semibold">In</th>
              <th className="px-2.5 py-1.5 text-right font-semibold">Out</th>
              <th className="px-2.5 py-1.5 text-right font-semibold">Time</th>
            </tr>
          </thead>
          <tbody>
            {calls.map((c) => (
              <tr key={c.callIndex} className="border-t border-slate-100">
                <td className="px-2.5 py-1.5 text-slate-400">{c.callIndex + 1}</td>
                <td className="px-2.5 py-1.5">
                  <span className="font-semibold text-ink">{providerName(c.provider)}</span>{' '}
                  <span className="font-mono text-xs text-slate-500">{c.model}</span>
                </td>
                <td className={cn('px-2.5 py-1.5', c.status === 'completed' ? 'text-[#0F8A5F]' : 'text-rose-600')}>
                  {c.status === 'completed' ? (c.finishReason ?? 'completed') : (c.errorCode ?? 'failed')}
                </td>
                <td className="px-2.5 py-1.5 text-right tabular-nums">{tokens(c.inputTokens)}</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums">{tokens(c.outputTokens)}</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-slate-500">{formatDuration(c.durationMs)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Tokens as reported by the provider (— = not reported). Cost is not shown: no verified pricing is configured.
      </p>
    </section>
  )
}

/** Output, error, steps, logs, metrics and artifacts of one execution. */
export function ExecutionDetailView({ detail, compact = false }: { detail: ExecutionDetail; compact?: boolean }) {
  const e = detail.execution
  if (!e) return null
  const explanation = explainFailure(e.error?.code)
  const m = detail.metrics
  const calls = detail.modelCalls ?? []
  const live = !e.output && Boolean(detail.streamText)

  return (
    <div className="space-y-4">
      {live && (
        <section aria-live="polite">
          <h4 className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <Loader2 className="h-3 w-3 animate-spin text-forge" /> Live output
          </h4>
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-bg p-3 text-xs text-slate-800">
            {detail.streamText}
            <span className="ml-0.5 inline-block h-3 w-1.5 animate-pulse bg-forge align-middle" />
          </pre>
        </section>
      )}

      {e.output && (
        <section>
          <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Output</h4>
          {e.output.provider?.simulated && (
            <p className="mb-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
              Development mock provider — this is not a real model response.
            </p>
          )}
          {e.output.format === 'markdown' && e.output.text.trim() ? (
            // Tables, lists and headings an agent writes are shown as such, not as symbols.
            <MarkdownOutput content={e.output.text} filename="agent-answer.md" />
          ) : (
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
              {e.output.text || '(empty output)'}
            </pre>
          )}
          {e.output.truncated && (
            <p className="mt-1 text-xs text-slate-500">Output truncated to the configured limit.</p>
          )}
          {e.output.unavailableTools.length > 0 && (
            <p className="mt-1 text-xs text-amber-700">
              Not available in this runtime (skipped): {e.output.unavailableTools.join(', ')}
            </p>
          )}
        </section>
      )}

      <ModelInfo e={e} calls={calls} />

      {e.error && (
        <section className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
          <p className="text-xs font-semibold text-rose-700">
            {e.error.code}
            {e.error.message ? `: ${e.error.message}` : ''}
          </p>
          {explanation && <p className="mt-1 text-xs text-rose-600">{explanation}</p>}
        </section>
      )}

      {calls.length > 0 && <ModelCallsTable calls={calls} />}

      {detail.steps.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Steps</h4>
          <ol className="space-y-1">
            {detail.steps.map((s) => (
              <li key={s.id} className="flex items-start gap-2 rounded-lg border border-slate-100 bg-white px-2.5 py-1.5 text-xs">
                <StepIcon status={s.status} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-ink">{s.name}</span>
                    <span className="shrink-0 text-xs text-slate-400">
                      {s.type} · {formatDuration(s.durationMs)}
                    </span>
                  </div>
                  {s.error && <p className="mt-0.5 text-xs text-rose-600">{s.error}</p>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section>
        <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
          Logs <span className="font-normal normal-case text-slate-400">({detail.logs.length})</span>
        </h4>
        {detail.logs.length === 0 ? (
          <p className="text-xs text-slate-500">No log entries yet.</p>
        ) : (
          <div className={cn('overflow-auto rounded-xl border border-slate-200 bg-[#0F1222] p-2.5 font-mono text-xs', compact ? 'max-h-48' : 'max-h-80')}>
            {detail.logs.map((l) => (
              <div key={l.id} className="flex gap-2 leading-5">
                <span className="shrink-0 text-slate-500">{new Date(l.loggedAt).toLocaleTimeString()}</span>
                <span className={cn('w-10 shrink-0 font-bold', LEVEL_STYLES[l.level] ?? 'text-slate-300')}>{l.level}</span>
                <span className="shrink-0 text-emerald-300">{l.event}</span>
                <span className="min-w-0 break-words text-slate-200">{l.message}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {m && (
        <section>
          <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Metrics</h4>
          <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            {[
              ['Duration', formatDuration(m.durationMs)],
              ['Queue wait', formatDuration(m.queueWaitMs)],
              ['Engine time', formatDuration(m.engineLatencyMs)],
              ['Steps', String(m.stepCount)],
              ['Tool calls', String(m.toolCallCount)],
              ['Output', m.outputSizeBytes === null ? '—' : `${m.outputSizeBytes} B`],
              ['Tokens', m.tokens.reported ? `${m.tokens.input} in / ${m.tokens.output} out` : 'Not reported'],
              ['Model calls', m.modelCallCount == null ? '—' : String(m.modelCallCount)],
              ['Cost', m.cost ? `$${m.cost.estimatedUsd.toFixed(4)} (${m.cost.pricingVersion})` : 'Not available'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-slate-100 bg-white px-2.5 py-1.5">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className="font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-xs text-slate-400">
            Only measured values are shown. Cost appears only when verified pricing is configured; CPU and memory
            are not measured per execution.
          </p>
        </section>
      )}

      {detail.artifacts.length > 0 && (
        <section>
          <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Artifacts</h4>
          <div className="space-y-1.5">
            {detail.artifacts.map((a) => (
              <ArtifactDownloadButton key={a.id} artifact={a} />
            ))}
          </div>
        </section>
      )}

      {detail.error && <p className="text-xs text-rose-600">{detail.error}</p>}
    </div>
  )
}
