export interface AgentAccent {
  slug: string
  name: string
  category: string
  solid: string
  /** Lighter shade of the same hue, for dark surfaces. */
  bright: string
  soft: string
  text: string
  border: string
  icon: 'file-spreadsheet' | 'message-square' | 'search' | 'clipboard-list' | 'bar-chart-3' | 'calendar-days'
}

/**
 * Single source of truth for Crewzilo's 6 real business agents' accent colors.
 * Used across marketplace cards, Run agent, Agent studio, Workflow studio, and charts.
 */
export const AGENT_ACCENTS: Record<string, AgentAccent> = {
  invoicecheck: {
    slug: 'invoicecheck',
    name: 'InvoiceCheck',
    category: 'Finance',
    solid: '#B45309',
    bright: '#FBBF24',
    soft: '#FEF3C7',
    text: '#92400E',
    border: '#FDE68A',
    icon: 'file-spreadsheet',
  },
  replydesk: {
    slug: 'replydesk',
    name: 'ReplyDesk',
    category: 'Support',
    solid: '#0E7490',
    bright: '#22D3EE',
    soft: '#CFFAFE',
    text: '#155E75',
    border: '#A5F3FC',
    icon: 'message-square',
  },
  leadscout: {
    slug: 'leadscout',
    name: 'LeadScout',
    category: 'Sales',
    solid: '#6D28D9',
    bright: '#A78BFA',
    soft: '#EDE9FE',
    text: '#5B21B6',
    border: '#DDD6FE',
    icon: 'search',
  },
  meetingminutes: {
    slug: 'meetingminutes',
    name: 'MeetingMinutes',
    category: 'Operations',
    solid: '#15803D',
    bright: '#4ADE80',
    soft: '#DCFCE7',
    text: '#166534',
    border: '#BBF7D0',
    icon: 'clipboard-list',
  },
  reviewpulse: {
    slug: 'reviewpulse',
    name: 'ReviewPulse',
    category: 'Product',
    solid: '#BE123C',
    bright: '#FB7185',
    soft: '#FFE4E6',
    text: '#9F1239',
    border: '#FECDD3',
    icon: 'bar-chart-3',
  },
  postcraft: {
    slug: 'postcraft',
    name: 'PostCraft',
    category: 'Marketing',
    solid: '#A21CAF',
    bright: '#E879F9',
    soft: '#FAE8FF',
    text: '#86198F',
    border: '#F5D0FE',
    icon: 'calendar-days',
  },
}

const BY_CATEGORY: Record<string, AgentAccent> = {
  finance: AGENT_ACCENTS.invoicecheck,
  support: AGENT_ACCENTS.replydesk,
  sales: AGENT_ACCENTS.leadscout,
  operations: AGENT_ACCENTS.meetingminutes,
  product: AGENT_ACCENTS.reviewpulse,
  marketing: AGENT_ACCENTS.postcraft,
  coding: AGENT_ACCENTS.leadscout,
  research: AGENT_ACCENTS.replydesk,
  business: AGENT_ACCENTS.invoicecheck,
  productivity: AGENT_ACCENTS.meetingminutes,
  education: AGENT_ACCENTS.postcraft,
}

export function getAgentAccent(slugOrNameOrCategory?: string | null): AgentAccent {
  if (!slugOrNameOrCategory) return AGENT_ACCENTS.invoicecheck
  const key = slugOrNameOrCategory.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (key in AGENT_ACCENTS) return AGENT_ACCENTS[key]
  for (const [k, accent] of Object.entries(AGENT_ACCENTS)) {
    if (key.includes(k)) return accent
  }
  for (const [cat, accent] of Object.entries(BY_CATEGORY)) {
    if (key.includes(cat)) return accent
  }
  // Any other agent keeps one colour of its own, chosen from its name.
  const all = Object.values(AGENT_ACCENTS)
  let hash = 0
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return all[hash % all.length]
}
