import { useEffect } from 'react'
import { executionsApi, isTerminalStatus } from '@/features/executions/api/executionsApi'
import { usePolling } from '@/features/executions/hooks/usePolling'
import { useExecutionRunStore } from '@/features/executions/store/useExecutionStores'

/**
 * The run in progress, kept up to date: live text over SSE, with polling for
 * steps, logs and status, which also covers a stream that is unavailable.
 * Leaving the page only stops listening; it never cancels the run.
 */
export function useLiveRun() {
  const run = useExecutionRunStore()
  const { execution, poll, applyStreamEvent, setStreaming } = run
  const active = Boolean(execution && !isTerminalStatus(execution.status))
  usePolling(poll, active)

  const executionId = execution?.id
  useEffect(() => {
    if (!executionId || !active) return
    const ctrl = new AbortController()
    setStreaming(true)
    executionsApi
      .stream(executionId, (ev) => applyStreamEvent(executionId, ev), ctrl.signal)
      .then(() => void poll().catch(() => undefined))
      .catch(() => undefined)
      .finally(() => setStreaming(false))
    return () => ctrl.abort()
    // Store actions are stable; this reconnects only for a new run (active -> finished ends it).
  }, [executionId, active, applyStreamEvent, setStreaming, poll])

  return { run, active }
}
