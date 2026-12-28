import type { ReactNode } from 'react'

function Word({ tone, coin, name, children }: { tone: string; coin: string; name: string; children: ReactNode }) {
  return (
    <div className={`${tone} flex items-start gap-4`}>
      <span
        aria-hidden
        className="tone-solid flex h-14 w-14 shrink-0 items-center justify-center rounded-full font-brand text-2xl font-extrabold shadow-card ring-4 ring-[var(--tone-soft)]"
      >
        {coin}
      </span>
      <div>
        <dt className="font-brand text-lg font-bold leading-tight text-ink">{name}</dt>
        <dd className="mt-1 text-[0.95rem] leading-relaxed text-ink-soft">{children}</dd>
      </div>
    </div>
  )
}

/** The money words used on this page, before any of them is used. */
export function MoneyExplained({ adaInrRate }: { adaInrRate: number | null }) {
  return (
    <section aria-labelledby="money-explained" className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-6">
      <h2 id="money-explained" className="type-title text-ink">The money here, in plain words</h2>
      <dl className="mt-5 grid gap-6 md:grid-cols-2">
        <Word tone="tone-teal" coin="₹" name="Credits">
          Rupees you add to your account, like recharging a phone. Each priced run takes its price from here.
        </Word>
        <Word tone="tone-gold" coin="₳" name="ADA">
          The money of Cardano, an online payment network that no single bank runs. ₳ is its sign, the way ₹ is for rupees.
          {adaInrRate !== null && ` This server counts 1 ADA as ₹${adaInrRate}, a fixed test rate.`}
        </Word>
        <Word tone="tone-plum" coin="T" name="Test ADA">
          Practice ADA from Cardano’s test network. It works the same way, it is free to get and it cannot be sold. Everything
          here uses it.
        </Word>
        <Word tone="tone-coral" coin="L" name="Lovelace">
          The small change of ADA, as paise are to a rupee. 1 ADA is 1,000,000 lovelace.
        </Word>
      </dl>
    </section>
  )
}
