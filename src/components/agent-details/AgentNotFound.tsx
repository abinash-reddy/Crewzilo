import { brand } from '@/config/brand'
import { Link } from 'react-router-dom'
import { ArrowLeft, Bot } from 'lucide-react'
import { SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import { Button } from '@/components/ui/button'

export function AgentNotFound({ requestedId }: { requestedId?: string }) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-3xl border border-slate-200/85 bg-white p-10 shadow-soft">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-forge">
            <Bot className="h-8 w-8" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold text-ink sm:text-3xl">
            Agent Not Found
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
            We couldn’t find an AI agent matching{' '}
            {requestedId ? (
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
                {requestedId}
              </code>
            ) : (
              'that ID'
            )}{' '}
            in the {brand.name} marketplace.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link to="/marketplace">
              <Button>
                <ArrowLeft className="h-4 w-4" />
                Back to Marketplace
              </Button>
            </Link>
            <Link to="/home">
              <Button variant="outline">Go Home</Button>
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
