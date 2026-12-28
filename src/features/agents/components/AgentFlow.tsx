import type { ReactNode } from 'react'
import { ArrowDown, ArrowRight, Coins, FileText, MessageSquareText, Wrench } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import type { PortraitSubject } from '@/components/illustrations/agentPortraits'
import { cn } from '@/lib/utils'

function Stop({ picture, title, text }: { picture: ReactNode; title: string; text: string }) {
  return (
    <li className="flex min-w-0 flex-1 items-center gap-3 sm:flex-col sm:items-center sm:text-center">
      <span className="flex h-16 w-16 shrink-0 items-center justify-center">{picture}</span>
      <span className="min-w-0">
        <span className="block text-sm font-bold leading-tight text-ink">{title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{text}</span>
      </span>
    </li>
  )
}

const Arrow = () => (
  <li aria-hidden className="flex h-5 w-16 shrink-0 items-center justify-center text-ink-soft sm:h-16 sm:w-5">
    <ArrowDown className="h-4 w-4 sm:hidden" />
    <ArrowRight className="hidden h-4 w-4 sm:block" />
  </li>
)

const icon = (tone: string, node: ReactNode) => (
  <span className={cn('tone-solid flex h-12 w-12 items-center justify-center rounded-2xl', tone)}>{node}</span>
)

/**
 * What happens in one run of this agent, from its real settings: your message,
 * the agent, the tools it has, the answer, and the payment when it has a price.
 */
export function AgentFlow({
  agent,
  tools,
  priceAda,
  free,
}: {
  agent: PortraitSubject & { name: string }
  /** Names of the tools it may use; null while they are not known. */
  tools: string[] | null
  priceAda: number | null
  /** True when this person does not pay for it (their own agent). */
  free?: boolean
}) {
  const paid = Boolean(priceAda && priceAda > 0 && !free)
  return (
    <ol aria-label={`How ${agent.name} works`} className="flex flex-col gap-1 sm:flex-row sm:items-start">
      <Stop picture={icon('tone-sky', <MessageSquareText className="h-6 w-6" aria-hidden />)} title="Your message" text="You say what you need." />
      <Arrow />
      <Stop picture={<AgentPortrait agent={agent} className="h-16 w-16" />} title={agent.name} text="Reads it and follows its instructions." />
      {tools && tools.length > 0 && (
        <>
          <Arrow />
          <Stop
            picture={icon('tone-coral', <Wrench className="h-6 w-6" aria-hidden />)}
            title={tools.length === 1 ? 'Its tool' : 'Its tools'}
            text={`${tools.join(', ')}, when it needs ${tools.length === 1 ? 'it' : 'them'}.`}
          />
        </>
      )}
      <Arrow />
      <Stop picture={icon('tone-teal', <FileText className="h-6 w-6" aria-hidden />)} title="The answer" text="Shown here and kept in your runs." />
      {paid && (
        <>
          <Arrow />
          <Stop picture={icon('tone-gold', <Coins className="h-6 w-6" aria-hidden />)} title={`${priceAda} ADA`} text="Charged only when the run finishes." />
        </>
      )}
    </ol>
  )
}
