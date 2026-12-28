import { brand } from '@/config/brand'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Loader2, Rocket, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AgentProfilePreview } from '@/features/agent-builder/components/AgentProfilePreview'
import { AGENT_CATEGORY_OPTIONS } from '@/features/agent-builder/data/builderMockData'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type {
  AgentCategoryOption,
  PricingTierOption,
  VisibilityOption,
} from '@/features/agent-builder/types/builderTypes'
import { cn } from '@/lib/utils'

interface PricingPublishStepProps {
  validationError: string | null
  onPrev: () => void
  onPublishDemo: () => void
  /** True while the server publish is in flight. */
  publishing?: boolean
}

export function PricingPublishStep({
  validationError,
  onPrev,
  onPublishDemo,
  publishing = false,
}: PricingPublishStepProps) {
  const draft = useAgentBuilderStore((s) => s.draft)
  const updateDraft = useAgentBuilderStore((s) => s.updateDraft)
  const isPublishedDemo = useAgentBuilderStore((s) => s.isPublishedDemo)
  const setPublishedDemo = useAgentBuilderStore((s) => s.setPublishedDemo)
  const liveAgentId = useAgentBuilderStore((s) => s.liveAgentId)
  const publishedVersion = useAgentBuilderStore((s) => s.publishedVersion)

  if (isPublishedDemo) {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-forge-bright shadow-xs">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h3 className="font-display text-base font-bold text-ink">
          Listed in the marketplace
        </h3>
        <p className="text-xs leading-relaxed text-slate-600">
          The server published <strong>{draft.name}</strong>
          {publishedVersion ? ` v${publishedVersion}` : ''}. Publishing lists the
          agent; it does not deploy or run it. Agent execution and C402
          payments are not available yet.
        </p>
        {liveAgentId && (
          <div className="flex flex-wrap justify-center gap-2 text-xs font-semibold">
            <Link to={`/agents/${liveAgentId}`} className="text-forge underline">
              View listing
            </Link>
            <Link to={`/dev/agents/${liveAgentId}/versions`} className="text-forge underline">
              Manage versions
            </Link>
          </div>
        )}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPublishedDemo(false)}
          className="w-full text-xs"
        >
          Continue Editing Configuration
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-ink">
          5. Pricing &amp; Publish
        </h2>
        <p className="text-xs text-slate-500">
          Set listing price metadata and marketplace visibility. No payments
          are processed yet.
        </p>
      </div>

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {validationError}
        </div>
      )}

      {/* Pricing Tier */}
      <div className="space-y-2">
        <label className="block text-xs font-semibold text-ink">
          Pricing Model
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'free', label: 'Free' },
              { id: 'c402', label: 'C402' },
              { id: 'custom', label: 'Custom' },
            ] as { id: PricingTierOption; label: string }[]
          ).map((tier) => (
            <button
              key={tier.id}
              type="button"
              onClick={() => updateDraft({ pricingTier: tier.id })}
              className={cn(
                'rounded-xl border py-2 text-xs font-semibold transition-all cursor-pointer',
                draft.pricingTier === tier.id
                  ? 'border-forge bg-emerald-50 text-forge'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200'
              )}
            >
              {tier.label}
            </button>
          ))}
        </div>
      </div>

      {draft.pricingTier !== 'free' && (
        <div>
          <label className="block text-xs font-semibold text-ink">
            Price per run (ADA)
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              type="number"
              min={0.1}
              step={0.1}
              value={draft.priceAda}
              onChange={(e) => updateDraft({ priceAda: e.target.value })}
              className="h-9 w-28 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-forge"
            />
            <span className="inline-flex items-center gap-1 text-xs font-medium text-forge">
              <Zap className="h-3.5 w-3.5" />
              ADA / run
            </span>
          </div>
        </div>
      )}

      {/* Trial & Usage Limit */}
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.freeTrialEnabled}
            onChange={(e) =>
              updateDraft({ freeTrialEnabled: e.target.checked })
            }
            className="h-4 w-4 accent-forge"
          />
          Free Trial
        </label>

        <div>
          <input
            type="number"
            value={draft.dailyLimit}
            onChange={(e) => updateDraft({ dailyLimit: e.target.value })}
            aria-label="Daily execution limit"
            placeholder="Daily limit"
            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-forge"
          />
        </div>
      </div>

      {/* Visibility & Marketplace Category */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-ink">
            Visibility
          </label>
          <select
            value={draft.visibility}
            onChange={(e) =>
              updateDraft({ visibility: e.target.value as VisibilityOption })
            }
            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-forge"
          >
            <option value="public">Public</option>
            <option value="unlisted">Unlisted</option>
            <option value="private">Private</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink">
            Listing Category
          </label>
          <select
            value={draft.marketplaceCategory}
            onChange={(e) =>
              updateDraft({
                marketplaceCategory: e.target.value as AgentCategoryOption,
              })
            }
            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-forge"
          >
            {AGENT_CATEGORY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
        <input
          type="checkbox"
          checked={draft.termsAccepted}
          onChange={(e) => updateDraft({ termsAccepted: e.target.checked })}
          className="mt-0.5 h-4 w-4 accent-forge"
        />
        <span>
          I understand publishing lists this agent in the {brand.name}
          marketplace. It does not deploy or run the agent, and no Cardano
          payment is processed.
        </span>
      </label>

      <AgentProfilePreview />

      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onPrev}
          className="h-9 text-xs"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onPublishDemo}
          disabled={publishing}
          className="h-9 bg-gradient-to-r from-forge to-forge-deep text-xs"
        >
          {publishing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Rocket className="h-3.5 w-3.5" />}
          {publishing ? 'Publishing…' : 'Publish Agent'}
        </Button>
      </div>
    </div>
  )
}
