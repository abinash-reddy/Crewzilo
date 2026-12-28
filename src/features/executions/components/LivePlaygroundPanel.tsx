import { brand } from '@/config/brand'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Coins, Info, Loader2, Play, Radio, Square } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { AgentFlow } from '@/features/agents/components/AgentFlow'
import { cn } from '@/lib/utils'
import { aiApi, formatContext, type AiModel } from '@/features/ai/api/aiApi'
import { agentsApi, describeApiError, isLiveAgentId, marketplaceApi, type AgentVersion, type ManagedAgent } from '@/features/agents/api/agentsApi'
import { loadRunnableAgents } from '@/features/executions/utils/runnableAgents'
import {
  describeExecutionError,
  executionsApi,
  isTerminalStatus,
  type ExecutionCapabilities,
} from '@/features/executions/api/executionsApi'
import { ExecutionDetailView, ExecutionStatusBadge } from '@/features/executions/components/ExecutionDetailView'
import { PayToRunDialog } from '@/features/executions/components/PayToRunDialog'
import { RunPaymentNote } from '@/features/executions/components/RunPaymentNote'
import { useLiveRun } from '@/features/executions/hooks/useLiveRun'
import { useExecutionRunStore } from '@/features/executions/store/useExecutionStores'
import { executionBlocker } from '@/features/executions/utils/executionBlocker'

