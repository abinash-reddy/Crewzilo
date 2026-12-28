import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GitBranch,
  History,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Rocket,
} from 'lucide-react'
import {
  agentsApi,
  describeApiError,
  isLiveAgentId,
  type AgentVersion,
  type ManagedAgent,
  type PublishingRecord,
} from '@/features/agents/api/agentsApi'
import { AgentConfirmationModal } from '@/features/agents/components/AgentConfirmationModal'
import { parseChangelogLines } from '@/features/version-management/utils/changelog'
import { cn } from '@/lib/utils'

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

const STATUS_STYLE: Record<string, string> = {
  published: 'border-emerald-200 bg-emerald-50 text-forge-bright',
  draft: 'border-emerald-200 bg-emerald-50 text-emerald-600',
  archived: 'border-slate-200 bg-slate-50 text-slate-500',
  failed: 'border-rose-200 bg-rose-50 text-rose-600',
}

type Pending =
  | { kind: 'publish'; version: AgentVersion }
  | { kind: 'rollback'; version: AgentVersion }
  | { kind: 'archive'; version: AgentVersion }

export function LiveVersionManager({ initialAgentId }: { initialAgentId: string | null }) {
  const [agents, setAgents] = useState<ManagedAgent[]>([])
  const [agentsState, setAgentsState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [agentsError, setAgentsError] = useState<string | null>(null)
  const [agentId, setAgentId] = useState<string | null>(isLiveAgentId(initialAgentId) ? initialAgentId : null)
  const [versions, setVersions] = useState<AgentVersion[] | null>(null)
  const [history, setHistory] = useState<PublishingRecord[] | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    agentsApi
      .list({ limit: 100, sortBy: 'updatedAt', sortOrder: 'desc' })
      .then((res) => {
        if (cancelled) return
        const editable = res.items.filter((a) => a.permissions.canEdit)
        setAgents(editable)
        setAgentsState('ready')
        setAgentId((cur) => (cur && editable.some((a) => a.id === cur) ? cur : editable[0]?.id ?? null))
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setAgentsError(describeApiError(err, 'Could not load your agents.'))
        setAgentsState('error')
      })
    return () => {
      cancelled = true
    }
  }, [attempt])

  const agent = useMemo(() => agents.find((a) => a.id === agentId) ?? null, [agents, agentId])

  const loadDetail = useCallback(async (id: string) => {
    try {
      const [v, h, a] = await Promise.all([
        agentsApi.listVersions(id, { limit: 100 }),
        agentsApi.publishingHistory(id, { limit: 50 }),
        agentsApi.get(id),
      ])
      setVersions(v.items)
      setHistory(h.records)
      setAgents((list) => list.map((x) => (x.id === id ? a.agent : x)))
      setDetailError(null)
    } catch (err) {
      setDetailError(describeApiError(err, 'Could not load versions.'))
    }
  }, [])

  useEffect(() => {
    if (!agentId) return
    void loadDetail(agentId)
  }, [agentId, loadDetail])

  const confirm = async () => {
    if (!pending || !agent) return
    setBusy(true)
    setFeedback(null)
    const v = pending.version
    try {
      if (pending.kind === 'publish') {
        if (agent.status === 'published') {
          await agentsApi.publishVersion(agent.id, v.id)
          setFeedback({ ok: true, text: `v${v.versionNumber} is now the current release.` })
        } else {
          await agentsApi.publish(agent.id, { versionId: v.id })
          setFeedback({
            ok: true,
            text: `Agent published with v${v.versionNumber}. It is listed in the marketplace; nothing was deployed or run.`,
          })
        }
      } else if (pending.kind === 'rollback') {
        const { version } = await agentsApi.rollbackVersion(agent.id, v.id)
        setFeedback({
          ok: true,
          text: `Rolled back: v${version.versionNumber} was created from v${v.versionNumber} and is now current. History is preserved.`,
        })
      } else {
        await agentsApi.updateVersion(agent.id, v.id, { status: 'archived' })
        setFeedback({ ok: true, text: `v${v.versionNumber} archived.` })
      }
      await loadDetail(agent.id)
    } catch (err) {
      setFeedback({ ok: false, text: describeApiError(err, 'The server rejected this action.') })
    } finally {
      setBusy(false)
      setPending(null)
    }
  }

  if (agentsState === 'loading') {
    return (
      <div role="status" className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500 shadow-card">
        <Loader2 className="h-4 w-4 animate-spin text-forge" /> Loading your agents…
      </div>
    )
  }
  if (agentsState === 'error') {
    return (
      <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-10 text-center shadow-card">
        <AlertTriangle className="mx-auto h-7 w-7 text-rose-500" />
        <p className="mt-2 text-sm font-semibold">Could not load your agents</p>
        <p className="text-xs text-slate-500">{agentsError}</p>
        <button
          type="button"
          onClick={() => {
            setAgentsState('loading')
            setAttempt((n) => n + 1)
          }}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-forge px-3 py-1.5 text-xs font-semibold text-on-primary cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </div>
    )
  }
  if (agents.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center shadow-card">
        <p className="font-display text-sm font-bold text-ink">No agents you can version yet</p>
        <p className="mt-1 text-xs text-slate-500">Create an agent in the Agent Studio, then manage its versions here.</p>
        <Link to="/dev/agents/new" className="mt-3 inline-block rounded-lg bg-forge px-3 py-1.5 text-xs font-semibold text-on-primary">
          Create an agent
        </Link>
      </div>
    )
  }

  const can = agent?.permissions ?? { canEdit: false, canPublish: false, canDelete: false }
  const archived = agent?.status === 'archived'

  const confirmCopy =
    pending?.kind === 'publish'
      ? {
          title: `Publish v${pending.version.versionNumber}?`,
          description:
            agent?.status === 'published'
              ? 'This version becomes the current release and the previous current version is archived. The version is then immutable. Nothing is deployed or run.'
              : 'This publishes the agent with this version and lists it in the marketplace. The server checks that required details are complete. Nothing is deployed or run.',
          confirmLabel: 'Publish',
          destructive: false,
        }
      : pending?.kind === 'rollback'
        ? {
            title: `Roll back to v${pending.version.versionNumber}?`,
            description:
              'A new version is created from this release and becomes current. No existing version is edited or deleted.',
            confirmLabel: 'Roll back',
            destructive: false,
          }
        : {
            title: `Archive v${pending?.version.versionNumber ?? ''}?`,
            description: 'Archived versions stay in history and can still be used as a rollback source if they were released.',
            confirmLabel: 'Archive',
            destructive: true,
          }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <label htmlFor="live-version-agent" className="text-xs font-semibold text-slate-600">
            Agent
          </label>
          <select
            id="live-version-agent"
            value={agentId ?? ''}
            onChange={(e) => {
              setAgentId(e.target.value)
              setVersions(null)
              setHistory(null)
              setFeedback(null)
              setShowCreate(false)
            }}
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium"
          >
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.status})
              </option>
            ))}
          </select>
        </div>
        {agent && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>
              Current release:{' '}
              <strong className="text-ink">
                {agent.currentVersion?.versionNumber ? `v${agent.currentVersion.versionNumber}` : 'none'}
              </strong>
            </span>
            {can.canEdit && !archived && (
              <button
                type="button"
                onClick={() => setShowCreate((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forge px-3 py-1.5 text-xs font-semibold text-on-primary cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> New version
              </button>
            )}
          </div>
        )}
      </div>

      {archived && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          This agent is archived: versions are read-only.
        </p>
      )}

      {feedback && (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={cn(
            'flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium',
            feedback.ok ? 'border-teal-200 bg-teal-50/80 text-forge' : 'border-rose-200 bg-rose-50 text-rose-700'
          )}
        >
          <span className="flex items-center gap-2">
            {feedback.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            {feedback.text}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {showCreate && agent && (
        <CreateVersionForm
          agentId={agent.id}
          onCancel={() => setShowCreate(false)}
          onCreated={async (v) => {
            setShowCreate(false)
            setFeedback({ ok: true, text: `Draft v${v.versionNumber} created from the agent's saved configuration.` })
            await loadDetail(agent.id)
          }}
        />
      )}

      {detailError && (
        <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          <span>{detailError}</span>
          {agentId && (
            <button type="button" onClick={() => void loadDetail(agentId)} className="font-semibold underline cursor-pointer">
              Retry
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <section aria-label="Version history" className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-8">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <GitBranch className="h-4 w-4 text-forge" /> Version history
          </h2>
          {versions === null ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading versions…
            </p>
          ) : versions.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No versions yet. Create one to snapshot the agent's saved configuration.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {versions.map((v) => {
                const released = v.publishedAt !== null
                const canRollback = can.canPublish && !archived && released && !v.isCurrent
                const canPublishThis = can.canPublish && !archived && v.status === 'draft'
                const canArchive =
                  !archived && !v.isCurrent && v.status !== 'archived' && (v.status === 'draft' ? can.canEdit : can.canPublish)
                const open = expanded === v.id
                return (
                  <li key={v.id} className="rounded-xl border border-slate-200/80 p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                          v{v.versionNumber}
                          <span className={cn('rounded-full border px-2 py-0.5 text-xs font-semibold capitalize', STATUS_STYLE[v.status])}>
                            {v.status}
                          </span>
                          {v.isCurrent && (
                            <span className="rounded-full bg-forge px-2 py-0.5 text-xs font-semibold text-on-primary">Current</span>
                          )}
                        </p>
                        {v.title && <p className="text-xs text-slate-600">{v.title}</p>}
                        <p className="mt-0.5 text-xs text-slate-400">
                          Created {fmt(v.createdAt)}
                          {v.createdBy?.username ? ` by @${v.createdBy.username}` : ''}
                          {v.publishedAt ? ` · Released ${fmt(v.publishedAt)}` : ''}
                          {v.sourceVersion?.versionNumber ? ` · Rolled back from v${v.sourceVersion.versionNumber}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {canPublishThis && (
                          <button
                            type="button"
                            onClick={() => setPending({ kind: 'publish', version: v })}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-forge-bright hover:bg-emerald-50 cursor-pointer"
                          >
                            <Rocket className="h-3 w-3" /> Publish
                          </button>
                        )}
                        {canRollback && (
                          <button
                            type="button"
                            onClick={() => setPending({ kind: 'rollback', version: v })}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-forge hover:bg-emerald-50 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" /> Roll back
                          </button>
                        )}
                        {canArchive && (
                          <button
                            type="button"
                            onClick={() => setPending({ kind: 'archive', version: v })}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <Archive className="h-3 w-3" /> Archive
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpanded(open ? null : v.id)}
                          aria-expanded={open}
                          aria-label={open ? 'Hide version details' : 'Show version details'}
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                        >
                          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    {open && (
                      <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                        {v.changelog && <p>{v.changelog}</p>}
                        {v.changelogEntries.length > 0 && (
                          <ul className="list-disc pl-5">
                            {v.changelogEntries.map((e, i) => (
                              <li key={i}>
                                <span className="font-semibold">{e.category}:</span> {e.text}
                              </li>
                            ))}
                          </ul>
                        )}
                        {v.snapshot && (
                          <>
                            <p>
                              <span className="font-semibold">Model:</span>{' '}
                              {[v.snapshot.modelConfig.modelProvider, v.snapshot.modelConfig.modelVariant].filter(Boolean).join(' · ') ||
                                'not set'}
                            </p>
                            <p className="line-clamp-3">
                              <span className="font-semibold">System prompt:</span> {v.snapshot.systemPrompt || 'empty'}
                            </p>
                          </>
                        )}
                        {v.status !== 'draft' && <p className="text-xs text-slate-400">Released versions are immutable.</p>}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section aria-label="Publishing history" className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card xl:col-span-4">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-ink">
            <History className="h-4 w-4 text-forge" /> Publishing history
          </h2>
          {history === null ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </p>
          ) : history.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No publishing activity yet.</p>
          ) : (
            <ol className="mt-4 space-y-3 border-l-2 border-emerald-100 pl-4">
              {history.map((r) => (
                <li key={r.id} className="text-xs">
                  <p className="font-semibold capitalize text-ink">
                    {r.action.replace('_', ' ')}
                    {r.version?.versionNumber ? ` · v${r.version.versionNumber}` : ''}
                  </p>
                  <p className="text-slate-400">
                    {fmt(r.createdAt)}
                    {r.actor?.username ? ` · @${r.actor.username}` : ''}
                  </p>
                  {r.notes && <p className="mt-0.5 text-slate-600">{r.notes}</p>}
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-xs text-slate-400">
            Publishing lists an agent in the marketplace. There are no deployment environments yet.
          </p>
        </section>
      </div>

      <AgentConfirmationModal
        open={pending !== null}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        destructive={confirmCopy.destructive}
        busy={busy}
        onCancel={() => {
          if (!busy) setPending(null)
        }}
        onConfirm={() => void confirm()}
      />
    </div>
  )
}

function CreateVersionForm({
  agentId,
  onCancel,
  onCreated,
}: {
  agentId: string
  onCancel: () => void
  onCreated: (v: AgentVersion) => void | Promise<void>
}) {
  const [versionNumber, setVersionNumber] = useState('')
  const [title, setTitle] = useState('')
  const [changelog, setChangelog] = useState('')
  const [entries, setEntries] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { version } = await agentsApi.createVersion(agentId, {
        ...(versionNumber.trim() ? { versionNumber: versionNumber.trim() } : {}),
        title: title.trim() || null,
        changelog: changelog.trim() || null,
        changelogEntries: parseChangelogLines(entries),
      })
      await onCreated(version)
    } catch (err) {
      setError(describeApiError(err, 'Could not create the version.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-card">
      <h3 className="font-display text-sm font-bold text-ink">New draft version</h3>
      <p className="mt-0.5 text-xs text-slate-500">
        Snapshots the agent's saved configuration (prompt, model, workflow, tools). Save changes in the Agent Studio first.
      </p>
      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-600">
          Version number
          <input
            value={versionNumber}
            onChange={(e) => setVersionNumber(e.target.value)}
            placeholder="Automatic (next patch)"
            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
          />
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            placeholder="e.g. Faster research summaries"
            className="mt-1 h-9 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal"
          />
        </label>
      </div>
      <label className="mt-3 block text-xs font-semibold text-slate-600">
        Release notes
        <textarea
          value={changelog}
          onChange={(e) => setChangelog(e.target.value)}
          rows={2}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal"
        />
      </label>
      <label className="mt-3 block text-xs font-semibold text-slate-600">
        Changelog entries (one per line; start with Added:, Improved: or Fixed:)
        <textarea
          value={entries}
          onChange={(e) => setEntries(e.target.value)}
          rows={3}
          placeholder={'Added: CSV export\nFixed: empty input handling'}
          className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-normal"
        />
      </label>
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-forge px-4 py-2 text-xs font-semibold text-on-primary disabled:opacity-60 cursor-pointer"
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Create draft
        </button>
        <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">
          Cancel
        </button>
      </div>
    </form>
  )
}
