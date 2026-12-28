import { Link } from 'react-router-dom'
import { Home } from 'lucide-react'

interface AgentBreadcrumbsProps {
  agentName: string
}

export function AgentBreadcrumbs({ agentName }: AgentBreadcrumbsProps) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex items-center gap-2 text-xs font-medium text-slate-500"
    >
      <Link
        to="/home"
        className="inline-flex items-center gap-1 transition-colors hover:text-forge"
      >
        <Home className="h-3.5 w-3.5" />
        <span>Home</span>
      </Link>
      <span aria-hidden="true" className="text-slate-300">
        /
      </span>
      <Link
        to="/marketplace"
        className="transition-colors hover:text-forge"
      >
        Explore Agents
      </Link>
      <span aria-hidden="true" className="text-slate-300">
        /
      </span>
      <span className="truncate font-semibold text-ink">{agentName}</span>
    </nav>
  )
}
