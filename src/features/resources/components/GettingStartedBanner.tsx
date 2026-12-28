import { brand } from '@/config/brand'
import { Link } from 'react-router-dom'
import { ArrowRight, Code2 } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function GettingStartedBanner() {
  return (
    <div
      className="relative flex h-full flex-col justify-between overflow-hidden rounded-2xl p-6 text-white shadow-[0_18px_40px_-14px_rgba(48,67,230,0.5)]"
      style={{
        background:
          'linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 60%, var(--primary-hover) 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-5 -right-5 flex h-28 w-28 items-center justify-center rounded-2xl border border-white/15 bg-white/10"
      >
        <Code2 className="h-12 w-12 text-white/40" />
      </div>

      <div className="relative">
        <h2 className="font-display text-xl font-bold leading-snug">
          Get Started with {brand.name}
        </h2>
        <p className="mt-2 max-w-xs text-xs leading-relaxed text-white/85">
          Build your first AI agent, test it, and publish it to the marketplace.
        </p>
      </div>

      <Link to="/dev/agents/new" className="relative mt-5 inline-block w-fit">
        <Button
          size="sm"
          className="bg-white text-forge shadow-sm hover:bg-emerald-50"
        >
          Start Building
          <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </Link>
    </div>
  )
}
