import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Code2, Copy } from 'lucide-react'
import {
  CODE_EXAMPLES,
  type CodeExampleTab,
} from '@/features/resources/data/codeExamples'
import { cn } from '@/lib/utils'

const CODE_TABS: CodeExampleTab[] = ['REST API', 'JavaScript', 'Python']

export function CodeExamplePlayground() {
  const [tab, setTab] = useState<CodeExampleTab>('JavaScript')
  const [copied, setCopied] = useState(false)

  const current = CODE_EXAMPLES[tab]
  const lines = current.code.split('\n')

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.code)
    } catch {
      // ignore
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <span className="inline-flex items-center gap-2 font-display text-sm font-bold text-ink">
            <Code2 className="h-4 w-4 text-forge" />
            Code Example
          </span>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            {CODE_TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer',
                  tab === t
                    ? 'bg-forge text-on-primary'
                    : 'text-slate-600 hover:text-ink'
                )}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-800 bg-ink text-slate-100">
          <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-xs text-slate-400">
            <span className="font-mono">{current.title}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-forge-bright" />
                  <span className="text-forge-bright">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>

          <div className="max-h-56 overflow-auto py-2.5 font-mono text-xs leading-relaxed">
            {lines.map((line, idx) => (
              <div key={idx} className="flex px-3 hover:bg-white/[0.03]">
                <span className="mr-3 w-5 shrink-0 select-none text-right text-slate-500">
                  {idx + 1}
                </span>
                <span className="whitespace-pre text-white/85">
                  {line || ' '}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
          {current.explanation}
        </p>
      </div>

      <Link
        to={`/dev/resources/docs/${current.relatedSlug}`}
        className="mt-2 inline-block text-xs font-semibold text-forge hover:underline"
      >
        Read API &amp; Webhooks Docs →
      </Link>
    </div>
  )
}
