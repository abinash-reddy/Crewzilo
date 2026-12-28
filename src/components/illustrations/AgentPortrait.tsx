import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { portraitOf, type PortraitSubject } from './agentPortraits'

/**
 * An agent's picture on its own colour. Decorative: the agent's name is always
 * written next to it. `bare` leaves out the tile, for callers with their own.
 */
export function AgentPortrait({
  agent,
  className,
  bare = false,
  busy = false,
}: {
  agent: PortraitSubject
  className?: string
  bare?: boolean
  /** Bobs gently while the agent is working. */
  busy?: boolean
}) {
  const art = portraitOf(agent)
  const image = (
    <img
      src={art.src}
      width={560}
      height={560}
      alt=""
      aria-hidden
      draggable={false}
      decoding="async"
      className={cn('h-full w-full select-none object-contain', busy && 'animate-float [animation-duration:1.6s]')}
    />
  )
  if (bare) return <span className={cn('block', className)}>{image}</span>
  return (
    <span className={cn('portrait-tile block overflow-hidden rounded-2xl', className)} style={{ '--portrait': art.color } as CSSProperties}>
      {image}
    </span>
  )
}
