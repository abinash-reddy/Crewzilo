import { isTerminalStatus, type Execution } from '@/features/executions/api/executionsApi'

export interface ActivityDay {
  /** Local calendar day, YYYY-MM-DD. */
  key: string
  label: string
  completed: number
  /** Failed, timed out or cancelled. */
  unfinished: number
}

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Finished runs per local day for the last `days` days, oldest first. Empty days stay in. */
export function runActivity(runs: Pick<Execution, 'status' | 'createdAt'>[], days = 14, now = new Date()): ActivityDay[] {
  const out: ActivityDay[] = []
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
    out.push({ key: dayKey(d), label: d.toLocaleDateString('en', { day: 'numeric', month: 'short' }), completed: 0, unfinished: 0 })
  }
  const byKey = new Map(out.map((d) => [d.key, d]))
  for (const run of runs) {
    const day = byKey.get(dayKey(new Date(run.createdAt)))
    if (!day || !isTerminalStatus(run.status)) continue
    if (run.status === 'completed') day.completed += 1
    else day.unfinished += 1
  }
  return out
}

/** Completed runs as a share of all finished ones, or null when none finished. */
export function successRate(byStatus: Partial<Record<string, number>>): number | null {
  const done = byStatus.completed ?? 0
  const total = done + (byStatus.failed ?? 0) + (byStatus.timed_out ?? 0)
  return total === 0 ? null : done / total
}
