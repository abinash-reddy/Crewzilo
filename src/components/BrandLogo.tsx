import { cn } from '@/lib/utils'

export function AgentForgeLogo({ className }: { className?: string }) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-500 p-[1px] shadow-sm">
        <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-white/95">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="af-logo-grad" x1="2" y1="2" x2="22" y2="22">
                <stop offset="0%" stopColor="var(--primary-hover)" />
                <stop offset="55%" stopColor="var(--primary-hover)" />
                <stop offset="100%" stopColor="var(--primary)" />
              </linearGradient>
            </defs>
            <path
              d="M12 3L4.5 19.5H8.2L12 11L15.8 19.5H19.5L12 3Z"
              fill="url(#af-logo-grad)"
            />
            <path
              d="M9.5 15.5H14.5"
              stroke="url(#af-logo-grad)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      <span className="font-display text-xl font-bold tracking-tight text-slate-900">
        Agent<span className="text-emerald-700">Forge</span>
      </span>
    </div>
  )
}

export function CardanoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn('h-4 w-4 text-emerald-600', className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <circle cx="12" cy="5.2" r="1.3" fill="currentColor" />
      <circle cx="12" cy="18.8" r="1.3" fill="currentColor" />
      <circle cx="5.8" cy="8.6" r="1.3" fill="currentColor" />
      <circle cx="18.2" cy="8.6" r="1.3" fill="currentColor" />
      <circle cx="5.8" cy="15.4" r="1.3" fill="currentColor" />
      <circle cx="18.2" cy="15.4" r="1.3" fill="currentColor" />
      <circle cx="12" cy="2" r="0.8" fill="currentColor" opacity="0.6" />
      <circle cx="12" cy="22" r="0.8" fill="currentColor" opacity="0.6" />
      <circle cx="3.2" cy="7" r="0.8" fill="currentColor" opacity="0.6" />
      <circle cx="20.8" cy="7" r="0.8" fill="currentColor" opacity="0.6" />
      <circle cx="3.2" cy="17" r="0.8" fill="currentColor" opacity="0.6" />
      <circle cx="20.8" cy="17" r="0.8" fill="currentColor" opacity="0.6" />
    </svg>
  )
}
