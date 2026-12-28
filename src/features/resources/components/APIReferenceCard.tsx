import { Link } from 'react-router-dom'
import { ArrowRight, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function APIReferenceCard() {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center gap-2 pb-3">
          <Code2 className="h-4 w-4 text-forge" />
          <h2 className="font-display text-sm font-bold text-ink">
            API Reference
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-forge">
            14 Endpoints (Demo)
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600">
            4 Planned SDKs
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-forge-bright">
            99.9% Target (Illustrative)
          </span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Complete API reference with examples, request/response schemas and
          SDKs.
        </p>
      </div>

      <Link to="/dev/integrations" className="mt-4 block">
        <Button
          size="sm"
          className="w-full bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold"
        >
          Explore APIs
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </div>
  )
}
