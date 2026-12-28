import { useState } from 'react'
import { Check, Copy, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TryEndpointPanel } from '@/features/integrations/components/TryEndpointPanel'
import type { APIEndpointDoc } from '@/features/integrations/types/integrationsTypes'

export function EndpointDetails({ endpoint }: { endpoint: APIEndpointDoc }) {
  const [copiedReq, setCopiedReq] = useState(false)
  const [copiedRes, setCopiedRes] = useState(false)
  const [tryOpen, setTryOpen] = useState(false)

  const curlSnippet = `curl -X ${endpoint.method} "https://api.agentforge.invalid${endpoint.path}" \\\n  -H "Authorization: Bearer YOUR_API_KEY"${
    endpoint.sampleRequestBody
      ? ` \\\n  -H "Content-Type: application/json" \\\n  -d '${endpoint.sampleRequestBody.replace(/\n\s*/g, ' ')}'`
      : ''
  }`

  const copyText = async (text: string, which: 'req' | 'res') => {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      // ignore
    }
    if (which === 'req') {
      setCopiedReq(true)
      window.setTimeout(() => setCopiedReq(false), 1600)
    } else {
      setCopiedRes(true)
      window.setTimeout(() => setCopiedRes(false), 1600)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
                endpoint.method === 'GET'
                  ? 'bg-emerald-50 text-forge-bright'
                  : 'bg-emerald-50 text-forge'
              }`}
            >
              {endpoint.method}
            </span>
            <code className="font-mono text-xs font-bold text-ink">
              {endpoint.path}
            </code>
          </div>
          <p className="mt-1 text-xs text-slate-600">{endpoint.description}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setTryOpen((prev) => !prev)}
          className="h-8 text-xs"
        >
          <Play className="h-3 w-3 text-forge" />
          Try Endpoint
        </Button>
      </div>

      {endpoint.parameters.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs">
          <span className="font-semibold text-ink">Parameters: </span>
          {endpoint.parameters.map((p, idx) => (
            <span key={p.name} className="text-slate-600">
              <code className="font-mono text-forge">{p.name}</code> (
              {p.type}){idx < endpoint.parameters.length - 1 ? ', ' : ''}
            </span>
          ))}
        </div>
      )}

      {/* Request Block */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-ink text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-xs text-slate-400">
          <span>Request (Illustrative)</span>
          <button
            type="button"
            onClick={() => copyText(curlSnippet, 'req')}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
          >
            {copiedReq ? (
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
        </div>
        <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-amber-200">
          <code>{curlSnippet}</code>
        </pre>
      </div>

      {/* Response Block */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-ink text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-xs text-slate-400">
          <span>Response (Illustrative Example)</span>
          <button
            type="button"
            onClick={() => copyText(endpoint.sampleResponse, 'res')}
            className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
          >
            {copiedRes ? (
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
        </div>
        <pre className="overflow-x-auto p-3 font-mono text-xs leading-relaxed text-emerald-300">
          <code>{endpoint.sampleResponse}</code>
        </pre>
      </div>

      <TryEndpointPanel
        endpoint={endpoint}
        open={tryOpen}
        onClose={() => setTryOpen(false)}
      />
    </div>
  )
}
