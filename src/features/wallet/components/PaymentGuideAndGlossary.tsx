import { brand } from '@/config/brand'
import { CheckCircle2, Coins, CreditCard, ShieldCheck, Wallet } from 'lucide-react'
import { Term } from '@/components/ui/ds'

const PAYMENT_STEPS = [
  {
    num: 1,
    icon: CreditCard,
    title: 'Add money',
    body: 'Buy credits in rupees (UPI or card, via Razorpay test mode), or use free test ADA.',
  },
  {
    num: 2,
    icon: Coins,
    title: 'Run an agent',
    body: 'It asks for a small fee first. This is the web’s “402 Payment Required” signal.',
  },
  {
    num: 3,
    icon: Wallet,
    title: 'Approve the payment',
    body: 'Your wallet app (Lace or Eternl) asks you to confirm. Nobody can spend from it without you.',
  },
  {
    num: 4,
    icon: ShieldCheck,
    title: 'Check & give a receipt',
    body: 'The server checks the payment on Cardano and sends a digitally signed receipt.',
  },
  {
    num: 5,
    icon: CheckCircle2,
    title: 'Everyone gets paid fairly',
    body: 'The developer’s share and the platform fee are both written in the ledger.',
  },
]

export const PAYMENT_GLOSSARY: Array<{ term: string; definition: string }> = [
  { term: 'Blockchain', definition: 'A shared public record of payments that no single company can secretly change.' },
  { term: 'Cardano', definition: `The blockchain ${brand.name} uses for agent payments.` },
  { term: 'ADA', definition: 'Cardano’s currency. On testnet it is free practice money with no real value.' },
  { term: 'Lovelace', definition: 'The smallest unit of ADA. 1 ADA = 1,000,000 lovelace (like ₹1 = 100 paise). We store every amount in whole lovelace or paise, never decimals.' },
  { term: 'Testnet / Faucet', definition: 'A practice copy of Cardano; a faucet is a website that gives you free test ADA.' },
  { term: 'Wallet', definition: 'An app (Lace, Eternl) that holds your ADA and approves payments. We never see your secret keys.' },
  { term: 'Transaction hash (tx hash)', definition: 'The unique 64-character ID of a payment. Anyone can look it up on an explorer.' },
  { term: 'C402', definition: `${brand.name}’s pay-per-use protocol: request → “402 Payment Required” → pay → verify → receipt.` },
  { term: 'Nonce', definition: 'A one-time code inside each payment request, so the same payment can’t be used twice.' },
  { term: 'Signed receipt (Ed25519)', definition: 'A tamper-proof proof of payment. If anyone edits it, the check fails.' },
  { term: 'Double-entry ledger', definition: 'Every movement is written twice (where the money came from and where it went), so the totals always balance.' },
  { term: 'Razorpay', definition: 'The Indian payment gateway we use for rupee top-ups (UPI and cards). It is in test mode here.' },
  { term: 'Settlement', definition: 'The moment a payment is confirmed and the balances move from Pending to Settled.' },
]

export function PaymentGuideAndGlossary() {
  return (
    <div className="space-y-5">
      {/* WAL-3: How payments work strip */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-brand text-base font-bold text-[var(--ink)]">How payments work</h2>
          <span className="rounded-full bg-[var(--warn-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--warn)]">
            Cardano Preprod testnet · test money only
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PAYMENT_STEPS.map((s) => {
            const Icon = s.icon
            return (
              <div key={s.num} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-[var(--ink-2)]">0{s.num}</span>
                </div>
                <p className="mt-2 text-xs font-semibold text-[var(--ink)]">{s.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-2)]">{s.body}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* WAL-4: Plain-English Glossary */}
      <details className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-card">
        <summary className="cursor-pointer font-brand text-base font-bold text-[var(--ink)]">What do these words mean?</summary>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PAYMENT_GLOSSARY.map((item) => (
            <div key={item.term} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3">
              <dt className="text-xs font-semibold text-[var(--ink)]">
                <Term term={item.term} definition={item.definition} />
              </dt>
              <dd className="mt-1 text-xs leading-relaxed text-[var(--ink-2)]">{item.definition}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  )
}
