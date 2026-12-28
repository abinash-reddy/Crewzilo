import { brand } from '@/config/brand'
import { ShieldCheck } from 'lucide-react'

export function AuthenticationDocs() {
  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div className="flex items-center gap-2 pb-2">
        <ShieldCheck className="h-4 w-4 text-forge" />
        <h2 className="font-display text-sm font-bold text-ink">
          API Authentication (Spec)
        </h2>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">
        All {brand.name} API requests require HTTPS and a Bearer token header
        scoped to your environment (Development, Testing, or Production).
        Rotate keys periodically and revoke unused keys immediately.
      </p>

      <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 font-mono text-xs text-emerald-300">
        <code>Authorization: Bearer YOUR_API_KEY</code>
      </pre>
    </div>
  )
}
