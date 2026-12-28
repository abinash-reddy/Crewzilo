import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, CreditCard, FlaskConical, Loader2 } from 'lucide-react'
import { walletApi } from '@/features/wallet/api/walletApi'
import { openRazorpayCheckout } from '@/features/wallet/razorpayCheckout'
import { cn } from '@/lib/utils'

const PRESETS = [100, 250, 500, 1000]

/** Credits are bought in whole rupees; the server works in paise. */
function toPaise(rupees: string): number | null {
  if (!/^\d{1,6}$/.test(rupees.trim())) return null
  const paise = Number(rupees.trim()) * 100
  return paise >= 100 ? paise : null
}

/**
 * Adds credits to the signed-in user's wallet. With Razorpay keys on the server
 * this is a real test-mode checkout; without them the server offers sandbox
 * credits, which are labelled as test money everywhere they appear.
 */
export function AddCreditsCard({ onAdded }: { onAdded?: (paise: number) => void }) {
  const queryClient = useQueryClient()
  const [rupees, setRupees] = useState('250')
  const [done, setDone] = useState<string | null>(null)
  const options = useQuery({ queryKey: ['wallet-topup-options'], queryFn: walletApi.getTopUpOptions, staleTime: 60_000 })

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['wallet-live-balance'] })
    void queryClient.invalidateQueries({ queryKey: ['wallet-live-transactions'] })
  }

  const add = useMutation({
    mutationFn: async (paise: number) => {
      if (options.data?.razorpay.configured && options.data.razorpay.keyId) {
        const { order } = await walletApi.createRazorpayOrder(paise)
        const paid = await openRazorpayCheckout({
          keyId: options.data.razorpay.keyId,
          orderId: order.razorpay_order_id,
          amountPaise: paise,
        })
        await walletApi.verifyRazorpayPayment(paid)
        return paise
      }
      await walletApi.addTestCredits(paise)
      return paise
    },
    onSuccess: (paise) => {
      setDone(`₹${(paise / 100).toFixed(2)} added to your credits.`)
      refresh()
      onAdded?.(paise)
    },
    onMutate: () => setDone(null),
  })

  const paise = toPaise(rupees)
  const razorpay = options.data?.razorpay.configured === true
  const sandbox = options.data?.sandbox === true
  const available = razorpay || sandbox

  return (
    <section aria-labelledby="add-credits-title" className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="add-credits-title" className="font-brand text-lg font-bold text-ink">
            Add credits
          </h2>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">
            Credits pay for runs of priced agents. A run puts its price on hold, and you are only charged when it finishes.
          </p>
        </div>
        {options.data && (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',
              razorpay ? 'bg-live-soft text-live' : 'bg-wait-soft text-wait'
            )}
          >
            {razorpay ? <CreditCard className="h-3.5 w-3.5" aria-hidden /> : <FlaskConical className="h-3.5 w-3.5" aria-hidden />}
            {razorpay ? 'Razorpay test mode' : sandbox ? 'Sandbox test credits' : 'Top-ups not configured'}
          </span>
        )}
      </div>

      {options.isLoading ? (
        <p className="mt-5 text-sm text-ink-soft">Checking how this server takes payments…</p>
      ) : options.isError ? (
        <p role="alert" className="mt-5 text-sm text-danger">
          Payment options could not be loaded: {(options.error as Error).message}
        </p>
      ) : !available ? (
        <p className="mt-5 rounded-xl border border-dashed border-line p-4 text-sm text-ink-soft">
          This server has no payment gateway configured, so credits cannot be bought here yet.
        </p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-2" role="group" aria-label="Amount">
            {PRESETS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setRupees(String(value))}
                aria-pressed={rupees === String(value)}
                className={cn(
                  'h-10 rounded-xl border px-4 text-sm font-semibold tabular-nums cursor-pointer',
                  rupees === String(value)
                    ? 'border-ink bg-ink text-white'
                    : 'border-line bg-white text-ink hover:border-ink/40'
                )}
              >
                ₹{value}
              </button>
            ))}
            <label className="flex h-10 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm text-ink-soft focus-within:border-ink">
              ₹
              <input
                inputMode="numeric"
                value={rupees}
                onChange={(e) => setRupees(e.target.value.replace(/[^\d]/g, ''))}
                aria-label="Amount in rupees"
                className="w-20 bg-transparent font-semibold tabular-nums text-ink outline-none"
              />
            </label>
            <button
              type="button"
              disabled={paise === null || add.isPending}
              onClick={() => paise !== null && add.mutate(paise)}
              className="btn-gold inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              {add.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
              {razorpay ? 'Pay with Razorpay' : 'Add test credits'}
            </button>
          </div>
          <p className="mt-3 text-xs text-ink-soft">
            {razorpay
              ? 'Opens Razorpay’s own checkout. The server credits your wallet only after it verifies Razorpay’s signature.'
              : 'Test money for trying the payment flow. It has no real-world value and is labelled as sandbox credit in your transactions.'}{' '}
            {options.data && `1 ADA is priced at ₹${options.data.adaInrRate} here (a fixed test rate).`}
          </p>
          {paise === null && rupees !== '' && <p className="mt-2 text-xs text-danger">Enter a whole amount of at least ₹1.</p>}
          {add.isError && (
            <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {(add.error as Error).message}
            </p>
          )}
          {done && (
            <p role="status" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-live-soft px-3 py-2 text-sm font-medium text-live">
              <CheckCircle2 className="h-4 w-4" aria-hidden />
              {done}
            </p>
          )}
        </>
      )}
    </section>
  )
}
