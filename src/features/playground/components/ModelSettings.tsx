import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'
import type { ResponseStyleOption } from '@/features/playground/types/playgroundTypes'

export function ModelSettings() {
  const temperature = usePlaygroundStore((s) => s.temperature)
  const maxTokens = usePlaygroundStore((s) => s.maxTokens)
  const responseStyle = usePlaygroundStore((s) => s.responseStyle)
  const setTemperature = usePlaygroundStore((s) => s.setTemperature)
  const setMaxTokens = usePlaygroundStore((s) => s.setMaxTokens)
  const setResponseStyle = usePlaygroundStore((s) => s.setResponseStyle)

  return (
    <div className="space-y-3">
      <div>
        <div className="flex items-center justify-between text-xs">
          <label className="font-medium text-slate-600">Temperature</label>
          <span className="font-mono font-semibold text-forge">
            {temperature.toFixed(1)}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={temperature}
          onChange={(e) => setTemperature(parseFloat(e.target.value))}
          aria-label="Temperature"
          className="mt-1.5 w-full accent-forge cursor-pointer"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-600">
          Max Tokens
        </label>
        <input
          type="number"
          min={256}
          max={32768}
          step={256}
          value={maxTokens}
          onChange={(e) => setMaxTokens(Number(e.target.value) || 2048)}
          aria-label="Maximum tokens"
          className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2.5 text-right text-xs font-medium text-ink outline-none focus:border-forge"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-600">
          Response Style
        </label>
        <select
          value={responseStyle}
          onChange={(e) =>
            setResponseStyle(e.target.value as ResponseStyleOption)
          }
          aria-label="Response style"
          className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-ink outline-none focus:border-forge cursor-pointer"
        >
          <option value="Concise">Concise</option>
          <option value="Balanced">Balanced</option>
          <option value="Detailed">Detailed</option>
        </select>
      </div>
    </div>
  )
}
