import { useState } from 'react'
import { CheckCircle2, ChevronDown, ChevronUp, FileText } from 'lucide-react'

interface ExplanationPanelProps {
  explanation: string
  qualityChips?: string[]
}

export function ExplanationPanel({
  explanation,
  qualityChips = [],
}: ExplanationPanelProps) {
  const [open, setOpen] = useState(true)

  return (
    <div className="space-y-2.5">
      {qualityChips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {qualityChips.map((chip) => (
            <span
              key={chip}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-0.5 text-xs font-medium text-forge-bright"
            >
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              {chip}
            </span>
          ))}
        </div>
      )}

      <div className="rounded-xl border border-slate-200/85 bg-slate-50/70">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 font-display text-xs font-bold text-ink">
            <FileText className="h-3.5 w-3.5 text-forge" />
            Explanation
          </span>
          {open ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {open && (
          <p className="border-t border-slate-200/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-600">
            {explanation}
          </p>
        )}
      </div>
    </div>
  )
}
