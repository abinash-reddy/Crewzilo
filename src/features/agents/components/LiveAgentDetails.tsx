import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Check,
  Clock,
  GitBranch,
  Heart,
  LayoutGrid,
  Loader2,
  Lock,
  Pencil,
  RefreshCw,
  Settings,
  Share2,
  Star,
  Trash2,
  Wrench,
} from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { AgentFlow } from '@/features/agents/components/AgentFlow'
import { AgentBreadcrumbs } from '@/components/agent-details/AgentBreadcrumbs'
import { AgentNotFound } from '@/components/agent-details/AgentNotFound'
import { PricingBadge } from '@/components/marketplace/PricingBadge'
import { SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import {
  agentsApi,
  describeApiError,
  type AgentReview,
  type PublishingRecord,
} from '@/features/agents/api/agentsApi'
import {
  formatPrice,
  pricingLabel,
  reviewCountLabel,
} from '@/features/agents/adapters/marketplaceAdapters'
import { useLiveAgentDetail, type LiveAgentDetail } from '@/features/agents/hooks/useLiveAgentDetail'
import { AgentRunPanel } from '@/features/agents/components/AgentRunPanel'
import { usePaymentFlowStore } from '@/features/payments/store/usePaymentFlowStore'
import { portraitOf } from '@/components/illustrations/agentPortraits'
import { cn } from '@/lib/utils'

type LiveTab = 'overview' | 'reviews' | 'releases' | 'manage'

const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'

const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft · not listed',
  unpublished: 'Unpublished · not listed',
  archived: 'Archived · not listed',
}

function Stars({ value, size = 'h-3.5 w-3.5' }: { value: number; size?: string }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(size, i < Math.round(value) ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200')}
        />
      ))}
    </span>
  )
}

