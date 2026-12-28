import { useState } from 'react'
import {
  Brain,
  Calculator,
  Code2,
  Database,
  FileText,
  Globe,
  Plus,
  Zap,
} from 'lucide-react'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'
import type { PlaygroundToolItem } from '@/features/playground/types/playgroundTypes'
import { cn } from '@/lib/utils'

function PlaygroundToolIcon({
  name,
}: {
  name: PlaygroundToolItem['iconName']
}) {
  const Icon =
    name === 'code'
      ? Code2
      : name === 'globe'
        ? Globe
        : name === 'file-text'
          ? FileText
          : name === 'database'
            ? Database
            : name === 'calculator'
              ? Calculator
              : Brain

  return <Icon className="h-3.5 w-3.5 text-forge" />
}

export function EnabledTools() {
  const tools = usePlaygroundStore((s) => s.tools)
  const toggleTool = usePlaygroundStore((s) => s.toggleTool)
  const addCustomTool = usePlaygroundStore((s) => s.addCustomTool)

  const [adding, setAdding] = useState(false)
  const [newToolName, setNewToolName] = useState('')

  const handleAdd = () => {
    if (!newToolName.trim()) return
    addCustomTool(newToolName)
    setNewToolName('')
    setAdding(false)
  }

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card">
      <div className="flex items-center justify-between gap-2 pb-3">
        <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
          <Zap className="h-4 w-4 text-forge" />
          Enabled Tools
        </span>
        <button
          type="button"
          onClick={() => setAdding((prev) => !prev)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Tool
        </button>
      </div>

      {adding && (
        <div className="mb-3 flex gap-1.5">
          <input
            type="text"
            value={newToolName}
            onChange={(e) => setNewToolName(e.target.value)}
            placeholder="Custom tool name..."
            className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 text-xs outline-none focus:border-forge"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="rounded-lg bg-forge px-3 text-xs font-semibold text-on-primary cursor-pointer"
          >
            Add
          </button>
        </div>
      )}

      <div className="space-y-2.5 border-t border-slate-100 pt-3">
        {tools.map((tool) => (
          <div
            key={tool.id}
            className="flex items-center justify-between gap-2"
            title={tool.configNote}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50/70">
                <PlaygroundToolIcon name={tool.iconName} />
              </span>
              <span className="truncate text-xs font-medium text-ink">
                {tool.name}
              </span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={tool.enabled}
              aria-label={`Toggle ${tool.name}`}
              onClick={() => toggleTool(tool.id)}
              className={cn(
                'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer',
                tool.enabled ? 'bg-forge-bright' : 'bg-slate-200'
              )}
            >
              <span
                className={cn(
                  'inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform',
                  tool.enabled ? 'translate-x-4.5' : 'translate-x-1'
                )}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
