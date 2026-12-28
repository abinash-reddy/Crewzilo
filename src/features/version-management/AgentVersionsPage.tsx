import { PageHero } from '@/components/ui/PageHero'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { LiveVersionManager } from '@/features/version-management/components/LiveVersionManager'

/**
 * Version history for the signed-in developer's agents, read from and written
 * to the API. The agent comes from the path (/dev/agents/:id/versions) or, for
 * older links, from ?agent=.
 */
export function AgentVersionsPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const agentId = id ?? searchParams.get('agent')

  return (
    <DeveloperLayout>
      <div className="space-y-5">
        <PageHero
          art="studio"
          title="Versions"
          description="Create, publish and roll back versions. Publishing lists a version in the marketplace; it does not deploy it anywhere."
          above={
            <Link to="/dev/agents" className="inline-flex items-center gap-1.5 font-medium text-white/60 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden /> My agents
            </Link>
          }
        />

        <LiveVersionManager initialAgentId={agentId} />
      </div>
    </DeveloperLayout>
  )
}
