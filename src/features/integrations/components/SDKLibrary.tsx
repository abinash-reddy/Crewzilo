import { useState } from 'react'
import { Check, Copy, Layers } from 'lucide-react'
import { PLANNED_SDKS } from '@/features/integrations/data/mockAPIData'

export function SDKLibrary({
  onSelectDocs,
}: {
  onSelectDocs?: () => void
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const handleCopy = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd)
    } catch {
      // ignore
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1600)
  }

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Layers className="h-4 w-4 text-forge" />
            SDKs &amp; Libraries
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
            Planned packages
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Planned SDK packages (not yet published to npm/PyPI).
        </p>

        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          {PLANNED_SDKS.map((sdk) => (
            <div
              key={sdk.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`rounded-lg border px-2 py-0.5 font-mono text-xs font-bold ${sdk.badgeColor}`}
                  >
                    {sdk.name}
                  </span>
                  <span className="text-xs text-slate-400">v1.2.0</span>
                </div>
                <p className="mt-2 text-xs leading-snug text-slate-600">
                  {sdk.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCopy(sdk.id, sdk.installCommand)}
                title={sdk.installCommand}
                className="mt-2.5 flex w-full items-center justify-between gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-700 hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                <span className="truncate">{sdk.installCommand}</span>
                {copiedId === sdk.id ? (
                  <Check className="h-3 w-3 shrink-0 text-forge-bright" />
                ) : (
                  <Copy className="h-3 w-3 shrink-0 text-slate-400" />
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {onSelectDocs && (
        <button
          type="button"
          onClick={onSelectDocs}
          className="mt-3 text-center text-xs font-semibold text-forge hover:underline cursor-pointer"
        >
          View SDK Docs →
        </button>
      )}
    </div>
  )
}
