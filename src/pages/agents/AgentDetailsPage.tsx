import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { AgentBreadcrumbs } from '@/components/agent-details/AgentBreadcrumbs'
import { AgentCapabilities } from '@/components/agent-details/AgentCapabilities'
import { AgentDemo } from '@/components/agent-details/AgentDemo'
import { AgentHeader } from '@/components/agent-details/AgentHeader'
import { AgentNotFound } from '@/components/agent-details/AgentNotFound'
import { AgentOverview } from '@/components/agent-details/AgentOverview'
import { AgentPricingPanel } from '@/components/agent-details/AgentPricingPanel'
import { AgentReviews } from '@/components/agent-details/AgentReviews'
import { AgentTabs } from '@/components/agent-details/AgentTabs'
import { AgentUpdates } from '@/components/agent-details/AgentUpdates'
import { AgentWorkflow } from '@/components/agent-details/AgentWorkflow'
import { BlockchainPaymentCard } from '@/components/agent-details/BlockchainPaymentCard'
import { DeveloperProfile } from '@/components/agent-details/DeveloperProfile'
import { TechnologyStack } from '@/components/agent-details/TechnologyStack'
import { SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import {
  getAgentDetailData,
  type AgentDetailTab,
} from '@/data/mockAgentDetails'
import { isLiveAgentId } from '@/features/agents/api/agentsApi'
import { LiveAgentDetails } from '@/features/agents/components/LiveAgentDetails'

/** Real agents (UUID ids) load from the API; slug ids are the labelled demo catalogue. */
export function AgentDetailsPage() {
  const { id } = useParams<{ id: string }>()
  if (isLiveAgentId(id)) return <LiveAgentDetails key={id} agentId={id} />
  // key: a new id remounts the page, resetting tab and share state.
  return <DemoAgentDetailsPage key={id ?? ''} id={id} />
}

function DemoAgentDetailsPage({ id }: { id: string | undefined }) {
  const data = getAgentDetailData(id)
  const prefersReduced = useReducedMotion()

  const [activeTab, setActiveTab] = useState<AgentDetailTab>('overview')
  const [favorites, setFavorites] = useState<string[]>([])
  const [shareCopied, setShareCopied] = useState(false)

  if (!data) {
    return <AgentNotFound requestedId={id} />
  }

  const isFavorite = favorites.includes(data.agent.id)

  const handleToggleFavorite = () => {
    setFavorites((prev) =>
      prev.includes(data.agent.id)
        ? prev.filter((item) => item !== data.agent.id)
        : [...prev, data.agent.id]
    )
  }

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 2000)
    } catch {
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 2000)
    }
  }

  return (
    <div className="min-h-screen bg-bg text-ink">
      <SiteHeader />

      <main>
        {/* Soft gradient top header strip */}
        <div
          className="border-b border-slate-200/70"
          style={{
            background:
              'linear-gradient(110deg, var(--primary-soft) 0%, #FFFFFF 55%, var(--primary-soft) 100%)',
          }}
        >
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <AgentBreadcrumbs agentName={data.agent.name} />

            <div className="mt-5">
              <AgentHeader
                data={data}
                isFavorite={isFavorite}
                onToggleFavorite={handleToggleFavorite}
                shareCopied={shareCopied}
                onShare={handleShare}
              />
            </div>
          </div>
        </div>

        {/* Main 70 / 30 Two-Column Body */}
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Mobile Pricing Card (below header on mobile/tablet) */}
            <div className="lg:hidden">
              <AgentPricingPanel data={data} />
            </div>

            {/* Left 70% Main Content */}
            <div className="min-w-0 space-y-6 lg:col-span-8">
              <AgentTabs
                activeTab={activeTab}
                onTabChange={setActiveTab}
                reviewCountLabel={data.agent.reviewCountLabel}
              />

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={
                    prefersReduced ? { opacity: 1 } : { opacity: 0, y: 8 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-8"
                >
                  {activeTab === 'overview' && (
                    <>
                      <AgentOverview data={data} />
                      <AgentCapabilities capabilities={data.capabilities} />
                      <AgentDemo data={data} />
                    </>
                  )}

                  {activeTab === 'capabilities' && (
                    <AgentCapabilities capabilities={data.capabilities} />
                  )}

                  {activeTab === 'how-it-works' && (
                    <>
                      <AgentWorkflow data={data} />
                      <AgentDemo data={data} />
                    </>
                  )}

                  {activeTab === 'pricing' && (
                    <div className="space-y-4">
                      <h2 className="font-display text-xl font-bold text-ink">
                        Usage-Based Pricing (C402 Demo)
                      </h2>
                      <AgentPricingPanel data={data} />
                      <BlockchainPaymentCard />
                    </div>
                  )}

                  {activeTab === 'reviews' && <AgentReviews data={data} />}

                  {activeTab === 'updates' && <AgentUpdates data={data} />}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right 30% Sidebar */}
            <aside className="space-y-5 lg:col-span-4">
              <div className="hidden lg:block">
                <AgentPricingPanel data={data} />
              </div>
              <DeveloperProfile data={data} />
              <TechnologyStack technologies={data.technologies} />
              <BlockchainPaymentCard />
            </aside>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
