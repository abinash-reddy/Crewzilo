import { Code2 } from 'lucide-react'

const TECH_META: Record<
  string,
  { abbr: string; bg: string; text: string }
> = {
  Python: { abbr: 'Py', bg: 'bg-sky-50 border-sky-200', text: 'text-sky-700' },
  JavaScript: {
    abbr: 'JS',
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
  },
  TypeScript: {
    abbr: 'TS',
    bg: 'bg-orange-50 border-orange-200',
    text: 'text-orange-700',
  },
  React: {
    abbr: 'Rx',
    bg: 'bg-cyan-50 border-cyan-200',
    text: 'text-cyan-700',
  },
  'Node.js': {
    abbr: 'Node',
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
  },
}

export function TechnologyStack({ technologies }: { technologies: string[] }) {
  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
      <h3 className="font-display text-sm font-semibold text-ink">
        Works with
      </h3>

      <div className="mt-3.5 grid grid-cols-5 gap-2">
        {technologies.map((tech) => {
          const meta = TECH_META[tech] ?? {
            abbr: tech.slice(0, 2),
            bg: 'bg-slate-50 border-slate-200',
            text: 'text-slate-700',
          }

          return (
            <div
              key={tech}
              className="flex flex-col items-center gap-1.5 text-center"
            >
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl border font-mono text-xs font-bold ${meta.bg} ${meta.text}`}
                title={tech}
              >
                {meta.abbr || <Code2 className="h-4 w-4" />}
              </div>
              <span className="truncate text-[10px] font-medium text-slate-600">
                {tech}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
