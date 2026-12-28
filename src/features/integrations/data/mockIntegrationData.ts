import { brand } from '@/config/brand'
import type { IntegrationApp } from '@/features/integrations/types/integrationsTypes'

export const INITIAL_INTEGRATIONS: IntegrationApp[] = [
  {
    id: 'int-gdrive',
    name: 'Google Drive',
    description: 'Save generated reports and agent outputs to Drive folders.',
    category: 'Storage',
    connected: true,
    capabilities: ['Read documents (Planned)', 'Export PDF/Markdown artifacts'],
  },
  {
    id: 'int-notion',
    name: 'Notion',
    description: 'Publish research briefs and summaries to Notion pages.',
    category: 'Knowledge',
    connected: false,
    capabilities: ['Create database entries', 'Sync agent documentation'],
  },
  {
    id: 'int-slack',
    name: 'Slack',
    description: 'Send workflow completion alerts and summaries to channels.',
    category: 'Messaging',
    connected: false,
    capabilities: ['Channel notifications', 'Slash command triggers (Planned)'],
  },
  {
    id: 'int-github',
    name: 'GitHub',
    description: 'Connect repositories for CodeGen Pro PR reviews.',
    category: 'Developer',
    connected: true,
    capabilities: ['Read PR diffs (Planned)', 'Post review comments'],
  },
  {
    id: 'int-zapier',
    name: 'Zapier',
    description: `Bridge ${brand.name} webhooks into 5,000+ external apps.`,
    category: 'Automation',
    connected: false,
    capabilities: ['Webhook triggers', 'Multi-app zaps (Planned)'],
  },
  {
    id: 'int-firebase',
    name: 'Firebase',
    description: 'Sync agent session logs and auth events with Firebase.',
    category: 'Backend',
    connected: false,
    capabilities: ['Firestore export (Planned)', 'Auth event hooks'],
  },
]
