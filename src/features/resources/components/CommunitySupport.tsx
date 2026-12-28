import { brand } from '@/config/brand'
import { useState } from 'react'
import { Code2, Globe, MessageSquare, Users } from 'lucide-react'

export function CommunitySupport() {
  const [notice, setNotice] = useState<string | null>(null)

  const channels = [
    { name: 'Discord', icon: MessageSquare },
    { name: 'LinkedIn', icon: Globe },
    { name: 'GitHub', icon: Code2 },
  ]

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center gap-2 pb-2">
          <Users className="h-4 w-4 text-forge" />
          <h2 className="font-display text-sm font-bold text-ink">
            Community &amp; Support
          </h2>
        </div>

        <p className="text-xs leading-relaxed text-slate-600">
          Get help, share your projects, and connect with other developers in
          the {brand.name} community.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {channels.map((ch) => {
            const Icon = ch.icon
            return (
              <button
                key={ch.name}
                type="button"
                onClick={() =>
                  setNotice(
                    `${ch.name} community channel is a demo placeholder (no external community URL configured yet).`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-emerald-200 hover:text-forge cursor-pointer"
              >
                <Icon className="h-3.5 w-3.5 text-forge" />
                <span>{ch.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      {notice && (
        <p className="mt-3 rounded-xl bg-emerald-50/70 p-2.5 text-xs text-slate-600">
          {notice}
        </p>
      )}
    </div>
  )
}