export function LiveAgentDetails({ agentId }: { agentId: string }) {
  const data = useLiveAgentDetail(agentId)
  const navigate = useNavigate()
  const location = useLocation()
  const [tab, setTab] = useState<LiveTab>('overview')
  const [shareCopied, setShareCopied] = useState(false)
  const showPayment = usePaymentFlowStore((s) => s.show)
  const [favBusy, setFavBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)

  if (data.state === 'loading') {
    return (
      <Shell>
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-4 py-24 text-sm text-slate-500" role="status">
          <Loader2 className="h-4 w-4 animate-spin text-forge" /> Loading agent…
        </div>
      </Shell>
    )
  }
  if (data.state === 'not-found') return <AgentNotFound requestedId={agentId} />
  if (data.state === 'error' || !data.detail) {
    return (
      <Shell>
        <div className="mx-auto max-w-xl px-4 py-20 text-center" role="alert">
          <AlertTriangle className="mx-auto h-8 w-8 text-rose-500" />
          <h1 className="mt-3 font-display text-xl font-bold">Could not load this agent</h1>
          <p className="mt-1 text-sm text-slate-500">{data.error}</p>
          <button
            type="button"
            onClick={data.reload}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-forge px-4 py-2 text-sm font-semibold text-on-primary cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" /> Retry
          </button>
        </div>
      </Shell>
    )
  }

  const agent = data.detail
  const art = portraitOf(agent)

  const toggleFavorite = async () => {
    if (!data.signedIn) {
      navigate('/auth/signin', { state: { from: location } })
      return
    }
    setFavBusy(true)
    setNotice(null)
    try {
      if (agent.isFavorite) await agentsApi.removeFavorite(agent.id)
      else await agentsApi.addFavorite(agent.id)
      const next = !agent.isFavorite
      data.patch((d) => ({
        ...d,
        isFavorite: next,
        stats: { ...d.stats, favoriteCount: Math.max(0, d.stats.favoriteCount + (next ? 1 : -1)) },
      }))
    } catch (err) {
      setNotice({ tone: 'error', text: describeApiError(err, 'Could not update favourites.') })
    } finally {
      setFavBusy(false)
    }
  }

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
    } catch {
      // Clipboard may be blocked; the URL is still in the address bar.
    }
    setShareCopied(true)
    window.setTimeout(() => setShareCopied(false), 2000)
  }

  const tabs: { id: LiveTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'reviews', label: `Reviews (${agent.stats.reviewCount})`, icon: Star },
    { id: 'releases', label: 'Releases', icon: Clock },
    ...(agent.permissions.canEdit ? [{ id: 'manage' as const, label: 'Manage', icon: Settings }] : []),
  ]

  return (
    <Shell>
      <div
        className="border-b border-slate-200/70"
        style={{ background: `linear-gradient(110deg, color-mix(in oklab, ${art.color} 42%, white), color-mix(in oklab, ${art.color} 14%, white) 60%, color-mix(in oklab, ${art.color} 34%, white))` }}
      >
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <AgentBreadcrumbs agentName={agent.name} />

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
              <AgentPortrait agent={agent} className="h-32 w-32 shrink-0 shadow-soft sm:h-40 sm:w-40" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{agent.name}</h1>
                  {!agent.isListed && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      <Lock className="h-3 w-3" /> {STATUS_LABEL[agent.status] ?? 'Not listed'}
                    </span>
                  )}
                </div>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{agent.shortDescription}</p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  {agent.category?.name && (
                    <span
                      className="rounded-full border px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: art.ink, color: '#fff', borderColor: art.ink }}
                    >
                      {agent.category.name}
                    </span>
                  )}
                  {agent.tags.map((t) => (
                    <span key={t} className="rounded-full border border-slate-200/85 bg-white px-3 py-1 text-xs font-medium text-slate-700">
                      {t}
                    </span>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
                  {agent.stats.ratingAvg !== null ? (
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink" title="Average of real user reviews">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {agent.stats.ratingAvg.toFixed(1)}
                      <span className="font-normal text-slate-500">({reviewCountLabel(agent.stats.reviewCount)})</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-slate-400">
                      <Star className="h-3.5 w-3.5 text-slate-300" /> No reviews yet
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Heart className="h-3.5 w-3.5 text-forge" />
                    {agent.stats.favoriteCount} {agent.stats.favoriteCount === 1 ? 'favourite' : 'favourites'}
                  </span>
                  {agent.currentVersion?.versionNumber && (
                    <span className="inline-flex items-center gap-1.5">
                      <GitBranch className="h-3.5 w-3.5 text-forge" /> v{agent.currentVersion.versionNumber}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-forge" /> Updated {fmtDate(agent.updatedAt)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {agent.isListed && (
                <button
                  type="button"
                  onClick={toggleFavorite}
                  disabled={favBusy}
                  aria-label={agent.isFavorite ? 'Remove from favourites' : 'Save to favourites'}
                  aria-pressed={agent.isFavorite}
                  className={cn(
                    'flex h-10 w-10 items-center justify-center rounded-full border bg-white transition-colors cursor-pointer disabled:opacity-60',
                    agent.isFavorite
                      ? 'border-rose-200 bg-rose-50/70 text-rose-500'
                      : 'border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-500'
                  )}
                >
                  {favBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className={cn('h-4 w-4', agent.isFavorite ? 'fill-rose-500' : '')} />}
                </button>
              )}
              <button
                type="button"
                onClick={share}
                aria-label="Copy agent link"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-600 hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                {shareCopied ? (
                  <>
                    <Check className="h-4 w-4 text-forge-bright" /> <span className="text-forge-bright">Copied</span>
                  </>
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {notice && (
          <div
            role={notice.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'mb-5 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs',
              notice.tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            )}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="font-semibold cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <div role="tablist" aria-label="Agent details sections" className="flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-slate-200/85 bg-white p-1.5 shadow-card">
              {tabs.map((t) => {
                const TIcon = t.icon
                const active = tab === t.id
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.id)}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium transition-all cursor-pointer sm:text-[13px]',
                      active
                        ? 'bg-gradient-to-r from-forge to-forge text-on-primary shadow-[0_6px_18px_-4px_rgba(48,67,230,0.5)]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-ink'
                    )}
                  >
                    <TIcon className="h-4 w-4 shrink-0" />
                    {t.label}
                  </button>
                )
              })}
            </div>

            {tab === 'overview' && <OverviewTab agent={agent} signedIn={data.signedIn} />}
            {tab === 'reviews' && (
              <ReviewsTab
                agent={agent}
                reviews={data.reviews}
                total={data.reviewTotal}
                signedIn={data.signedIn}
                onChanged={data.refresh}
                onSignIn={() => navigate('/auth/signin', { state: { from: location } })}
              />
            )}
            {tab === 'releases' && <ReleasesTab agent={agent} />}
            {tab === 'manage' && agent.permissions.canEdit && <ManageTab agent={agent} />}
          </div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
              <h2 className="font-display text-sm font-semibold text-ink">Pricing</h2>
              <div className="mt-3">
                <PricingBadge pricingModel={pricingLabel(agent.pricing.tier)} />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">{formatPrice(agent.pricing)}</p>
              {agent.pricing.freeTrial && <p className="mt-1 text-xs text-slate-500">Free trial offered by the developer.</p>}
              {agent.pricing.priceAda !== null && agent.pricing.priceAda > 0 && (
                <button
                  type="button"
                  onClick={() => showPayment({ agentName: agent.name, priceAda: agent.pricing.priceAda })}
                  className="link-draw mt-2 text-xs font-semibold text-gold-deep"
                >
                  See how this payment settles
                </button>
              )}
              <p className="mt-3 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs leading-relaxed text-[var(--ink-2)]">
                Run {agent.name} right here, or open it in your workspace to choose a version and see every log.
              </p>
              <Link
                to={`/app/run/${agent.id}`}
                className="mt-3 inline-flex w-full items-center justify-center rounded-xl py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: art.ink }}
              >
                Open in my workspace
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
              <h2 className="font-display text-sm font-semibold text-ink">Developer</h2>
              <p className="mt-2 text-sm font-semibold text-ink">{agent.developer.fullName}</p>
              <p className="text-xs text-slate-500">@{agent.developer.username}</p>
              {agent.workspaceName && <p className="mt-2 text-xs text-slate-500">Team: {agent.workspaceName}</p>}
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-card">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  )
}

function OverviewTab({ agent, signedIn }: { agent: LiveAgentDetail; signedIn: boolean }) {
  return (
    <div className="space-y-6">
      {(agent.isListed || agent.permissions.canEdit) && <AgentRunPanel key={`${agent.id}:${signedIn}`} agent={agent} signedIn={signedIn} />}
      <Card title={`How ${agent.name} works`}>
        <AgentFlow agent={agent} tools={agent.tools.map((t) => t.toolName)} priceAda={agent.pricing.priceAda} free={agent.permissions.canEdit} />
      </Card>
      <Card title="About this agent">
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
          {agent.fullDescription || agent.shortDescription}
        </p>
      </Card>
      <Card title="Tools">
        {agent.tools.length === 0 ? (
          <p className="text-sm text-slate-500">This agent does not declare any tools.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {agent.tools.map((t) => (
              <li key={t.toolKey} className="flex items-start gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-sm">
                <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-forge" />
                <span>
                  <span className="font-semibold text-ink">{t.toolName}</span>
                  {t.description && <span className="block text-xs text-slate-500">{t.description}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}

function ReleasesTab({ agent }: { agent: LiveAgentDetail }) {
  if (agent.releases.length === 0) {
    return (
      <Card title="Releases">
        <p className="text-sm text-slate-500">
          {agent.isListed ? 'No release notes yet.' : 'This agent has not been released yet.'}
        </p>
      </Card>
    )
  }
  return (
    <Card title="Releases">
      <ol className="space-y-4">
        {agent.releases.map((r) => (
          <li key={r.versionNumber} className="border-l-2 border-emerald-200 pl-4">
            <p className="text-sm font-semibold text-ink">
              v{r.versionNumber}
              {r.title ? ` — ${r.title}` : ''}
            </p>
            <p className="text-xs text-slate-500">Released {fmtDate(r.publishedAt)}</p>
            {r.changelog && <p className="mt-1 text-sm text-slate-600">{r.changelog}</p>}
            {r.changelogEntries.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">
                {r.changelogEntries.map((e, i) => (
                  <li key={i}>
                    <span className="font-medium">{e.category}:</span> {e.text}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </Card>
  )
}

function ReviewsTab({
  agent,
  reviews,
  total,
  signedIn,
  onChanged,
  onSignIn,
}: {
  agent: LiveAgentDetail
  reviews: AgentReview[]
  total: number
  signedIn: boolean
  onChanged: () => void
  onSignIn: () => void
}) {
  const mine = reviews.find((r) => r.isMine) ?? null
  const [editing, setEditing] = useState(false)
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState('')
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const maxCount = Math.max(1, ...agent.ratingDistribution.map((d) => d.count))
  const isMaintainer = agent.permissions.canEdit

  const startEditing = (review: AgentReview) => {
    setRating(review.rating)
    setTitle(review.title ?? '')
    setComment(review.comment ?? '')
    setEditing(true)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const body = { rating, title: title.trim() || null, comment: comment.trim() || null }
    try {
      if (mine) await agentsApi.updateReview(agent.id, mine.id, body)
      else await agentsApi.createReview(agent.id, body)
      setEditing(false)
      setTitle('')
      setComment('')
      onChanged()
    } catch (err) {
      setError(describeApiError(err, 'Could not save your review.'))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!mine || !window.confirm('Delete your review? This cannot be undone.')) return
    setBusy(true)
    setError(null)
    try {
      await agentsApi.deleteReview(agent.id, mine.id)
      onChanged()
    } catch (err) {
      setError(describeApiError(err, 'Could not delete your review.'))
    } finally {
      setBusy(false)
    }
  }

  const showForm = signedIn && agent.isListed && !isMaintainer && (!mine || editing)

  return (
    <div className="space-y-6">
      <Card title="Ratings">
        {agent.stats.ratingAvg === null ? (
          <p className="text-sm text-slate-500">No reviews yet. Ratings appear once users review this agent.</p>
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="text-center sm:w-40">
              <p className="font-display text-4xl font-bold text-ink">{agent.stats.ratingAvg.toFixed(1)}</p>
              <Stars value={agent.stats.ratingAvg} />
              <p className="mt-1 text-xs text-slate-500">{reviewCountLabel(agent.stats.reviewCount)}</p>
            </div>
            <ul className="flex-1 space-y-1.5">
              {agent.ratingDistribution.map((d) => (
                <li key={d.stars} className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="w-8">{d.stars}★</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(d.count / maxCount) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}

      {!agent.isListed ? (
        <p className="text-sm text-slate-500">Reviews open once the agent is published.</p>
      ) : !signedIn ? (
        <button type="button" onClick={onSignIn} className="text-sm font-semibold text-forge underline cursor-pointer">
          Sign in to write a review
        </button>
      ) : isMaintainer ? (
        <p className="text-xs text-slate-500">You maintain this agent, so you cannot review it.</p>
      ) : null}

      {showForm && (
        <form onSubmit={submit} className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
          <h3 className="font-display text-sm font-semibold text-ink">{mine ? 'Edit your review' : 'Write a review'}</h3>
          <fieldset className="mt-3 flex items-center gap-1">
            <legend className="sr-only">Rating</legend>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`${n} star${n > 1 ? 's' : ''}`}
                aria-pressed={rating === n}
                className="cursor-pointer"
              >
                <Star className={cn('h-5 w-5', n <= rating ? 'fill-amber-400 text-amber-400' : 'fill-slate-200 text-slate-200')} />
              </button>
            ))}
          </fieldset>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="Title (optional)"
            className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-forge"
          />
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={2000}
            rows={4}
            placeholder="What worked, what didn't? (optional)"
            className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-forge"
          />
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forge px-4 py-2 text-xs font-semibold text-on-primary disabled:opacity-60 cursor-pointer"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} {mine ? 'Save review' : 'Post review'}
            </button>
            {editing && (
              <button type="button" onClick={() => setEditing(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
            )}
          </div>
        </form>
      )}

      <Card title={`Reviews (${total})`}>
        {reviews.length === 0 ? (
          <p className="text-sm text-slate-500">No reviews yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {reviews.map((r) => (
              <li key={r.id} className="py-4 first:pt-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      {r.author.fullName} <span className="font-normal text-slate-400">@{r.author.username}</span>
                      {r.isMine && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-semibold text-forge">You</span>}
                    </p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <Stars value={r.rating} size="h-3 w-3" />
                      <span className="text-xs text-slate-400">{fmtDate(r.createdAt)}</span>
                    </div>
                  </div>
                  {r.isMine && !editing && (
                    <div className="flex gap-1">
                      <button type="button" onClick={() => startEditing(r)} aria-label="Edit your review" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer">
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={remove} disabled={busy} aria-label="Delete your review" className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 cursor-pointer">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {r.title && <p className="mt-2 text-sm font-medium text-ink">{r.title}</p>}
                {r.comment && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
        {total > reviews.length && (
          <p className="mt-3 text-xs text-slate-500">Showing the {reviews.length} most recent of {total} reviews.</p>
        )}
      </Card>
    </div>
  )
}

function ManageTab({ agent }: { agent: LiveAgentDetail }) {
  const [records, setRecords] = useState<PublishingRecord[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    agentsApi
      .publishingHistory(agent.id)
      .then((res) => {
        if (!cancelled) setRecords(res.records)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(describeApiError(err, 'Could not load publishing history.'))
      })
    return () => {
      cancelled = true
    }
  }, [agent.id])

  return (
    <div className="space-y-6">
      <Card title="Manage this agent">
        <p className="text-sm text-slate-600">
          Status: <strong className="capitalize">{agent.status}</strong>
          {agent.visibility && (
            <>
              {' '}· Visibility: <strong className="capitalize">{agent.visibility}</strong>
            </>
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link to={`/dev/agents/${agent.id}`} className="rounded-xl bg-forge px-4 py-2 text-xs font-semibold text-on-primary">
            Edit in Agent Studio
          </Link>
          <Link to={`/dev/agents/${agent.id}/versions`} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700">
            Manage versions
          </Link>
          <Link to="/dev/agents" className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700">
            My Agents
          </Link>
        </div>
      </Card>
      <Card title="Publishing history">
        {error ? (
          <p role="alert" className="text-sm text-rose-600">{error}</p>
        ) : records === null ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </p>
        ) : records.length === 0 ? (
          <p className="text-sm text-slate-500">No publishing activity yet.</p>
        ) : (
          <ul className="space-y-2">
            {records.map((r) => (
              <li key={r.id} className="text-sm text-slate-600">
                <span className="font-semibold capitalize text-ink">{r.action.replace('_', ' ')}</span>
                {r.version?.versionNumber && ` · v${r.version.versionNumber}`}
                {r.actor?.username && ` · by @${r.actor.username}`}
                <span className="text-slate-400"> · {fmtDate(r.createdAt)}</span>
                {r.notes && <span className="block text-xs text-slate-500">{r.notes}</span>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
