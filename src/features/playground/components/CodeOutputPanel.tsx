import { useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Play,
  Terminal,
} from 'lucide-react'
import { cn } from '@/lib/utils'

interface CodeOutputPanelProps {
  language: string
  code: string
  demoPreviewOutput?: string
}

export function CodeOutputPanel({
  language,
  code,
  demoPreviewOutput,
}: CodeOutputPanelProps) {
  const [copied, setCopied] = useState(false)
  const [expanded, setExpanded] = useState(true)
  const [demoRan, setDemoRan] = useState(false)

  const lines = code.split('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      // ignore clipboard restrictions
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-ink text-slate-100 shadow-card">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#171C33] px-3.5 py-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-slate-300">
          <Terminal className="h-3.5 w-3.5 text-forge-bright" />
          {language}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-forge-bright" />
                <span className="text-forge-bright">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDemoRan(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-forge/25 px-2.5 py-1 text-xs font-medium text-white/85 transition-colors hover:bg-forge/40 hover:text-white cursor-pointer"
          >
            <Play className="h-3 w-3" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'Collapse code' : 'Expand code'}
            className="flex h-6 w-6 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Code Lines */}
      {expanded && (
        <div className="max-h-72 overflow-auto py-3 font-mono text-xs leading-relaxed">
          {lines.map((line, i) => (
            <div
              key={i}
              className={cn(
                'flex px-3.5 hover:bg-white/[0.03]',
                line.trim().startsWith('import ') || line.trim().startsWith('export ')
                  ? 'text-emerald-300'
                  : line.includes('return') || line.includes('const ')
                    ? 'text-sky-200'
                    : 'text-slate-200'
              )}
            >
              <span className="mr-4 w-6 shrink-0 select-none text-right text-slate-500">
                {i + 1}
              </span>
              <span className="whitespace-pre">{line || ' '}</span>
            </div>
          ))}
        </div>
      )}

      {/* Safe Predefined Local Demo Output */}
      {demoRan && (
        <div className="border-t border-slate-800 bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-300">
          <span className="font-semibold">Local Demo Output:</span>{' '}
          {demoPreviewOutput ??
            'Executed safe predefined demonstration preview successfully.'}
        </div>
      )}
    </div>
  )
}
