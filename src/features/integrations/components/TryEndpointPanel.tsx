import { useEffect, useState } from 'react'
import { Play, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { APIEndpointDoc } from '@/features/integrations/types/integrationsTypes'

interface TryEndpointPanelProps {
  endpoint: APIEndpointDoc
  open: boolean
  onClose: () => void
}

export function TryEndpointPanel({
  endpoint,
  open,
  onClose,
}: TryEndpointPanelProps) {
  const [method, setMethod] = useState<'GET' | 'POST'>(endpoint.method)
  const [bodyText, setBodyText] = useState(
    endpoint.sampleRequestBody ?? '{\n  "demo": true\n}'
  )
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [simResult, setSimResult] = useState<{
    status: number
    durationMs: number
    response: string
  } | null>(null)

  useEffect(() => {
    setMethod(endpoint.method)
    setBodyText(endpoint.sampleRequestBody ?? '{\n  "demo": true\n}')
    setJsonError(null)
    setSimResult(null)
  }, [endpoint])

  if (!open) return null

  const handleRunSimulation = () => {
    if (method === 'POST') {
      try {
        JSON.parse(bodyText)
        setJsonError(null)
      } catch (err) {
        setJsonError(
          err instanceof Error ? `Invalid JSON: ${err.message}` : 'Invalid JSON body.'
        )
        return
      }
    } else {
      setJsonError(null)
    }

    setSimResult({
      status: 200,
      durationMs: 148,
      response: endpoint.sampleResponse,
    })
  }

  return (
    <div className="mt-4 rounded-xl border border-emerald-200/90 bg-emerald-50/40 p-4">
      <div className="flex items-center justify-between gap-2 pb-2">
        <span className="font-display text-xs font-bold text-ink">
          Try Endpoint (Local Simulation)
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close try endpoint panel"
          className="text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value as 'GET' | 'POST')}
          aria-label="HTTP method"
          className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-forge"
        >
          <option value="GET">GET</option>
          <option value="POST">POST</option>
        </select>
        <code className="flex-1 truncate rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700">
          https://api.agentforge.invalid{endpoint.path}
        </code>
        <Button
          type="button"
          size="sm"
          onClick={handleRunSimulation}
          className="h-8 text-xs"
        >
          <Play className="h-3 w-3" />
          Simulate
        </Button>
      </div>

      {method === 'POST' && (
        <div className="mt-2.5">
          <label className="block text-xs font-semibold uppercase text-slate-500">
            Request JSON Body
          </label>
          <textarea
            rows={4}
            value={bodyText}
            onChange={(e) => setBodyText(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 font-mono text-xs outline-none focus:border-forge"
          />
        </div>
      )}

      {jsonError && (
        <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700">
          {jsonError}
        </p>
      )}

      {simResult && (
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100">
          <div className="flex items-center justify-between border-b border-slate-800 px-3 py-1.5 text-xs">
            <span className="font-semibold text-forge-bright">
              Status: {simResult.status} OK (Simulated)
            </span>
            <span className="text-slate-400">
              Time: {simResult.durationMs} ms
            </span>
          </div>
          <pre className="overflow-x-auto p-3 font-mono text-xs text-slate-200">
            <code>{simResult.response}</code>
          </pre>
        </div>
      )}
    </div>
  )
}
