import { useState } from 'react'
import { DeveloperLayout } from '@/components/developer/DeveloperLayout'
import { APIEndpointExplorer } from '@/features/integrations/components/APIEndpointExplorer'
import { APIHeader } from '@/features/integrations/components/APIHeader'
import { APIKeyManager } from '@/features/integrations/components/APIKeyManager'
import { APIStats } from '@/features/integrations/components/APIStats'
import { APITabs } from '@/features/integrations/components/APITabs'
import { AiProviderCredentials } from '@/features/ai/components/AiProviderCredentials'
import { APIUsageDashboard } from '@/features/integrations/components/APIUsageDashboard'
import { AuthenticationDocs } from '@/features/integrations/components/AuthenticationDocs'
import { C402IntegrationBanner } from '@/features/integrations/components/C402IntegrationBanner'
import { IntegrationGrid } from '@/features/integrations/components/IntegrationGrid'
import { QuickDocumentation } from '@/features/integrations/components/QuickDocumentation'
import { SDKLibrary } from '@/features/integrations/components/SDKLibrary'
import { WebhookManager } from '@/features/integrations/components/WebhookManager'
import type { APICenterTab } from '@/features/integrations/types/integrationsTypes'

export function IntegrationsPage() {
  const [activeTab, setActiveTab] = useState<APICenterTab>('overview')

  return (
    <DeveloperLayout
      mobileTitle="API & Integrations"
      mobileSubtitle="Keys, Endpoints, Webhooks & SDKs"
    >
      <APIHeader />

      <APITabs activeTab={activeTab} onTabChange={setActiveTab} />

      {activeTab === 'overview' && (
        <>
          <APIStats />

          {/* Middle Row: API Keys + Endpoint Explorer + Quick Docs */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-4">
              <APIKeyManager />
            </div>
            <div className="min-w-0 lg:col-span-5">
              <APIEndpointExplorer />
            </div>
            <div className="min-w-0 lg:col-span-3">
              <QuickDocumentation />
            </div>
          </div>

          {/* Lower Row: SDKs + Integrations + Webhooks */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-4">
              <SDKLibrary onSelectDocs={() => setActiveTab('endpoints')} />
            </div>
            <div className="min-w-0 lg:col-span-4">
              <IntegrationGrid />
            </div>
            <div className="min-w-0 lg:col-span-4">
              <WebhookManager />
            </div>
          </div>

          {/* Usage & Banner Row */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <APIUsageDashboard />
            </div>
            <div className="min-w-0 space-y-5 lg:col-span-5">
              <AuthenticationDocs />
              <C402IntegrationBanner />
            </div>
          </div>
        </>
      )}

      {activeTab === 'providers' && <AiProviderCredentials />}

      {activeTab === 'keys' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <APIKeyManager showSearch />
          </div>
          <div className="min-w-0 space-y-5 lg:col-span-4">
            <AuthenticationDocs />
            <QuickDocumentation />
          </div>
        </div>
      )}

      {activeTab === 'endpoints' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-9">
            <APIEndpointExplorer />
          </div>
          <div className="min-w-0 space-y-5 lg:col-span-3">
            <AuthenticationDocs />
            <QuickDocumentation />
          </div>
        </div>
      )}

      {activeTab === 'webhooks' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <WebhookManager />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <QuickDocumentation />
          </div>
        </div>
      )}

      {activeTab === 'sdks' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <SDKLibrary />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <AuthenticationDocs />
          </div>
        </div>
      )}

      {activeTab === 'integrations' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <IntegrationGrid showControls />
          </div>
          <div className="min-w-0 lg:col-span-4">
            <C402IntegrationBanner />
          </div>
        </div>
      )}
    </DeveloperLayout>
  )
}
