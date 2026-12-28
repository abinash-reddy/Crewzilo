import { PageHero } from '@/components/ui/PageHero'
import { DocumentationSearch } from '@/features/resources/components/DocumentationSearch'

export function ResourcesHeader() {
  return (
    <div className="space-y-4">
      <PageHero
        art="code"
        title="Developer resources"
        description="Guides, references and examples for building agents people can rely on."
      />
      <DocumentationSearch />
    </div>
  )
}
