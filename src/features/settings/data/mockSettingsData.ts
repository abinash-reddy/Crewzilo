import { brand } from '@/config/brand'
import type {
  DemoAccountInfo,
  DemoApiKey,
  DemoIntegration,
  DemoInvoice,
  DemoPlanOption,
  DemoPreferences,
  DemoPrivacySettings,
  DemoProfile,
  DemoSecurityState,
} from '@/features/settings/types/settingsTypes'

export const INITIAL_DEMO_PROFILE: DemoProfile = {
  avatarUrl: '',
  avatarPresetColor: 'from-forge to-forge-bright',
  fullName: 'Abinash Kankanala',
  username: 'abinash.dev',
  email: 'abinash@example.invalid',
  phone: '+91 98765 00010',
  title: 'Full Stack Developer | AI Agent Builder | UI/UX Designer',
  bio: 'Building AI agents, full-stack products and designing user-first experiences. Passionate about Agentic AI, C402 and the Cardano ecosystem.',
  location: 'Hyderabad, India',
  websiteUrl: 'https://abinash.example.invalid',
  linkedinUrl: 'https://linkedin.example.invalid/in/abinashkankanala',
  githubUrl: 'https://github.example.invalid/abinashkankanala',
  xUrl: 'https://x.example.invalid/abinash_dev',
  otherSocialUrl: 'https://instagram.example.invalid/abinash.dev',
  skills: [
    'React',
    'TypeScript',
    'Node.js',
    'Python',
    'UI/UX (Figma)',
    'Agentic AI',
    'C402',
    'Cardano',
  ],
  interests: [
    'AI Agents',
    'Frontend',
    'Design',
    'Blockchain',
    'Open Source',
    'Hackathons',
  ],
  categories: ['Developer', 'AI Architect', 'Product Designer'],
}

export const INITIAL_DEMO_ACCOUNT: DemoAccountInfo = {
  emailFrequency: 'Daily Digest',
  marketingOptIn: true,
  region: 'India (APAC)',
  language: 'English (India)',
  timezone: '(GMT+05:30) Asia/Kolkata',
  defaultWorkspace: 'AI Research',
  createdAt: 'Mar 10, 2026',
  status: 'Active (Demo)',
}

export const INITIAL_DEMO_SECURITY: DemoSecurityState = {
  twoFactorEnabled: true,
  lastPasswordChangeLabel: 'Last changed 15 days ago (demo)',
  sessions: [
    {
      id: 'sess-1',
      device: 'Windows Workstation',
      browser: 'Chrome 134',
      location: 'Hyderabad, IN (Approx.)',
      lastActive: 'Active now',
      isCurrent: true,
    },
    {
      id: 'sess-2',
      device: 'MacBook Pro 14"',
      browser: 'Safari 18',
      location: 'Bengaluru, IN (Approx.)',
      lastActive: '2 hours ago',
      isCurrent: false,
    },
    {
      id: 'sess-3',
      device: 'Pixel 9 Pro',
      browser: 'Chrome Mobile',
      location: 'Hyderabad, IN (Approx.)',
      lastActive: 'Yesterday',
      isCurrent: false,
    },
  ],
  loginEvents: [
    {
      id: 'log-1',
      timestamp: 'Today, 10:14 AM',
      device: 'Chrome 134 · Windows',
      location: 'Hyderabad, IN',
      ipPlaceholder: '198.51.100.14',
      status: 'Success',
    },
    {
      id: 'log-2',
      timestamp: 'Yesterday, 08:42 PM',
      device: 'Safari 18 · macOS',
      location: 'Bengaluru, IN',
      ipPlaceholder: '198.51.100.42',
      status: 'Success',
    },
    {
      id: 'log-3',
      timestamp: 'Mar 27, 2026 · 03:19 PM',
      device: 'Unknown CLI Client',
      location: 'Frankfurt, DE',
      ipPlaceholder: '203.0.113.88',
      status: 'Failed',
    },
  ],
}

export const INITIAL_DEMO_PREFERENCES: DemoPreferences = {
  theme: 'light',
  language: 'English (India)',
  timezone: '(GMT+05:30) Asia/Kolkata',
  defaultWorkspace: 'AI Research',
  notifications: {
    productAnnouncements: true,
    agentExecutionAlerts: true,
    workflowUpdates: true,
    paymentNotifications: true,
    securityAlerts: true,
    teamActivity: true,
    weeklySummaries: false,
  },
  accessibility: {
    reducedMotion: false,
    compactLayout: false,
    increasedContrast: false,
  },
}

