import { Route, Routes, useParams } from 'react-router-dom'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { APIReferenceCard } from '@/features/resources/components/APIReferenceCard'
import { CodeExamplePlayground } from '@/features/resources/components/CodeExamplePlayground'
import { CommunitySupport } from '@/features/resources/components/CommunitySupport'
import { DocumentationArticle } from '@/features/resources/components/DocumentationArticle'
import { DocumentationLibrary } from '@/features/resources/components/DocumentationLibrary'
import { FAQSection } from '@/features/resources/components/FAQSection'
import { GettingStartedBanner } from '@/features/resources/components/GettingStartedBanner'
import { LearningPathDetails } from '@/features/resources/components/LearningPathDetails'
import { LearningPathGrid } from '@/features/resources/components/LearningPathGrid'
import { PopularTutorials } from '@/features/resources/components/PopularTutorials'
import { ResourceCategoryGrid } from '@/features/resources/components/ResourceCategoryGrid'
import { ResourcesHeader } from '@/features/resources/components/ResourcesHeader'
import { TutorialDetails } from '@/features/resources/components/TutorialDetails'

function DocArticleRoute() {
  const { slug } = useParams<{ slug: string }>()
  return <DocumentationArticle slug={slug} />
}

function TutorialDetailRoute() {
  const { slug } = useParams<{ slug: string }>()
  return <TutorialDetails slug={slug} />
}

function LearningPathDetailRoute() {
  const { slug } = useParams<{ slug: string }>()
  return <LearningPathDetails slug={slug} />
}

function ResourcesHomeView() {
  return (
    <>
      <ResourceCategoryGrid />

      {/* Getting Started Banner + Learning Paths */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-4">
          <GettingStartedBanner />
        </div>
        <div className="min-w-0 lg:col-span-8">
          <LearningPathGrid />
        </div>
      </div>

      {/* Documentation Library + Popular Tutorials + Code Example */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-4">
          <DocumentationLibrary />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <PopularTutorials />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <CodeExamplePlayground />
        </div>
      </div>

      {/* API Reference + FAQs + Community & Support */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-3">
          <APIReferenceCard />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <FAQSection />
        </div>
        <div className="min-w-0 lg:col-span-4">
          <CommunitySupport />
        </div>
      </div>
    </>
  )
}

export function ResourcesPage() {
  return (
    <DeveloperLayout
      mobileTitle="Developer Resources"
      mobileSubtitle="Docs, Tutorials & Learning Paths"
    >
      <ResourcesHeader />

      <Routes>
        <Route index element={<ResourcesHomeView />} />
        <Route
          path="getting-started"
          element={<DocumentationArticle slug="platform-overview" />}
        />
        <Route path="docs/:slug" element={<DocArticleRoute />} />
        <Route
          path="tutorials"
          element={<PopularTutorials showAllLink={false} />}
        />
        <Route path="tutorials/:slug" element={<TutorialDetailRoute />} />
        <Route
          path="learning-paths"
          element={<LearningPathGrid showAllLink={false} />}
        />
        <Route
          path="learning-paths/:slug"
          element={<LearningPathDetailRoute />}
        />
        <Route
          path="api-reference"
          element={
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <APIReferenceCard />
              </div>
              <div className="lg:col-span-7">
                <CodeExamplePlayground />
              </div>
            </div>
          }
        />
        <Route path="faq" element={<FAQSection showAll showSearch />} />
        <Route path="*" element={<ResourcesHomeView />} />
      </Routes>
    </DeveloperLayout>
  )
}
