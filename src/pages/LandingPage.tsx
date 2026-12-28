import { useEffect } from 'react'
import { AgentPreview } from '@/components/landing/AgentPreview'
import { WorkGallery } from '@/components/landing/WorkGallery'
import { Hero } from '@/components/landing/Hero'
import { HowItWorks } from '@/components/landing/HowItWorks'
import { Pricing } from '@/components/landing/Pricing'
import { FinalCta, SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import { brand } from '@/config/brand'

/**
 * Home page: what it is, work it has done, the agents, how to start and what it
 * costs. The technical explanation lives on /how-it-works and /developers.
 */
export function LandingPage() {
  useEffect(() => {
    document.title = `${brand.name} · ${brand.tagline}`
  }, [])

  return (
    <div className="brand-surface min-h-screen bg-white font-body text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-forge focus:shadow-soft"
      >
        Skip to content
      </a>
      <SiteHeader tone="stage" />
      <main id="main">
        <Hero />
        <WorkGallery />
        <AgentPreview />
        <HowItWorks />
        <Pricing />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}
