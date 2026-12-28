import { PageHero } from '@/components/ui/PageHero'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function MyAgentsHeader() {
  return (
    <PageHero
      art="home"
      title="My agents"
      description="Everything you have built: edit, version, publish and retire your agents here."
    >
            <Link to="/dev/agents/new">
              <Button className="bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold">
                <Plus className="h-4 w-4" />
                Create New Agent
              </Button>
            </Link>
    </PageHero>
  )
}
