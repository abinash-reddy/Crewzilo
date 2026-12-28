import { PLAYGROUND_MODEL_OPTIONS } from '@/features/playground/data/playgroundMockData'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'
import type { PlaygroundModelProvider } from '@/features/playground/types/playgroundTypes'

export function ModelSelector() {
  const modelProvider = usePlaygroundStore((s) => s.modelProvider)
  const modelName = usePlaygroundStore((s) => s.modelName)
  const setModelProvider = usePlaygroundStore((s) => s.setModelProvider)
  const setModelName = usePlaygroundStore((s) => s.setModelName)

  const currentProvider =
    PLAYGROUND_MODEL_OPTIONS.find((m) => m.provider === modelProvider) ??
    PLAYGROUND_MODEL_OPTIONS[0]

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-600">Provider</label>
        <select
          value={modelProvider}
          onChange={(e) =>
            setModelProvider(e.target.value as PlaygroundModelProvider)
          }
          aria-label="Model provider"
          className="h-8 w-40 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-ink outline-none focus:border-forge cursor-pointer"
        >
          {PLAYGROUND_MODEL_OPTIONS.map((opt) => (
            <option key={opt.provider} value={opt.provider}>
              {opt.provider}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-600">Model</label>
        <select
          value={modelName}
          onChange={(e) => setModelName(e.target.value)}
          aria-label="Model name"
          className="h-8 w-40 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-ink outline-none focus:border-forge cursor-pointer"
        >
          {currentProvider.models.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}
