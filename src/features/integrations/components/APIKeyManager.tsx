import { useMemo, useState } from 'react'
import {
  Check,
  Copy,
  KeyRound,
  MoreHorizontal,
  Plus,
  Power,
  Search,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { CreateAPIKeyModal } from '@/features/integrations/components/CreateAPIKeyModal'
import { useIntegrationsStore } from '@/features/integrations/store/useIntegrationsStore'
import { cn } from '@/lib/utils'

export function APIKeyManager({
  showSearch = false,
}: {
  showSearch?: boolean
}) {
  const apiKeys = useIntegrationsStore((s) => s.apiKeys)
  const toggleKeyStatus = useIntegrationsStore((s) => s.toggleKeyStatus)
  const deleteDemoKey = useIntegrationsStore((s) => s.deleteDemoKey)

  const [createOpen, setCreateOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [envFilter, setEnvFilter] = useState<string>('All')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return apiKeys.filter((k) => {
      const matchesQ =
        !q ||
        k.name.toLowerCase().includes(q) ||
        k.maskedPreview.toLowerCase().includes(q)
      const matchesEnv = envFilter === 'All' || k.environment === envFilter
      return matchesQ && matchesEnv
    })
  }, [apiKeys, search, envFilter])

  const handleCopy = async (id: string, masked: string) => {
    try {
      await navigator.clipboard.writeText(masked)
    } catch {
      // ignore
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId(null), 1600)
  }

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-forge" />
            <h2 className="font-display text-sm font-bold text-ink">
              Your API Keys
            </h2>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCreateOpen(true)}
            className="h-8 px-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Create New Key
          </Button>
        </div>

        {showSearch && (
          <div className="mt-3 flex flex-wrap gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search keys..."
                className="h-8 w-full rounded-lg border border-slate-200 pl-8 pr-2 text-xs outline-none focus:border-forge"
              />
            </div>
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              aria-label="Filter keys by environment"
              className="h-8 rounded-lg border border-slate-200 px-2 text-xs"
            >
              <option value="All">All Envs</option>
              <option value="Production">Production</option>
              <option value="Development">Development</option>
              <option value="Testing">Testing</option>
            </select>
          </div>
        )}

        <div className="mt-3.5 space-y-2.5">
          {filtered.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-400">
              No matching demo keys.
            </p>
          ) : (
            filtered.map((keyItem) => (
              <div
                key={keyItem.id}
                className="relative flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-forge">
                    <KeyRound className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-xs font-semibold text-ink">
                      {keyItem.name}
                    </p>
                    <p className="truncate font-mono text-xs text-slate-500">
                      {keyItem.maskedPreview}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={cn(
                      'rounded-full px-2 py-0.5 text-xs font-semibold',
                      keyItem.status === 'Active'
                        ? 'bg-emerald-50 text-forge-bright'
                        : 'bg-slate-100 text-slate-500'
                    )}
                  >
                    {keyItem.status}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(keyItem.id, keyItem.maskedPreview)
                    }
                    aria-label={`Copy masked ${keyItem.name}`}
                    title="Copy masked placeholder"
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-forge cursor-pointer"
                  >
                    {copiedId === keyItem.id ? (
                      <Check className="h-3.5 w-3.5 text-forge-bright" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() =>
                        setMenuId(menuId === keyItem.id ? null : keyItem.id)
                      }
                      aria-label={`Manage ${keyItem.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>

                    {menuId === keyItem.id && (
                      <div className="absolute right-0 z-20 mt-1 w-36 rounded-xl border border-slate-200 bg-white p-1 shadow-soft">
                        <button
                          type="button"
                          onClick={() => {
                            toggleKeyStatus(keyItem.id)
                            setMenuId(null)
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-forge cursor-pointer"
                        >
                          <Power className="h-3.5 w-3.5" />
                          {keyItem.status === 'Active'
                            ? 'Deactivate'
                            : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteDemoKey(keyItem.id)
                            setMenuId(null)
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Mock placeholder keys only — not persisted to localStorage.
      </p>

      <CreateAPIKeyModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />
    </div>
  )
}