/** The example requests an agent's author wrote; choosing one fills in the message. */
function StarterPrompts({ prompts, onPick }: { prompts: string[] | undefined; onPick: (prompt: string) => void }) {
  if (!prompts || prompts.length === 0) return null
  return (
    <div role="group" aria-label="Example requests" className="tone-gold rounded-2xl border tone-border bg-[var(--tone-soft)] p-3">
      <p className="text-sm font-semibold text-ink">Not sure what to ask? Try one of these.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPick(prompt)}
            className="rounded-2xl border border-line bg-white px-3 py-1.5 text-left text-sm text-ink hover:border-ink cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Who is ready when the page opens: the last one used, else one that costs nothing, else the first. */
function firstChoice(items: ManagedAgent[], lastUsed: string | undefined): ManagedAgent | undefined {
  const able = items.filter((a) => a.status !== 'archived' && (a.status === 'published' || a.permissions.canEdit))
  return able.find((a) => a.id === lastUsed) ?? able.find((a) => a.permissions.canEdit || !a.pricing.priceAda) ?? able[0]
}

export function LivePlaygroundPanel({ initialAgentId }: { initialAgentId?: string | null }) {
  const [caps, setCaps] = useState<ExecutionCapabilities | null>(null)
  const [capsError, setCapsError] = useState<string | null>(null)
  const [agents, setAgents] = useState<ManagedAgent[] | null>(null)
  const [agentsError, setAgentsError] = useState<string | null>(null)
  const [agentId, setAgentId] = useState<string>(isLiveAgentId(initialAgentId) ? String(initialAgentId) : '')
  const [versions, setVersions] = useState<{ agentId: string; items: AgentVersion[] } | null>(null)
  const [versionId, setVersionId] = useState('')
  const location = useLocation()
  const [message, setMessage] = useState(() => {
    const task = (location.state as { task?: unknown } | null)?.task
    return typeof task === 'string' ? task : ''
  })
  const [timeoutSec, setTimeoutSec] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [models, setModels] = useState<AiModel[] | null>(null)
  const [modelsError, setModelsError] = useState<string | null>(null)
  /** "" = the agent's own model; otherwise "provider:modelId". */
  const [modelChoice, setModelChoice] = useState('')

  const { run, active } = useLiveRun()
  const { execution, submitting, submitError, cancelling } = run

  const loadVersions = useCallback((id: string) => {
    if (!id) return
    agentsApi
      .listVersions(id)
      .then((res) => setVersions({ agentId: id, items: res.items }))
      .catch(() => setVersions({ agentId: id, items: [] }))
  }, [])

  useEffect(() => {
    let alive = true
    executionsApi
      .capabilities()
      .then((c) => alive && setCaps(c))
      .catch((err) => alive && setCapsError(describeExecutionError(err, 'Could not load execution capabilities')))
    loadRunnableAgents(initialAgentId)
      .then((items) => {
        if (!alive) return
        setAgents(items)
        const initial =
          items.find((a) => a.id === initialAgentId) ??
          firstChoice(items, useExecutionRunStore.getState().execution?.agent.id ?? undefined)
        if (!initial) return
        setAgentId(initial.id)
        if (initial.permissions.canEdit) loadVersions(initial.id)
      })
      .catch((err) => alive && setAgentsError(describeApiError(err, 'Could not load the agents')))
    aiApi
      .models()
      .then((r) => alive && setModels(r.models))
      .catch((err) => alive && setModelsError(describeExecutionError(err, 'Could not load the model catalog')))
    return () => {
      alive = false
    }
  }, [initialAgentId, loadVersions])

  const runnable = useMemo(() => (agents ?? []).filter((a) => a.status !== 'archived'), [agents])
  const agent = runnable.find((a) => a.id === agentId)
  const versionOptions = useMemo(() => {
    if (!agent || versions?.agentId !== agent.id) return []
    return versions.items.filter((v) => v.status !== 'failed' && (v.publishedAt || agent.permissions.canEdit))
  }, [agent, versions])

  const toolsQuery = useQuery({
    queryKey: ['agent-tool-names', agent?.id],
    queryFn: async () =>
      agent!.permissions.canEdit
        ? (await agentsApi.listTools(agent!.id)).tools.filter((t) => t.isEnabled).map((t) => t.toolName)
        : (await marketplaceApi.get(agent!.id)).agent.tools.map((t) => t.toolName),
    enabled: Boolean(agent),
    staleTime: 60_000,
    retry: false,
  })

  const blocker = executionBlocker(agent, caps)
  const hardBlocked = Boolean(caps && (!caps.executionEnabled || (agent && agent.status !== 'published' && !agent.permissions.canEdit)))
  const agentModel = agent?.config ? [agent.config.modelProvider, agent.config.modelVariant].filter(Boolean).join(' · ') : ''
  const canOverride = Boolean(agent?.permissions.canEdit)
  const chosen = models?.find((m) => `${m.provider}:${m.id}` === modelChoice)
  const defaultModel = models?.find(
    (m) =>
      m.providerLabel.toLowerCase() === (agent?.config?.modelProvider ?? '').toLowerCase() &&
      (m.displayName.toLowerCase() === (agent?.config?.modelVariant ?? '').toLowerCase() ||
        m.id === agent?.config?.modelVariant)
  )
  const shownModel = chosen ?? defaultModel

  // A finished run of another agent makes way for the one chosen now.
  const showRun = Boolean(execution && (active || !agent || execution.agent.id === agent.id))

  const price = agent?.pricing.priceAda && agent.pricing.priceAda > 0 ? agent.pricing.priceAda : null

  const maxInput = caps?.limits.maxInputChars ?? 20_000
  const maxTimeoutSec = Math.floor((caps?.limits.maxTimeoutMs ?? 120_000) / 1000)

  const onPickAgent = (id: string) => {
    setAgentId(id)
    setVersionId('')
    setModelChoice('')
    setFormError(null)
    if (runnable.find((a) => a.id === id)?.permissions.canEdit) loadVersions(id)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!agent) return setFormError('Choose an agent to run.')
    const text = message.trim()
    if (!text) return setFormError('Enter a message for the agent.')
    if (text.length > maxInput) return setFormError(`Message is too long (max ${maxInput} characters).`)
    let config: { timeoutMs: number } | undefined
    if (timeoutSec) {
      const s = Number(timeoutSec)
      if (!Number.isInteger(s) || s < 1 || s > maxTimeoutSec)
        return setFormError(`Timeout must be a whole number between 1 and ${maxTimeoutSec} seconds.`)
      config = { timeoutMs: s * 1000 }
    }
    const model = chosen && canOverride ? { provider: chosen.provider, model: chosen.id } : undefined
    await run.submit({ agentId: agent.id, versionId: versionId || undefined, message: text, config, model })
  }

  return (
    <div className="space-y-5">
      {runnable.length > 0 && (
        <section aria-labelledby="pick-agent">
          <h2 id="pick-agent" className="type-title text-ink">Who should do it?</h2>
          <div role="group" aria-label="Agents you can run" className="-mx-1 mt-3 flex gap-3 overflow-x-auto px-1 pb-3 pt-1">
            {runnable.map((a) => {
              const selected = a.id === agentId
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onPickAgent(a.id)}
                  className={cn(
                    'w-36 shrink-0 overflow-hidden rounded-2xl border-2 bg-white text-left shadow-card transition-transform duration-200 cursor-pointer',
                    selected ? 'border-ink' : 'border-transparent hover:-translate-y-1'
                  )}
                >
                  <AgentPortrait agent={a} className="h-32 w-full rounded-none" />
                  <span className="block px-3 py-2.5">
                    <span className="block truncate text-sm font-bold text-ink">{a.name}</span>
                    <span className="block truncate text-sm text-ink-soft">
                      {a.permissions.canEdit ? 'Yours, free' : a.pricing.priceAda ? `${a.pricing.priceAda} ADA per run` : 'Free'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}

    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-start">
      <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card xl:col-span-5">
        <div className="flex items-center gap-4">
          {agent && <AgentPortrait agent={agent} className="h-24 w-24 shrink-0" />}
          <div className="min-w-0">
            <h2 className="font-brand text-xl font-bold leading-tight text-ink">{agent ? `Your task for ${agent.name}` : 'Your task'}</h2>
            <p className="mt-1 line-clamp-3 text-sm leading-snug text-ink-soft">
              {agent ? agent.shortDescription : `Runs on the ${brand.name} execution engine. Results are stored in your execution history.`}
            </p>
          </div>
        </div>

        {capsError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{capsError}</p>}
        {caps?.providerMode === 'mock' && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Development engine: responses come from a labelled mock provider, not a real model.
          </p>
        )}

        <label className="block text-sm font-semibold text-slate-700">
          Agent
          {agents === null && !agentsError ? (
            <span className="mt-1 flex items-center gap-2 text-sm font-normal text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading agents…
            </span>
          ) : (
            <select
              value={agentId}
              onChange={(e) => onPickAgent(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-normal"
            >
              <option value="">Select an agent…</option>
              {runnable.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} · {a.status}
                  {a.workspace?.name ? ` · ${a.workspace.name}` : ''}
                </option>
              ))}
            </select>
          )}
        </label>
        {agentsError && <p className="text-sm text-rose-600">{agentsError}</p>}
        {agents !== null && runnable.length === 0 && (
          <p className="text-sm text-slate-500">
            There are no agents to run yet. <Link to="/dev/agents/new" className="font-semibold text-forge">Create one in Agent Builder</Link>.
          </p>
        )}

        {agent?.permissions.canEdit && (
          <label className="block text-sm font-semibold text-slate-700">
            Version
            <select
              value={versionId}
              onChange={(e) => setVersionId(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-normal"
            >
              <option value="">
                {agent.status === 'published' ? 'Current published version' : 'Latest version (test mode)'}
              </option>
              {versionOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.versionNumber} · {v.publishedAt ? (v.isCurrent ? 'live' : 'released') : 'draft — test mode'}
                </option>
              ))}
            </select>
          </label>
        )}

        {agent && (
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-700">
              Model
              {canOverride ? (
                <select
                  value={modelChoice}
                  onChange={(e) => setModelChoice(e.target.value)}
                  disabled={models === null && !modelsError}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm font-normal"
                >
                  <option value="">Agent default{agentModel ? ` (${agentModel})` : ''}</option>
                  {(models ?? []).map((m) => (
                    <option key={`${m.provider}:${m.id}`} value={`${m.provider}:${m.id}`} disabled={!m.available}>
                      {m.providerLabel} · {m.displayName}
                      {m.available ? '' : ' — unavailable'}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="mt-1 block rounded-lg border border-slate-100 bg-slate-50 px-2 py-2 text-sm font-normal text-slate-600">
                  {agentModel ? `${agentModel} (chosen by the agent's author)` : "Chosen by the agent's author"}
                </span>
              )}
            </label>
            {modelsError && <p className="text-sm text-rose-600">{modelsError}</p>}
            {shownModel && (
              <p className="text-sm text-slate-500">
                Context: {formatContext(shownModel.contextWindow)} · Tools: {shownModel.supportsTools ? 'yes' : 'no'} ·
                Streaming: {shownModel.supportsStreaming ? 'yes' : 'no'} ·{' '}
                {shownModel.generationVerifiedAt ? `verified on this platform ${shownModel.generationVerifiedAt}` : 'not yet verified on this platform'}
              </p>
            )}
          </div>
        )}

        {agent && price !== null && (
          <p className="flex items-start gap-2 rounded-xl bg-gold-soft px-3 py-2.5 text-sm text-ink">
            <Coins className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            {agent.permissions.canEdit ? (
              <span>
                Others pay <strong>{price} ADA</strong> per run. Running your own agent is free.
              </span>
            ) : (
              <span>
                <strong>{price} ADA per run.</strong> You choose how to pay after you press Run: from your credits or
                with Cardano. You are only charged when the run finishes.
              </span>
            )}
          </p>
        )}

        {blocker && (
          <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {blocker}
          </p>
        )}

        <StarterPrompts prompts={agent?.starterPrompts} onPick={setMessage} />

        <label className="block text-sm font-semibold text-slate-700">
          Message
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
            placeholder="Ask the agent something…"
            className="mt-1 w-full resize-y rounded-lg border border-slate-200 p-2 text-sm font-normal"
          />
          <span className={`block text-right text-sm font-normal ${message.length > maxInput ? 'text-rose-600' : 'text-slate-400'}`}>
            {message.length} / {maxInput}
          </span>
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Timeout (seconds, optional — max {maxTimeoutSec})
          <input
            value={timeoutSec}
            onChange={(e) => setTimeoutSec(e.target.value)}
            inputMode="numeric"
            placeholder={`${Math.round((caps?.limits.defaultTimeoutMs ?? 60_000) / 1000)}`}
            className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-2 text-sm font-normal"
          />
        </label>

        {(formError || submitError) && <p className="text-sm text-rose-600">{formError ?? submitError}</p>}

        <button
          type="submit"
          disabled={submitting || active || hardBlocked || !agent}
          className="btn-gold inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[0.95rem] font-bold disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
          {submitting ? 'Submitting…' : active ? 'Run in progress…' : 'Run agent'}
        </button>
      </form>

      {run.quote && <PayToRunDialog quote={run.quote} onPay={run.payAndRun} onClose={run.dismissQuote} />}

      <section aria-label="Run" className="min-h-[320px] rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card xl:col-span-7">
        {!showRun || !execution ? (
          agent ? (
            <div>
              <h2 className="font-brand text-xl font-bold text-ink">How {agent.name} works</h2>
              <p className="mt-1 text-sm text-ink-soft">Press Run and each step, tool call and the answer appear here as they happen.</p>
              <div className="mt-6">
                <AgentFlow
                  agent={agent}
                  tools={toolsQuery.data ?? null}
                  priceAda={agent.pricing.priceAda}
                  free={agent.permissions.canEdit}
                />
              </div>
              <AgentPortrait agent={agent} bare className="mx-auto mt-6 h-52 w-52" />
            </div>
          ) : (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
              <p className="text-base font-semibold text-ink">No agent chosen</p>
              <p className="mt-1 max-w-sm text-sm text-ink-soft">Choose an agent and send a message. Its steps and answer appear here.</p>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <ExecutionStatusBadge status={execution.status} />
                  <span className="rounded-full border border-slate-200 px-2 py-0.5 text-sm font-semibold text-slate-500">
                    {execution.mode === 'test' ? 'TEST MODE' : 'RELEASE'}
                  </span>
                  {run.streaming && (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-forge">
                      <Radio className="h-3 w-3" /> Live
                    </span>
                  )}
                  {execution.cancelRequested && !isTerminalStatus(execution.status) && (
                    <span className="text-sm font-semibold text-amber-600">Cancelling…</span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm text-slate-500">
                  {execution.agent.name} {execution.version?.versionNumber ? `v${execution.version.versionNumber}` : ''} ·{' '}
                  <span className="font-mono">{execution.id}</span>
                </p>
                {run.replayed && <p className="text-sm text-slate-400">Existing execution returned for this request.</p>}
                <div className="mt-2 empty:hidden">
                  <RunPaymentNote executionId={execution.id} status={execution.status} />
                </div>
              </div>
              {active && (
                <button
                  type="button"
                  onClick={() => void run.cancel()}
                  disabled={cancelling || execution.cancelRequested}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 px-3 text-sm font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                >
                  {cancelling ? <Loader2 className="h-3 w-3 animate-spin" /> : <Square className="h-3 w-3" />}
                  Cancel
                </button>
              )}
            </div>
            {execution.status === 'queued' && (
              <p className="text-sm text-slate-500">Waiting for a worker to pick this run up…</p>
            )}
            <ExecutionDetailView detail={run} compact />
            <Link to="/app/runs" className="inline-block text-sm font-semibold text-forge">
              View in Execution Monitoring →
            </Link>
          </div>
        )}
      </section>
    </div>
    </div>
  )
}
