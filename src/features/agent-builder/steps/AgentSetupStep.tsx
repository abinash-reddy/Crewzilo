import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Cpu, Plus, X } from 'lucide-react'
import { aiApi, formatContext, type AiModel, type AiProvider } from '@/features/ai/api/aiApi'
import { Button } from '@/components/ui/button'
import { AI_MODEL_PROVIDERS } from '@/features/agent-builder/data/builderMockData'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type {
  AgentPersonalityOption,
  AIModelProvider,
  ResponseFormatOption,
} from '@/features/agent-builder/types/builderTypes'
import { cn } from '@/lib/utils'

const KNOWLEDGE_MAX = 8000
const STARTERS_MAX = 4

interface AgentSetupStepProps {
  validationError: string | null
  onPrev: () => void
  onNext: () => void
}

export function AgentSetupStep({
  validationError,
  onPrev,
  onNext,
}: AgentSetupStepProps) {
  const draft = useAgentBuilderStore((s) => s.draft)
  const updateDraft = useAgentBuilderStore((s) => s.updateDraft)

  // Live catalog (provider status, verified metadata). Falls back to the static list.
  const [catalog, setCatalog] = useState<{ providers: AiProvider[]; models: AiModel[] } | null>(null)
  const [catalogState, setCatalogState] = useState<'loading' | 'ready' | 'offline'>('loading')
  useEffect(() => {
    let alive = true
    Promise.all([aiApi.providers(), aiApi.models()])
      .then(([p, m]) => {
        if (!alive) return
        setCatalog({ providers: p.providers, models: m.models })
        setCatalogState('ready')
      })
      .catch(() => alive && setCatalogState('offline'))
    return () => {
      alive = false
    }
  }, [])

  const variantsFor = (provider: AIModelProvider): string[] => {
    const live = catalog?.models.filter((m) => m.providerLabel === provider).map((m) => m.displayName)
    if (live?.length) return live
    return AI_MODEL_PROVIDERS.find((m) => m.provider === provider)?.variants ?? []
  }
  const statusFor = (provider: AIModelProvider) => catalog?.providers.find((p) => p.label === provider)
  const currentProviderMeta =
    AI_MODEL_PROVIDERS.find((m) => m.provider === draft.modelProvider) ?? AI_MODEL_PROVIDERS[0]
  const variants = variantsFor(currentProviderMeta.provider)
  const selectedModel = catalog?.models.find(
    (m) => m.providerLabel === draft.modelProvider && m.displayName === draft.modelVariant
  )
  const providerStatus = statusFor(currentProviderMeta.provider)

  const handleSelectProvider = (provider: AIModelProvider) => {
    updateDraft({
      modelProvider: provider,
      modelVariant: variantsFor(provider)[0] ?? provider,
    })
  }

  const STATUS_TEXT: Record<string, string> = {
    available: 'Available',
    unavailable: 'Not available on this server',
    unknown: 'Status unknown',
    mock: 'Development mock mode',
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-ink">
          2. Agent Setup
        </h2>
        <p className="text-xs text-slate-500">
          Choose the model this agent runs on and configure its behavior.
        </p>
      </div>

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {validationError}
        </div>
      )}

      {/* AI Model Selector */}
      <div>
        <label className="block text-xs font-semibold text-ink">
          AI model provider
        </label>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5">
          {AI_MODEL_PROVIDERS.map((m) => {
            const active = draft.modelProvider === m.provider
            const st = statusFor(m.provider)
            return (
              <button
                key={m.provider}
                type="button"
                onClick={() => handleSelectProvider(m.provider)}
                className={cn(
                  'flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-all cursor-pointer',
                  active
                    ? 'border-forge bg-emerald-50/80 text-forge'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200'
                )}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Cpu className="h-3.5 w-3.5 shrink-0" />
                  {m.provider}
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {m.supported && (
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide',
                        m.isFreeTier
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      )}
                    >
                      {m.isFreeTier ? 'Free' : 'BYOK'}
                    </span>
                  )}
                  <span
                    aria-label={!m.supported ? 'Not supported yet' : st ? STATUS_TEXT[st.status] : 'Status unknown'}
                    title={!m.supported ? 'Not supported by the execution engine yet' : st ? STATUS_TEXT[st.status] : 'Status unknown'}
                    className={cn(
                      'h-1.5 w-1.5 shrink-0 rounded-full',
                      !m.supported ? 'bg-slate-300' : st?.status === 'available' ? 'bg-green-500' : st?.status === 'unavailable' ? 'bg-rose-400' : 'bg-amber-400'
                    )}
                  />
                </span>
              </button>
            )
          })}
        </div>

        <select
          value={draft.modelVariant}
          onChange={(e) => updateDraft({ modelVariant: e.target.value })}
          aria-label="Model variant"
          className="mt-2 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-ink outline-none focus:border-forge"
        >
          {!variants.includes(draft.modelVariant) && draft.modelVariant && (
            <option value={draft.modelVariant}>{draft.modelVariant}</option>
          )}
          {variants.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <div className="mt-1.5 space-y-0.5 text-xs text-slate-500">
          {!currentProviderMeta.supported ? (
            <p className="text-amber-700">
              {currentProviderMeta.provider} is not supported by the execution engine yet. Agents using it cannot run.
            </p>
          ) : catalogState === 'loading' ? (
            <p>Checking provider status…</p>
          ) : catalogState === 'offline' ? (
            <p>Provider status is unavailable right now; the model list below is the built-in list.</p>
          ) : (
            <>
              <p>
                {currentProviderMeta.provider}: {providerStatus ? STATUS_TEXT[providerStatus.status] : 'Status unknown'}
                {providerStatus?.user.configured ? ' · your API key is saved' : ''}
              </p>
              {selectedModel && (
                <p>
                  Context {formatContext(selectedModel.contextWindow)} · Tools {selectedModel.supportsTools ? 'supported' : 'not supported'}
                  {' · '}Streaming {selectedModel.supportsStreaming ? 'supported' : 'not supported'}
                </p>
              )}
              {(currentProviderMeta.isFreeTier || selectedModel?.trainingNotice) && (
                <p className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                  {selectedModel?.trainingNotice ??
                    'Free-tier provider: prompts may be logged or used for model training by the upstream provider. Add your own BYOK key in Settings for private usage.'}
                </p>
              )}
            </>
          )}
        </div>
      </div>

      {/* Temperature Slider */}
      <div>
        <div className="flex items-center justify-between text-xs">
          <label className="font-semibold text-ink">Temperature</label>
          <span className="font-mono font-semibold text-forge">
            {draft.temperature.toFixed(1)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={draft.temperature}
          onChange={(e) =>
            updateDraft({ temperature: parseFloat(e.target.value) })
          }
          className="mt-1.5 w-full accent-forge cursor-pointer"
        />
      </div>

      {/* Max Tokens & Response Format */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-semibold text-ink">
            Max Tokens
          </label>
          <input
            type="number"
            min={256}
            max={32768}
            step={256}
            value={draft.maxTokens}
            onChange={(e) =>
              updateDraft({ maxTokens: Number(e.target.value) || 2048 })
            }
            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-forge"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-ink">
            Response Format
          </label>
          <select
            value={draft.responseFormat}
            onChange={(e) =>
              updateDraft({
                responseFormat: e.target.value as ResponseFormatOption,
              })
            }
            className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-forge"
          >
            <option value="Markdown">Markdown</option>
            <option value="JSON">JSON</option>
            <option value="Plain Text">Plain Text</option>
            <option value="Code">Code</option>
          </select>
        </div>
      </div>

      {/* Agent Personality */}
      <div>
        <label className="block text-xs font-semibold text-ink">
          Agent Personality
        </label>
        <select
          value={draft.personality}
          onChange={(e) =>
            updateDraft({
              personality: e.target.value as AgentPersonalityOption,
            })
          }
          className="mt-1 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-forge"
        >
          <option value="Precise & Concise">Precise &amp; Concise</option>
          <option value="Friendly Mentor">Friendly Mentor</option>
          <option value="Analytical Researcher">Analytical Researcher</option>
          <option value="Creative Strategist">Creative Strategist</option>
        </select>
      </div>

      {/* System Prompt Editor */}
      <div>
        <label className="block text-xs font-semibold text-ink">
          System Instructions <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={5}
          value={draft.systemInstructions}
          onChange={(e) => updateDraft({ systemInstructions: e.target.value })}
          className="mt-1.5 w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-relaxed text-emerald-300 outline-none focus:ring-2 focus:ring-forge"
        />
        <p className="mt-1 text-xs text-ink-soft">
          The voice and answer format chosen above are added to these instructions for every run.
        </p>
      </div>

      {/* Reference notes */}
      <div className="tone-teal rounded-2xl border tone-border bg-[var(--tone-soft)] p-3">
        <label htmlFor="agent-knowledge" className="block text-sm font-semibold text-ink">
          Things it should know
        </label>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          Facts the agent can rely on: opening hours, your refund policy, a price list. It reads them on every run.
          Keep secrets and passwords out.
        </p>
        <textarea
          id="agent-knowledge"
          rows={4}
          maxLength={KNOWLEDGE_MAX}
          value={draft.knowledge}
          onChange={(e) => updateDraft({ knowledge: e.target.value })}
          placeholder="Example: We are open 9 to 5 on weekdays. Refunds are possible within 7 days of delivery."
          className="mt-2 w-full rounded-xl border border-line bg-white p-3 text-sm leading-relaxed text-ink outline-none focus:border-ink"
        />
        <p className="mt-1 text-right text-xs text-ink-soft">
          {draft.knowledge.length.toLocaleString('en-US')} / {KNOWLEDGE_MAX.toLocaleString('en-US')}
        </p>
      </div>

      {/* Conversation starters */}
      <fieldset className="tone-gold rounded-2xl border tone-border bg-[var(--tone-soft)] p-3">
        <legend className="px-1 text-sm font-semibold text-ink">Conversation starters</legend>
        <p className="text-xs leading-relaxed text-ink-soft">
          Up to {STARTERS_MAX} example requests. People see them as buttons before they type their own.
        </p>
        <div className="mt-2 space-y-2">
          {draft.starterPrompts.map((prompt, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="text"
                value={prompt}
                maxLength={500}
                aria-label={`Starter ${i + 1}`}
                onChange={(e) =>
                  updateDraft({ starterPrompts: draft.starterPrompts.map((p, j) => (j === i ? e.target.value : p)) })
                }
                className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-ink"
              />
              <button
                type="button"
                aria-label={`Remove starter ${i + 1}`}
                onClick={() => updateDraft({ starterPrompts: draft.starterPrompts.filter((_, j) => j !== i) })}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink-soft hover:text-danger cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ))}
        </div>
        {draft.starterPrompts.length < STARTERS_MAX && (
          <button
            type="button"
            onClick={() => updateDraft({ starterPrompts: [...draft.starterPrompts, ''] })}
            className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-xl border border-dashed border-ink/30 bg-white px-3 text-sm font-semibold text-ink hover:border-ink cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Add a starter
          </button>
        )}
      </fieldset>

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
        <Button type="button" size="sm" onClick={onNext} className="h-9 text-xs">
          Next: Tools
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
