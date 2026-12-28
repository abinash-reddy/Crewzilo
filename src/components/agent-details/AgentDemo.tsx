import { useState } from 'react'
import { Check, Copy, Play, Terminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type AgentDetailData } from '@/data/mockAgentDetails'

export function AgentDemo({ data }: { data: AgentDetailData }) {
  const [hasRun, setHasRun] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.sampleOutput)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <section
      id="agent-demo"
      className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">
            See {data.agent.name} in Action
          </h2>
          <p className="text-xs text-slate-500">
            Interactive local demonstration (no external AI API or wallet call).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => setHasRun(true)}
            className="bg-gradient-to-r from-forge to-forge-deep"
          >
            <Play className="h-3.5 w-3.5" />
            Run Demo
          </Button>
          <Button variant="outline" size="sm" onClick={handleCopy}>
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-forge-bright" />
                <span className="text-forge-bright">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Sample Request */}
      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Sample Request
        </p>
        <p className="mt-1 font-mono text-xs text-slate-800">
          {data.sampleInput}
        </p>
      </div>

      {/* Code Editor Output */}
      <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Terminal className="h-3.5 w-3.5 text-forge-bright" />
            output.{data.demoLanguage === 'typescript' ? 'ts' : 'json'}
          </span>
          <span className={hasRun ? 'text-forge-bright' : 'text-slate-500'}>
            {hasRun
              ? 'Demo output generated locally ✓'
              : 'Preview ready · Click Run Demo'}
          </span>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
          <code>{data.sampleOutput}</code>
        </pre>
      </div>
    </section>
  )
}
