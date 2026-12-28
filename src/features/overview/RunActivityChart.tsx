import { useState } from 'react'
import type { ActivityDay } from './runActivity'

const COMPLETED = 'var(--live)'
const UNFINISHED = 'var(--chart-1)'
const H = 168

/** Largest "round" axis value that covers the data. */
function axisMax(value: number): number {
  for (const step of [4, 8, 12, 20, 40, 60, 100]) if (value <= step) return step
  return Math.ceil(value / 100) * 100
}

/** Finished runs per day, stacked: completed below, not finished above. */
export function RunActivityChart({ days }: { days: ActivityDay[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = axisMax(Math.max(...days.map((d) => d.completed + d.unfinished), 1))
  const shown = active === null ? null : days[active]

  return (
    <figure className="m-0">
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COMPLETED }} /> Completed</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: UNFINISHED }} /> Did not finish</span>
        <span className="ml-auto tabular-nums text-ink" aria-hidden>
          {shown ? `${shown.label}: ${shown.completed} completed, ${shown.unfinished} did not finish` : '\u00a0'}
        </span>
      </figcaption>

      <div className="relative mt-4 pl-7" aria-hidden onMouseLeave={() => setActive(null)}>
        {[1, 0.5, 0].map((f) => (
          <div key={f} className="absolute left-0 right-0 flex items-center gap-2" style={{ top: (1 - f) * H }}>
            <span className="w-5 -translate-y-1/2 text-right text-xs tabular-nums text-ink-soft">{max * f}</span>
            <span className="h-px flex-1 bg-line" />
          </div>
        ))}
        {days.every((d) => d.completed + d.unfinished === 0) && (
          <p className="absolute inset-x-0 z-10 pl-7 text-center text-sm text-ink-soft" style={{ top: H / 2 - 32 }}>
            <span className="bg-white px-3">No finished runs in this period</span>
          </p>
        )}
        <div className="relative flex items-end gap-1 sm:gap-2" style={{ height: H }}>
          {days.map((d, i) => (
            <div
              key={d.key}
              onMouseEnter={() => setActive(i)}
              className={`flex h-full flex-1 flex-col items-center justify-end gap-[2px] rounded-t-md ${active === i ? 'bg-mist' : ''}`}
            >
              {d.unfinished > 0 && (
                <span className="w-full max-w-6 rounded-t" style={{ height: (d.unfinished / max) * H, background: UNFINISHED }} />
              )}
              {d.completed > 0 && (
                <span
                  className={`w-full max-w-6 ${d.unfinished > 0 ? '' : 'rounded-t'}`}
                  style={{ height: (d.completed / max) * H, background: COMPLETED }}
                />
              )}
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink-soft">
          <span>{days[0]?.label}</span>
          <span>{days[Math.floor(days.length / 2)]?.label}</span>
          <span>Today</span>
        </div>
      </div>

      <table className="sr-only">
        <caption>Finished runs per day</caption>
        <thead><tr><th>Day</th><th>Completed</th><th>Did not finish</th></tr></thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.key}><td>{d.label}</td><td>{d.completed}</td><td>{d.unfinished}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
