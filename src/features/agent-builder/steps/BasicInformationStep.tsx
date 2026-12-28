import { useState } from 'react'
import { ArrowRight, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AgentProfilePreview,
  BuilderAgentIcon,
} from '@/features/agent-builder/components/AgentProfilePreview'
import {
  AGENT_CATEGORY_OPTIONS,
  AGENT_ICON_OPTIONS,
} from '@/features/agent-builder/data/builderMockData'
import { AGENT_TEMPLATES } from '@/features/agent-builder/data/agentTemplates'
import { useAgentBuilderStore } from '@/features/agent-builder/store/useAgentBuilderStore'
import type { AgentCategoryOption } from '@/features/agent-builder/types/builderTypes'
import { cn } from '@/lib/utils'

interface BasicInformationStepProps {
  /** Offered for a new agent only; a template replaces the whole draft. */
  showTemplates: boolean
  validationError: string | null
  onNext: () => void
}

export function BasicInformationStep({
  showTemplates,
  validationError,
  onNext,
}: BasicInformationStepProps) {
  const draft = useAgentBuilderStore((s) => s.draft)
  const updateDraft = useAgentBuilderStore((s) => s.updateDraft)
  const [newTag, setNewTag] = useState('')
  const [confirmTemplate, setConfirmTemplate] = useState<string | null>(null)
  const current = AGENT_TEMPLATES.find(
    (t) =>
      t.draft.name === draft.name &&
      t.draft.shortDescription === draft.shortDescription &&
      t.draft.fullDescription === draft.fullDescription &&
      t.draft.systemInstructions === draft.systemInstructions
  )
  const pickTemplate = (id: string) => {
    // Never replace someone's own text on a single click.
    if (!current && confirmTemplate !== id) return setConfirmTemplate(id)
    setConfirmTemplate(null)
    const template = AGENT_TEMPLATES.find((t) => t.id === id)
    if (template) updateDraft(template.draft)
  }
  const [showIconPicker, setShowIconPicker] = useState(false)

  const handleAddTag = () => {
    const cleaned = newTag.trim()
    if (!cleaned || draft.tags.length >= 5) return
    if (draft.tags.includes(cleaned)) {
      setNewTag('')
      return
    }
    updateDraft({ tags: [...draft.tags, cleaned] })
    setNewTag('')
  }

  const handleRemoveTag = (tag: string) => {
    updateDraft({ tags: draft.tags.filter((t) => t !== tag) })
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-display text-base font-bold text-ink">
          1. Basic Information
        </h2>
        <p className="text-xs text-slate-500">
          Define your agent’s identity and marketplace listing details.
        </p>
      </div>

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
          {validationError}
        </div>
      )}

      {showTemplates && (
        <div role="group" aria-label="Start from a template">
          <p className="text-xs font-semibold text-ink">Start from</p>
          <div className="mt-1.5 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1">
            {AGENT_TEMPLATES.map((t) => {
              const active = current?.id === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => pickTemplate(t.id)}
                  className={cn(
                    'rounded-xl border px-3 py-2 text-left transition-colors first:col-span-2',
                    active ? 'border-ink bg-mist' : 'border-line bg-white hover:border-ink'
                  )}
                >
                  <span className="block text-sm font-semibold text-ink">{t.label}</span>
                  <span className="block text-xs text-ink-soft">{confirmTemplate === t.id && !current ? 'Click again to replace your text' : t.hint}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="agent-name" className="block text-xs font-semibold text-ink">
          Agent Name <span className="text-rose-500">*</span>
        </label>
        <input
          id="agent-name"
          type="text"
          value={draft.name}
          onChange={(e) => updateDraft({ name: e.target.value })}
          placeholder="e.g. Invoice Checker"
          className="mt-1.5 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs text-ink outline-none focus:border-forge focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">
          Short Description <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={2}
          maxLength={120}
          value={draft.shortDescription}
          onChange={(e) => updateDraft({ shortDescription: e.target.value })}
          placeholder="Concise summary shown on marketplace cards..."
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-ink outline-none focus:border-forge focus:ring-2 focus:ring-emerald-100"
        />
        <p className="mt-0.5 text-right text-xs text-slate-400">
          {draft.shortDescription.length} / 120
        </p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">
          Full Description <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          value={draft.fullDescription}
          onChange={(e) => updateDraft({ fullDescription: e.target.value })}
          placeholder="Detailed capabilities and use cases..."
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-ink outline-none focus:border-forge focus:ring-2 focus:ring-emerald-100"
        />
      </div>

      <div>
        <label className="block text-xs font-semibold text-ink">
          Category <span className="text-rose-500">*</span>
        </label>
        <select
          value={draft.category}
          onChange={(e) =>
            updateDraft({
              category: e.target.value as AgentCategoryOption,
              marketplaceCategory: e.target.value as AgentCategoryOption,
            })
          }
          className="mt-1.5 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-ink outline-none focus:border-forge"
        >
          {AGENT_CATEGORY_OPTIONS.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Agent Icon Picker */}
      <div>
        <label className="block text-xs font-semibold text-ink">
          Agent Icon
        </label>
        <div className="mt-1.5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-forge to-forge-deep text-on-primary shadow-xs">
            <BuilderAgentIcon iconKey={draft.iconKey} className="h-5 w-5" />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowIconPicker((prev) => !prev)}
            className="h-8 text-xs"
          >
            Change Icon
          </Button>
        </div>

        {showIconPicker && (
          <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2">
            {AGENT_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  updateDraft({ iconKey: opt.key })
                  setShowIconPicker(false)
                }}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium cursor-pointer',
                  draft.iconKey === opt.key
                    ? 'border-forge bg-emerald-50 text-forge'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-200'
                )}
              >
                <BuilderAgentIcon iconKey={opt.key} className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tags (max 5) */}
      <div>
        <label className="block text-xs font-semibold text-ink">
          Tags (up to 5)
        </label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {draft.tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-1 text-xs font-medium text-forge"
            >
              {tag}
              <button
                type="button"
                onClick={() => handleRemoveTag(tag)}
                aria-label={`Remove ${tag}`}
                className="text-emerald-400 hover:text-emerald-700 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>

        {draft.tags.length < 5 && (
          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  handleAddTag()
                }
              }}
              placeholder="Add tag..."
              className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-forge"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddTag}
              className="h-8 px-2.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </Button>
          </div>
        )}
      </div>

      <AgentProfilePreview />

      <div className="flex items-center justify-between border-t border-slate-100 pt-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          className="h-9 text-xs"
        >
          Previous
        </Button>
        <Button type="button" size="sm" onClick={onNext} className="h-9 text-xs">
          Next: Agent Setup
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  )
}