export const INITIAL_DEMO_INTEGRATIONS: DemoIntegration[] = [
  {
    id: 'int-github',
    name: 'GitHub',
    description: 'Sync agent repositories, releases, and workflow triggers.',
    category: 'Developer Tools',
    connected: true,
    connectedAccountPlaceholder: '@abinash-demo',
    lastSynced: '12 mins ago',
  },
  {
    id: 'int-gdrive',
    name: 'Google Drive',
    description: 'Import knowledge base documents and export agent reports.',
    category: 'Storage',
    connected: true,
    connectedAccountPlaceholder: 'drive-demo@example.invalid',
    lastSynced: '1 hour ago',
  },
  {
    id: 'int-slack',
    name: 'Slack',
    description: 'Deliver execution alerts and approval prompts to channels.',
    category: 'Messaging',
    connected: false,
    connectedAccountPlaceholder: '',
    lastSynced: 'Not connected',
  },
  {
    id: 'int-notion',
    name: 'Notion',
    description: 'Publish research agent summaries directly to Notion pages.',
    category: 'Productivity',
    connected: true,
    connectedAccountPlaceholder: `${brand.name} Docs (Demo)`,
    lastSynced: 'Yesterday',
  },
  {
    id: 'int-firebase',
    name: 'Firebase',
    description: 'Stream simulated execution telemetry and app events.',
    category: 'Cloud',
    connected: false,
    connectedAccountPlaceholder: '',
    lastSynced: 'Not connected',
  },
  {
    id: 'int-zapier',
    name: 'Zapier',
    description: `Connect ${brand.name} triggers with 5,000+ external workflows.`,
    category: 'Automation',
    connected: false,
    connectedAccountPlaceholder: '',
    lastSynced: 'Not connected',
  },
]

export const DEMO_BILLING_PLANS: DemoPlanOption[] = [
  {
    id: 'free',
    name: 'Free',
    priceLabel: '0 ADA / month',
    executionsLimit: '100 executions / month',
    highlights: ['Community support', 'Sandbox access', '1 published agent'],
  },
  {
    id: 'starter',
    name: 'Starter',
    priceLabel: '10 ADA / month',
    executionsLimit: '5,000 executions / month',
    highlights: ['Basic analytics', 'Email support', 'Up to 5 agents'],
  },
  {
    id: 'pro',
    name: 'Pro',
    priceLabel: '50 ADA / month',
    executionsLimit: '50,000 executions / month',
    highlights: [
      'C402 payments & monetization',
      'Priority support',
      'Advanced analytics',
    ],
    popular: true,
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    priceLabel: 'Custom ADA',
    executionsLimit: 'Unlimited executions',
    highlights: [
      'Dedicated support',
      'Custom Cardano settlement',
      'SLA & custom roles',
    ],
  },
]

export const DEMO_INVOICES: DemoInvoice[] = [
  {
    id: 'INV-DEMO-2026-03',
    date: 'Mar 10, 2026',
    planName: 'Pro Plan (Demo)',
    amountAda: '50.00 ADA',
    status: 'Paid (Demo)',
  },
  {
    id: 'INV-DEMO-2026-02',
    date: 'Feb 10, 2026',
    planName: 'Starter Plan (Demo)',
    amountAda: '10.00 ADA',
    status: 'Settled (Demo)',
  },
]

export const INITIAL_DEMO_API_KEYS: DemoApiKey[] = [
  {
    id: 'key-1',
    name: 'Production Agent Runner',
    maskedValue: 'sk_live_demo_••••••8f2d',
    environment: 'Production',
    scopes: ['agents:read', 'executions:write', 'c402:read'],
    createdAt: 'Mar 12, 2026',
    lastUsed: '5 mins ago',
    status: 'Active',
  },
  {
    id: 'key-2',
    name: 'Local Studio CLI',
    maskedValue: 'sk_dev_demo_••••••41b3',
    environment: 'Development',
    scopes: ['agents:read', 'workflows:write'],
    createdAt: 'Mar 18, 2026',
    lastUsed: '2 hours ago',
    status: 'Active',
  },
  {
    id: 'key-3',
    name: 'QA Sandbox Integration',
    maskedValue: 'sk_test_demo_••••••9c7e',
    environment: 'Testing',
    scopes: ['agents:read'],
    createdAt: 'Mar 05, 2026',
    lastUsed: '6 days ago',
    status: 'Active',
  },
]

export const INITIAL_DEMO_PRIVACY: DemoPrivacySettings = {
  publicProfileVisible: true,
  displayEmailVisible: false,
  activityVisible: true,
  usageAnalytics: true,
  productCommunications: false,
}

export const FAKE_2FA_BACKUP_CODES = [
  'DEMO-4829-AF01',
  'DEMO-7310-AF02',
  'DEMO-1944-AF03',
  'DEMO-6052-AF04',
]

export const WORKSPACE_OPTIONS = [
  'AI Research',
  'Product Engineering',
  'Automation Lab',
  'Marketing & Content',
]

export const LANGUAGE_OPTIONS = [
  'English (India)',
  'English (US)',
  'English (UK)',
  'Hindi (Demo)',
  'German (Demo)',
]

export const TIMEZONE_OPTIONS = [
  '(GMT+05:30) Asia/Kolkata',
  '(GMT+00:00) UTC',
  '(GMT-05:00) America/New_York',
  '(GMT+01:00) Europe/Berlin',
  '(GMT+09:00) Asia/Tokyo',
]
