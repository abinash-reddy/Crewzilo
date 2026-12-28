import { useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'

const EXPLORER: Record<string, string> = {
  preprod: 'https://preprod.cardanoscan.io/address/',
  preview: 'https://preview.cardanoscan.io/address/',
  mainnet: 'https://cardanoscan.io/address/',
}

/** Where payments to this server go. Public information: anyone paying needs it. */
export function ReceivingAddress({ address, network }: { address: string; network: string }) {
  const [copied, setCopied] = useState(false)
  const explorer = EXPLORER[network.toLowerCase()]
  return (
    <div className="tone-plum tile-tone rounded-2xl p-5">
      <h3 className="font-brand text-base font-bold text-ink">This server’s Cardano address</h3>
      <p className="mt-1 text-sm text-ink-soft">
        ADA paid for a run is sent here. It works like an account number: anyone may see it, and nobody can take money out with it.{' '}
        {network !== 'mainnet' && `It is on the ${network} test network, so never send real ADA to it.`}
      </p>
      <p className="mt-3 break-all rounded-xl bg-white p-3 font-mono text-xs leading-relaxed text-ink">{address}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(address).then(() => {
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1500)
            })
          }}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-ink px-4 text-sm font-semibold text-white cursor-pointer"
        >
          {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          {copied ? 'Copied' : 'Copy address'}
        </button>
        {explorer && (
          <a
            href={`${explorer}${address}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink"
          >
            See its payments <ExternalLink className="h-4 w-4" aria-hidden />
          </a>
        )}
      </div>
    </div>
  )
}
