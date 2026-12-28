import { useEffect, useRef } from 'react'
import { ArtImage } from '@/components/illustrations/ArtImage'
import { cn } from '@/lib/utils'

export type HostMood = 'idle' | 'watch' | 'hide' | 'busy' | 'error' | 'happy'

/**
 * The robot beside the sign-in forms. Its eyes follow the pointer, or the text
 * being typed (`progress`, 0 to 1), and it covers them for a password.
 * Decorative: every state is also written in the form itself.
 */
export function AuthHost({ mood, progress, className }: { mood: HostMood; progress: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const following = mood === 'idle'

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const look = (x: number, y: number) => {
      el.style.setProperty('--ex', x.toFixed(3))
      el.style.setProperty('--ey', y.toFixed(3))
    }
    // While typing, the form is to the left: read along with the text.
    if (mood === 'watch') return look(-1 + progress * 0.9, 0.55)
    if (!following) return look(0, 0)
    look(0, 0)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect()
        const clamp = (n: number) => Math.max(-1, Math.min(1, n))
        look(clamp((e.clientX - box.left - box.width / 2) / 500), clamp((e.clientY - box.top - box.height * 0.32) / 350))
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [mood, progress, following])

  const hidden = mood === 'hide'
  return (
    <div ref={ref} aria-hidden className={cn('auth-host relative aspect-square', mood === 'error' && 'auth-host-shake', className)}>
      <div className="absolute inset-0 animate-float">
        <ArtImage name="greet" eager className={cn('auth-pose', hidden && 'opacity-0')} />
        <ArtImage name="hide" eager className={cn('auth-pose', !hidden && 'opacity-0')} />
        <svg viewBox="0 0 760 760" className="absolute inset-0 h-full w-full">
          <g className="auth-eyes" fill="var(--gold)" stroke="var(--gold)" strokeLinecap="round" strokeWidth="0">
            {mood === 'happy' ? (
              <path d="M277 250q28-46 56 0M427 250q28-46 56 0" fill="none" strokeWidth="17" />
            ) : mood === 'error' ? (
              <path d="M280 246l52-24M480 246l-52-24" fill="none" strokeWidth="17" />
            ) : (
              !hidden && (
                <g className="auth-blink">
                  <rect x="288" y="200" width="35" height="70" rx="17.5" />
                  <rect x="437" y="200" width="35" height="70" rx="17.5" />
                </g>
              )
            )}
            <path
              d={mood === 'error' ? 'M356 300q24-20 48 0' : mood === 'busy' ? 'M362 292h36' : 'M352 284q28 26 56 0'}
              fill="none"
              strokeWidth="11"
            />
          </g>
        </svg>
      </div>
    </div>
  )
}
