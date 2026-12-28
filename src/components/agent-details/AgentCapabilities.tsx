import {
  BarChart3,
  BookOpen,
  Bug,
  Code2,
  FileText,
  Layers,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { type CapabilityItem } from '@/data/mockAgentDetails'

function CapabilityIcon({ name }: { name: CapabilityItem['iconName'] }) {
  const Icon =
    name === 'code'
      ? Code2
      : name === 'bug'
        ? Bug
        : name === 'book-open'
          ? BookOpen
          : name === 'refresh-cw'
            ? RefreshCw
            : name === 'layers'
              ? Layers
              : name === 'file-text'
                ? FileText
                : name === 'search'
                  ? Search
                  : name === 'bar-chart'
                    ? BarChart3
                    : name === 'shield'
                      ? ShieldCheck
                      : Sparkles

  return <Icon className="h-4 w-4 text-forge" />
}

export function AgentCapabilities({
  capabilities,
}: {
  capabilities: CapabilityItem[]
}) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-forge">
          <Code2 className="h-4 w-4" />
        </span>
        <h2 className="font-display text-xl font-bold text-ink">
          Key Capabilities
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {capabilities.map((cap) => (
          <div
            key={cap.title}
            className="flex items-start gap-3.5 rounded-2xl border border-slate-200/85 bg-white p-4 shadow-card transition-colors hover:border-emerald-200"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50/70">
              <CapabilityIcon name={cap.iconName} />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold text-ink">
                {cap.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {cap.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
