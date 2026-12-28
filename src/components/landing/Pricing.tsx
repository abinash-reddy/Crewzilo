import { Coins } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import { usePaymentFlowStore } from '@/features/payments/store/usePaymentFlowStore'
import { ArtImage } from '@/components/illustrations/ArtImage'
import { PrimaryLink, Section, SectionHeading } from './primitives'

const FACTS = [
  { title: 'You see the price first', body: 'Every agent has one price per run. Free agents cost nothing, and you confirm before a paid one starts.' },
  { title: 'You pay only for finished work', body: 'The price is put on hold when the run starts. If it fails or you stop it, the hold is returned.' },
  { title: 'Two ways to pay', body: 'Credits in rupees, or ADA on the Cardano network. You choose for each run.' },
]

export function Pricing() {
  const user = useAuthStore((s) => s.user)
  const showPayment = usePaymentFlowStore((s) => s.show)
  return (
    <Section id="pricing" tone="mist" labelledBy="pricing-title">
      <div className="grid grid-cols-1 gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-20">
        <div>
          <SectionHeading
            id="pricing-title"
            title="Pay for the work that runs"
            intro="No monthly plan. Pay for one run at a time, or use the free agents."
          />
          <div className="mt-8 flex flex-wrap gap-3">
            <PrimaryLink to={user ? '/dev' : '/auth/signup'}>Start building</PrimaryLink>
            <button
              type="button"
              onClick={() => showPayment()}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white px-6 py-3 text-[0.975rem] font-semibold text-ink hover:border-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge focus-visible:ring-offset-2"
            >
              <Coins className="h-4 w-4 text-gold-deep" aria-hidden /> See how a paid run settles
            </button>
          </div>
          <p className="mt-6 text-sm text-ink-soft">This is a test version: payments use test money only.</p>
          <ArtImage name="wallet" className="mt-8 hidden h-64 w-auto lg:block" />
        </div>

        <div className="self-center">
          <ul className="space-y-4">
            {FACTS.map((p) => (
              <li key={p.title} className="rounded-3xl bg-white p-7 shadow-card">
                <h3 className="font-brand text-lg font-bold text-ink">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{p.body}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  )
}
