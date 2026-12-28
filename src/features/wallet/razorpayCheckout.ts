/**
 * Razorpay's hosted checkout. Its script is loaded only when someone starts a
 * payment, and card details go straight to Razorpay: this app never sees them.
 */
const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

export interface RazorpayPaid {
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}

interface RazorpayResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

interface RazorpayInstance {
  open(): void
  on(event: 'payment.failed', handler: (res: { error?: { description?: string } }) => void): void
}

type RazorpayCtor = new (options: Record<string, unknown>) => RazorpayInstance

let loading: Promise<RazorpayCtor> | null = null

function loadCheckout(): Promise<RazorpayCtor> {
  const existing = (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay
  if (existing) return Promise.resolve(existing)
  loading ??= new Promise<RazorpayCtor>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = CHECKOUT_SRC
    script.async = true
    script.onload = () => {
      const ctor = (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay
      if (ctor) resolve(ctor)
      else reject(new Error('Razorpay checkout did not load.'))
    }
    script.onerror = () => {
      loading = null
      reject(new Error('Razorpay checkout could not be reached. Check your connection and try again.'))
    }
    document.head.appendChild(script)
  })
  return loading
}

export async function openRazorpayCheckout(input: { keyId: string; orderId: string; amountPaise: number }): Promise<RazorpayPaid> {
  const Razorpay = await loadCheckout()
  return new Promise<RazorpayPaid>((resolve, reject) => {
    const checkout = new Razorpay({
      key: input.keyId,
      order_id: input.orderId,
      amount: input.amountPaise,
      currency: 'INR',
      name: 'Agent credits',
      description: 'Credits for running agents',
      handler: (res: RazorpayResponse) =>
        resolve({
          razorpayOrderId: res.razorpay_order_id,
          razorpayPaymentId: res.razorpay_payment_id,
          razorpaySignature: res.razorpay_signature,
        }),
      modal: { ondismiss: () => reject(new Error('Payment was cancelled before it finished.')) },
    })
    checkout.on('payment.failed', (res) => reject(new Error(res.error?.description ?? 'The payment did not go through.')))
    checkout.open()
  })
}
