import { Link } from 'react-router-dom'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { cn } from '@/lib/utils'

export type StudioMode = 'agent' | 'team'

/**
 * The studio builds two things: one agent, or a team of existing agents that
 * hand work to each other. This switch sits at the top of both screens so they
 * read as one place; its third entry opens the ready-made library.
 */
export function StudioModeSwitch({ mode }: { mode: StudioMode }) {
  const options = [
    {
      id: 'agent' as const,
      to: '/dev/agents/new',
      title: 'One agent',
      text: 'Give it a job, a model and its tools.',
      bots: ['Any agent'],
    },
    {
      id: 'team' as const,
      to: '/dev/workflows',
      title: 'Agent team',
      text: 'Chain agents you already have, step by step.',
      bots: ['Page Reader', 'Post Writer', 'Draft Reviewer'],
    },
    {
      id: 'ready' as const,
      to: mode === 'team' ? '/app/library?tab=teams' : '/app/library',
      title: 'Ready-made',
      text: 'Copy one that already works, then change it.',
      bots: ['Study Tutor', 'Unit Converter'],
    },
  ]
  return (
    <nav aria-label="What to build" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {options.map((o) => {
        const active = o.id === mode
        return (
          <Link
            key={o.id}
            to={o.to}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-4 rounded-2xl border p-4 transition-colors',
              active ? 'border-ink bg-ink text-white shadow-lift' : 'border-line bg-white text-ink hover:border-ink'
            )}
          >
            <span className="flex shrink-0 -space-x-3">
              {o.bots.map((c) => (
                <span
                  key={c}
                  className={cn('flex h-11 w-11 items-center justify-center rounded-full border-2', active ? 'border-ink bg-stage-3' : 'border-white bg-mist')}
                >
                  <AgentPortrait agent={{ name: c }} bare className="h-9 w-9" />
                </span>
              ))}
            </span>
            <span className="min-w-0">
              <span className="block font-brand text-base font-bold leading-tight">{o.title}</span>
              <span className={cn('mt-0.5 block text-sm', active ? 'text-white/70' : 'text-ink-soft')}>{o.text}</span>
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
