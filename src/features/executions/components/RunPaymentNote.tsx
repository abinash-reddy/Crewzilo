import { useQuery } from '@tanstack/react-query'
import { Coins } from 'lucide-react'
import { executionsApi } from '@/features/executions/api/executionsApi'
import { cn } from '@/lib/utils'

const STATUS_TEXT = { held: 'on hold until the run finishes', paid: 'charged', refunded: 'returned to you' } as const

/**
 * One line saying what paid for a run, read from the ledger. Renders nothing
 * for free runs or while the answer is unknown, so it never shows a guess.
 */
export function RunPaymentNote({ executionId, status }: { executionId: string; status: string }) {
  // The run's status is part of the key: a hold becomes a charge or a refund when the run ends.
  const { data } = useQuery({
    queryKey: ['execution-payment', executionId, status],
    queryFn: () => executionsApi.payment(executionId),
    retry: false,
  })
  const p = data?.payment
  if (!p) return null
  const amount = p.currency === 'INR' ? `₹${(p.amountMinor / 100).toFixed(2)}` : `${(p.amountMinor / 1_000_000).toFixed(2)} ADA`
  const source =
    p.method === 'credits'
      ? 'from your credits'
      : p.mode === 'on-chain'
        ? 'paid on Cardano'
        : 'simulated Cardano payment (no ADA moved)'
  return (
    <p
      className={cn(
        'inline-flex flex-wrap items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold',
        p.status === 'refunded' ? 'bg-mist text-ink-soft' : 'bg-gold-soft text-gold-deep'
      )}
    >
      <Coins className="h-3.5 w-3.5" aria-hidden />
      {amount} {source}
      {p.method === 'credits' && ` · ${STATUS_TEXT[p.status]}`}
    </p>
  )
}
