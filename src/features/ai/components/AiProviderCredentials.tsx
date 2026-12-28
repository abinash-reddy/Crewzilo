import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, ArrowRightLeft, CheckCircle2, KeyRound, Loader2, RefreshCw, ShieldCheck, Trash2, XCircle } from 'lucide-react'
import { ApiError } from '@/features/auth/api/authorizedRequest'
import {
  aiApi,
  type AiCredential,
  type AiProvider,
  type AiProviderId,
  type ProvidersResponse,
} from '@/features/ai/api/aiApi'
import { cn } from '@/lib/utils'

/**
 * The caller's own provider keys (Step 7). A key is typed once, sent to the API
 * over HTTPS, encrypted server-side (AES-256-GCM) and never shown again: the
 * page only ever receives a masked hint. Nothing is kept in browser storage.
 */

const SERVER_TEXT: Record<string, string> = {
  valid: 'Server key valid',
  invalid: 'Server key rejected',
  error: 'Server key could not be checked',
  unreachable: 'Provider unreachable',
  not_configured: 'No server key',
  unknown: 'Server status unknown',
}

const VALIDATION: Record<AiCredential['validationStatus'], { text: string; cls: string }> = {
  valid: { text: 'Valid', cls: 'border-green-200 bg-green-50 text-[#0F8A5F]' },
  invalid: { text: 'Rejected', cls: 'border-rose-200 bg-rose-50 text-rose-600' },
  error: { text: 'Check failed', cls: 'border-amber-200 bg-amber-50 text-amber-700' },
  unchecked: { text: 'Not checked', cls: 'border-slate-200 bg-slate-50 text-slate-500' },
}

const message = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message || fallback : err instanceof Error ? err.message : fallback

function ProviderCard({
  provider,
  credential,
  storageEnabled,
  onChanged,
}: {
  provider: AiProvider
  credential: AiCredential | undefined
  storageEnabled: boolean
  onChanged: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [apiKey, setApiKey] = useState('')
  const [busy, setBusy] = useState<null | 'save' | 'check' | 'delete'>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const lastCall = provider.server.lastCall
  const quotaProblem = lastCall?.errorCode === 'PROVIDER_QUOTA_EXHAUSTED'

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const key = apiKey.trim()
    if (key.length < 8) return setError('Paste the full API key.')
    setBusy('save')
    setError(null)
    try {
      if (credential) await aiApi.updateCredential(credential.id, { apiKey: key })
      else await aiApi.createCredential({ provider: provider.id, apiKey: key })
      setApiKey('')
      setEditing(false)
      onChanged()
    } catch (err) {
      setError(message(err, 'Could not save the key'))
    } finally {
      setBusy(null)
    }
  }

  const check = async () => {
    if (!credential) return
    setBusy('check')
    setError(null)
    try {
      await aiApi.validateCredential(credential.id)
      onChanged()
    } catch (err) {
      setError(message(err, 'Could not check the key'))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!credential) return
    setBusy('delete')
    setError(null)
    try {
      await aiApi.deleteCredential(credential.id)
      setConfirmDelete(false)
      onChanged()
    } catch (err) {
      setError(message(err, 'Could not remove the key'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-ink">{provider.label}</h3>
          <p className="text-xs text-slate-500">
            {provider.supportsTools ? 'Text, streaming and tools' : 'Text and streaming (no tools yet)'}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold',
            provider.status === 'available'
              ? 'border-green-200 bg-green-50 text-[#0F8A5F]'
              : provider.status === 'unavailable'
                ? 'border-rose-200 bg-rose-50 text-rose-600'
                : 'border-amber-200 bg-amber-50 text-amber-700'
          )}
        >
          {provider.status === 'available' ? 'Available' : provider.status === 'unavailable' ? 'Unavailable' : provider.status === 'mock' ? 'Mock mode' : 'Unknown'}
        </span>
      </header>

      <dl className="space-y-1 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-slate-500">Server</dt>
          <dd className="text-right font-medium text-slate-700">{SERVER_TEXT[provider.server.keyStatus] ?? provider.server.keyStatus}</dd>
        </div>
        {lastCall && (
          <div className="flex justify-between gap-2">
            <dt className="text-slate-500">Last server call</dt>
            <dd className={cn('text-right font-medium', lastCall.status === 'completed' ? 'text-[#0F8A5F]' : 'text-rose-600')}>
              {lastCall.status === 'completed' ? 'Succeeded' : (lastCall.errorCode ?? 'Failed')}
            </dd>
          </div>
        )}
      </dl>
      {quotaProblem && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
          The server key works but its account has no credits left. Add your own key to use {provider.label}.
        </p>
      )}

      <div className="rounded-xl border border-slate-100 bg-bg p-3">
        {credential ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                <KeyRound className="h-3.5 w-3.5 text-forge" />
                Your key <span className="font-mono text-xs font-normal text-slate-500">{credential.keyHint}</span>
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                {credential.lastValidatedAt ? `Checked ${new Date(credential.lastValidatedAt).toLocaleString()}` : 'Not checked yet'}
                {credential.validationError ? ` · ${credential.validationError}` : ''}
              </p>
            </div>
            <span className={cn('rounded-full border px-2 py-0.5 text-xs font-semibold', VALIDATION[credential.validationStatus].cls)}>
              {VALIDATION[credential.validationStatus].text}
            </span>
          </div>
        ) : (
          <p className="text-xs text-slate-500">You have not added a {provider.label} key.</p>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            {credential ? 'New API key' : 'API key'}
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              placeholder="Paste the key"
              className="mt-1 h-9 w-full rounded-lg border border-slate-200 px-2 font-mono text-xs font-normal"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy !== null}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-forge text-xs font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50 cursor-pointer"
            >
              {busy === 'save' && <Loader2 className="h-3 w-3 animate-spin" />}
              Save and check
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false)
                setApiKey('')
                setError(null)
              }}
              className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : confirmDelete ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
          <span className="flex-1">Remove your {provider.label} key? Runs will use the server key or fallback.</span>
          <button
            type="button"
            onClick={() => void remove()}
            disabled={busy !== null}
            className="inline-flex h-7 items-center gap-1 rounded-lg bg-rose-600 px-2.5 font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {busy === 'delete' && <Loader2 className="h-3 w-3 animate-spin" />}
            Remove
          </button>
          <button type="button" onClick={() => setConfirmDelete(false)} className="h-7 rounded-lg border border-rose-200 bg-white px-2.5 font-semibold cursor-pointer">
            Keep
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={!storageEnabled}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-ink hover:border-forge hover:text-forge disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <KeyRound className="h-3 w-3" /> {credential ? 'Replace key' : 'Add key'}
          </button>
          {credential && (
            <>
              <button
                type="button"
                onClick={() => void check()}
                disabled={busy !== null}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
              >
                {busy === 'check' ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />} Check
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </article>
  )
}

