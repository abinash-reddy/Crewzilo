import { Link } from 'react-router-dom'
import {
  Code2,
  HelpCircle,
  Layers,
  PlayCircle,
  Rocket,
  ShieldCheck,
} from 'lucide-react'

const RESOURCE_CATEGORIES = [
  {
    title: 'Getting Started',
    subtitle: 'Set up in minutes.',
    to: '/dev/resources/getting-started',
    icon: Rocket,
  },
  {
    title: 'API Reference',
    subtitle: 'All endpoints and SDKs.',
    to: '/dev/resources/api-reference',
    icon: Code2,
  },
  {
    title: 'Tutorials',
    subtitle: 'Step-by-step guides.',
    to: '/dev/resources/tutorials',
    icon: PlayCircle,
  },
  {
    title: 'Examples',
    subtitle: 'Ready-to-use code.',
    to: '/dev/resources/docs/api-and-webhooks',
    icon: Layers,
  },
  {
    title: 'Best Practices',
    subtitle: 'Build better agents.',
    to: '/dev/resources/docs/deployment-best-practices',
    icon: ShieldCheck,
  },
  {
    title: 'FAQs',
    subtitle: 'Common questions.',
    to: '/dev/resources/faq',
    icon: HelpCircle,
  },
]

export function ResourceCategoryGrid() {
  return (
    <section aria-label="Resource Categories">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        {RESOURCE_CATEGORIES.map((cat) => {
          const Icon = cat.icon
          return (
            <Link
              key={cat.title}
              to={cat.to}
              className="group flex items-center gap-3 rounded-2xl border border-slate-200/85 bg-white p-3.5 shadow-card transition-all hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-soft"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-forge transition-colors group-hover:bg-forge group-hover:text-white">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-xs font-bold text-ink">
                  {cat.title}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {cat.subtitle}
                </p>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
