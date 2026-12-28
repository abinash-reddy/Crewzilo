import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react'
import { walletApi } from '@/features/wallet/api/walletApi'
import { describeWalletError, installedWallets, signOwnership, type InstalledWallet } from '@/features/wallet/cip30'

/** Links a Cardano wallet by having it sign a one-time message. */
export function LinkWalletCard({ network }: { network: string }) {
  const queryClient = useQueryClient()
  const [wallets, setWallets] = useState<InstalledWallet[]>(installedWallets)

  const linked = useQuery({ queryKey: ['cardano-linked-wallets'], queryFn: () => walletApi.getLinkedWallets(), retry: false })

  const link = useMutation({
    mutationFn: async (wallet: InstalledWallet) => {
      const challenge = await walletApi.createWalletChallenge()
      const proof = await signOwnership(wallet, challenge.message, network === 'mainnet')
      return walletApi.verifyWallet({ nonce: challenge.nonce, walletName: wallet.name.slice(0, 64), ...proof })
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['cardano-linked-wallets'] }),
  })

  const items = linked.data?.wallets ?? []

  return (
    <section className="rounded-2xl border border-line bg-white p-6 shadow-card">
      <h2 className="font-brand text-lg font-bold text-ink">Cardano wallet</h2>
      <p className="mt-1 text-sm text-ink-soft">
        Your wallet signs a one-time message to prove the address is yours. Nothing is spent, and your keys never leave the wallet.
      </p>

      {items.length > 0 && (
        <ul className="mt-4 space-y-2">
          {items.map((w) => (
            <li key={w.id} className="flex items-center gap-3 rounded-xl bg-mist px-4 py-3">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-live" aria-hidden />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{w.wallet_name ?? 'Wallet'} · {w.network}</span>
                <span className="type-code block truncate text-ink-soft" title={w.address}>{w.address}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {linked.isError && <p role="alert" className="mt-4 text-sm text-danger">Linked wallets could not be loaded: {(linked.error as Error).message}</p>}

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        {wallets.map((w) => (
          <button
            key={w.id}
            type="button"
            disabled={link.isPending}
            onClick={() => link.mutate(w)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-forge px-4 text-sm font-semibold text-on-primary hover:bg-forge-deep disabled:opacity-50"
          >
            {link.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <KeyRound className="h-4 w-4" aria-hidden />}
            Link {w.name}
          </button>
        ))}
        {wallets.length === 0 && (
          <>
            <p className="text-sm text-ink-soft">
              No Cardano wallet found in this browser. Install Lace or Eternl, switch it to {network}, then check again.
            </p>
            <button
              type="button"
              onClick={() => setWallets(installedWallets())}
              className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink hover:border-ink"
            >
              Check again
            </button>
          </>
        )}
      </div>
      {link.isError && <p role="alert" className="mt-3 text-sm text-danger">{describeWalletError(link.error)}</p>}
      {link.isSuccess && <p role="status" className="mt-3 text-sm text-live">Wallet linked. The server checked the signature.</p>}
    </section>
  )
}