export function AiProviderCredentials() {
  const [providers, setProviders] = useState<ProvidersResponse | null>(null)
  const [credentials, setCredentials] = useState<AiCredential[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const apply = useCallback((result: { p: ProvidersResponse; c: AiCredential[] } | { err: unknown }) => {
    if ('err' in result) setError(message(result.err, 'Could not load AI providers'))
    else {
      setProviders(result.p)
      setCredentials(result.c)
      setError(null)
    }
    setLoading(false)
  }, [])

  const fetchAll = () =>
    Promise.all([aiApi.providers(), aiApi.credentials()]).then(
      ([p, c]) => ({ p, c: c.credentials }),
      (err: unknown) => ({ err })
    )

  const load = () => {
    setLoading(true)
    void fetchAll().then(apply)
  }

  useEffect(() => {
    let alive = true
    void fetchAll().then((r) => alive && apply(r))
    return () => {
      alive = false
    }
  }, [apply])

  if (loading && !providers) {
    return (
      <div className="flex min-h-[220px] items-center justify-center gap-2 rounded-2xl border border-slate-200/85 bg-white text-xs text-slate-500 shadow-card">
        <Loader2 className="h-4 w-4 animate-spin text-forge" /> Loading AI providers…
      </div>
    )
  }

  if (error && !providers) {
    return (
      <div className="flex min-h-[220px] flex-col items-center justify-center gap-3 rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-card">
        <XCircle className="h-6 w-6 text-rose-500" />
        <p className="text-sm font-semibold text-ink">AI providers could not be loaded</p>
        <p className="max-w-md text-xs text-slate-500">{error}</p>
        <button type="button" onClick={load} className="h-8 rounded-lg bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer">
          Try again
        </button>
      </div>
    )
  }

  if (!providers) return null
  const byProvider = new Map<AiProviderId, AiCredential>((credentials ?? []).map((c) => [c.provider, c]))

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <ShieldCheck className="h-4 w-4 text-forge" /> AI provider keys
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-slate-500">
              Agents you run use your own key for a provider when you add one; otherwise the server's key. Keys are
              encrypted on the server and never shown again; only the last four characters are displayed.
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} /> Refresh
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {!providers.engineReachable && (
            <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> The execution engine is unreachable, so provider status is unknown.
            </p>
          )}
          {providers.providerMode === 'mock' && (
            <p className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Development mock mode: runs use a labelled mock, not real models.
            </p>
          )}
          {!providers.credentialStorageEnabled && (
            <p className="flex gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Saving personal keys is turned off on this server (no encryption key is configured).
            </p>
          )}
          {providers.fallback && (
            <p className="flex gap-2 rounded-lg border border-line bg-bg px-3 py-2 text-xs text-slate-600">
              <ArrowRightLeft className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forge" />
              If a provider's key is missing, rejected or out of credits, runs switch to {providers.fallback.provider} ·{' '}
              {providers.fallback.model}. The switch is shown on the run.
            </p>
          )}
          {credentials && credentials.length === 0 && providers.credentialStorageEnabled && (
            <p className="flex gap-2 text-xs text-slate-500">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" /> You have not added any keys. Runs use the server's keys.
            </p>
          )}
          {error && <p className="text-xs text-rose-600">{error}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {providers.providers.map((p) => (
          <ProviderCard
            key={p.id}
            provider={p}
            credential={byProvider.get(p.id)}
            storageEnabled={providers.credentialStorageEnabled}
            onChanged={load}
          />
        ))}
      </div>
    </section>
  )
}
