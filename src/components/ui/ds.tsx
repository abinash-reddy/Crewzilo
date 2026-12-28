import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ Button */
export type DsButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'

export interface DsButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: DsButtonVariant
  size?: 'sm' | 'md'
}

export function DsButton({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: DsButtonProps) {
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm',
        variant === 'primary' &&
          'bg-[var(--primary)] text-on-primary hover:bg-[var(--primary-hover)]',
        variant === 'secondary' &&
          'border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-2)]',
        variant === 'ghost' &&
          'bg-transparent text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]',
        variant === 'danger' &&
          'bg-[var(--danger)] text-white hover:opacity-90',
        className
      )}
    />
  )
}

/* -------------------------------------------------------------- StatusPill */
export type StatusPillKind = 'running' | 'queued' | 'failed' | 'draft' | 'simulation' | 'live'

export function StatusPill({
  kind,
  children,
  className,
}: {
  kind: StatusPillKind
  children?: ReactNode
  className?: string
}) {
  const styles: Record<StatusPillKind, string> = {
    running: 'bg-[var(--live-soft)] text-[var(--live)] border-[var(--live)]/20',
    live: 'bg-[var(--live-soft)] text-[var(--live)] border-[var(--live)]/20',
    queued: 'bg-[var(--warn-soft)] text-[var(--warn)] border-[var(--warn)]/25',
    failed: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
    draft: 'bg-[var(--surface-2)] text-[var(--ink-2)] border-[var(--border)]',
    simulation:
      'bg-[var(--warn-soft)] text-[var(--warn)] border-[var(--warn)] border-dashed uppercase tracking-wider',
  }
  const labels: Record<StatusPillKind, string> = {
    running: 'Running',
    live: 'Live',
    queued: 'Queued',
    failed: 'Failed',
    draft: 'Draft',
    simulation: 'SIMULATION',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        styles[kind],
        className
      )}
    >
      <span
        aria-hidden
        className={cn(
          'h-1.5 w-1.5 rounded-full',
          kind === 'running' || kind === 'live'
            ? 'bg-[var(--live)]'
            : kind === 'queued' || kind === 'simulation'
              ? 'bg-[var(--warn)]'
              : kind === 'failed'
                ? 'bg-[var(--danger)]'
                : 'bg-[var(--ink-2)]'
        )}
      />
      {children ?? labels[kind]}
    </span>
  )
}

/* -------------------------------------------------------------------- Card */
export function DsCard({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-card',
        className
      )}
    >
      {children}
    </div>
  )
}

/* ---------------------------------------------------------------- StatTile */
export function StatTile({
  label,
  value,
  sublabel,
  sparkline,
  color = 'var(--primary)',
  className,
}: {
  label: string
  value: string | number
  sublabel?: string
  sparkline?: number[]
  color?: string
  className?: string
}) {
  const pts = sparkline && sparkline.length > 1 ? sparkline : null
  let polyline = ''
  if (pts) {
    const max = Math.max(...pts, 1)
    const min = Math.min(...pts, 0)
    const span = max - min || 1
    polyline = pts
      .map((v, i) => {
        const x = (i / (pts.length - 1)) * 64
        const y = 20 - ((v - min) / span) * 16
        return `${x.toFixed(1)},${y.toFixed(1)}`
      })
      .join(' ')
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-card',
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-2)]">
          {label}
        </p>
        <p className="mt-1 font-brand text-xl font-bold tabular-nums text-[var(--ink)]">
          {value}
        </p>
        {sublabel && (
          <p className="mt-0.5 truncate text-xs text-[var(--ink-2)]">{sublabel}</p>
        )}
      </div>
      {polyline && (
        <svg
          width="64"
          height="24"
          viewBox="0 0 64 24"
          className="shrink-0"
          aria-hidden
        >
          <polyline
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        </svg>
      )}
    </div>
  )
}

/* -------------------------------------------------------------- EmptyState */
export function DsEmptyState({
  icon,
  message,
  action,
  className,
}: {
  icon: ReactNode
  message: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-10 text-center',
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
        {icon}
      </div>
      <p className="mt-3 max-w-md text-sm text-[var(--ink-2)]">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

/* -------------------------------------------------------------------- Term */
export function Term({
  term,
  definition,
  className,
}: {
  term: string
  definition: string
  className?: string
}) {
  return (
    <span
      title={definition}
      tabIndex={0}
      className={cn(
        'cursor-help border-b border-dotted border-[var(--primary)] font-medium text-[var(--ink)] outline-none focus-visible:rounded focus-visible:ring-2 focus-visible:ring-[var(--primary)]',
        className
      )}
    >
      {term}
    </span>
  )
}

/* ---------------------------------------------------------------- EventLog */
export interface EventLogRow {
  id: string
  time: string
  tag: string
  message: string
  tone?: 'neutral' | 'live' | 'warn' | 'danger' | 'primary'
}

export function EventLog({
  rows,
  emptyMessage = 'No events yet.',
  className,
}: {
  rows: EventLogRow[]
  emptyMessage?: string
  className?: string
}) {
  const toneColor: Record<NonNullable<EventLogRow['tone']>, string> = {
    neutral: 'text-[var(--ink-2)]',
    live: 'text-[var(--live)]',
    warn: 'text-[var(--warn)]',
    danger: 'text-[var(--danger)]',
    primary: 'text-[var(--primary)]',
  }

  return (
    <div
      className={cn(
        'rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 font-mono text-xs leading-relaxed',
        className
      )}
    >
      {rows.length === 0 ? (
        <p className="py-4 text-center text-[var(--ink-2)]">{emptyMessage}</p>
      ) : (
        <ul className="divide-y divide-[var(--border)]/60">
          {rows.map((row) => (
            <li key={row.id} className="flex flex-wrap items-baseline gap-2 py-1.5">
              <span className="shrink-0 tabular-nums text-[var(--ink-2)]">{row.time}</span>
              <span className={cn('shrink-0 font-semibold', toneColor[row.tone ?? 'neutral'])}>
                {row.tag}
              </span>
              <span className="min-w-0 flex-1 text-[var(--ink)]">{row.message}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
