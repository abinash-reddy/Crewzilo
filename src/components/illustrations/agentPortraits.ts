import calendar from '@/assets/agents/calendar.webp'
import code from '@/assets/agents/code.webp'
import email from '@/assets/agents/email.webp'
import headline from '@/assets/agents/headline.webp'
import invoice from '@/assets/agents/invoice.webp'
import lead from '@/assets/agents/lead.webp'
import maker from '@/assets/agents/maker.webp'
import meeting from '@/assets/agents/meeting.webp'
import numbers from '@/assets/agents/numbers.webp'
import page from '@/assets/agents/page.webp'
import post from '@/assets/agents/post.webp'
import pulse from '@/assets/agents/pulse.webp'
import research from '@/assets/agents/research.webp'
import review from '@/assets/agents/review.webp'
import support from '@/assets/agents/support.webp'
import tutor from '@/assets/agents/tutor.webp'
import units from '@/assets/agents/units.webp'
import words from '@/assets/agents/words.webp'

/**
 * The agent characters, rendered by `scripts/render-art.mjs agents`. Each one
 * holds the thing it works with, so an agent can be recognised before its name
 * is read. `color` tints the tile behind it; `ink` is readable text on that tint.
 */
export interface AgentPortraitArt {
  src: string
  color: string
  ink: string
}

export const AGENT_PORTRAITS = {
  code: { src: code, color: '#3B7BFF', ink: '#123A8C' },
  research: { src: research, color: '#14B8AE', ink: '#0A5550' },
  page: { src: page, color: '#2FA4F0', ink: '#0B4A75' },
  numbers: { src: numbers, color: '#F5A623', ink: '#6B4300' },
  calendar: { src: calendar, color: '#F0525B', ink: '#8A1720' },
  units: { src: units, color: '#84C52C', ink: '#3A5C08' },
  words: { src: words, color: '#9B5DE5', ink: '#4F2390' },
  post: { src: post, color: '#F25CA2', ink: '#8C1B55' },
  headline: { src: headline, color: '#F2C230', ink: '#664B00' },
  email: { src: email, color: '#38BDF8', ink: '#0A4C6B' },
  support: { src: support, color: '#1FC8A0', ink: '#07543F' },
  review: { src: review, color: '#B56BE8', ink: '#5C2388' },
  meeting: { src: meeting, color: '#A3D13B', ink: '#43590A' },
  tutor: { src: tutor, color: '#D6456B', ink: '#7D1735' },
  invoice: { src: invoice, color: '#2FA37C', ink: '#0B4B36' },
  lead: { src: lead, color: '#7468F2', ink: '#33289C' },
  pulse: { src: pulse, color: '#EC4080', ink: '#861341' },
  maker: { src: maker, color: '#8FA3C7', ink: '#2C3C5C' },
} satisfies Record<string, AgentPortraitArt>

export type AgentPortraitName = keyof typeof AGENT_PORTRAITS

/** What an agent's name says it does. First match wins, so narrower words come first. */
const BY_NAME: [RegExp, AgentPortraitName][] = [
  [/headline|title|product ?pen/, 'headline'],
  [/faq/, 'support'],
  [/cash/, 'invoice'],
  [/pric(e|ing)/, 'numbers'],
  [/stock|inventory/, 'units'],
  [/hire|recruit|job ?post/, 'review'],
  [/follow ?up/, 'email'],
  [/policy|terms/, 'page'],
  [/pitch|coach/, 'tutor'],
  [/business plan|plan ?builder/, 'maker'],
  [/e-?mail|inbox|letter/, 'email'],
  [/reply|support|help ?desk|customer/, 'support'],
  [/invoice|bill|receipt|expense/, 'invoice'],
  [/\blead|sales|prospect/, 'lead'],
  [/meeting|minutes|stand-?up/, 'meeting'],
  [/pulse|sentiment|feedback/, 'pulse'],
  [/day ?count|deadline|calendar|schedule|planner/, 'calendar'],
  [/unit|convert|measure/, 'units'],
  [/word ?(fit|limit)|writer? limit|\bedit/, 'words'],
  [/post|social|market(?!sense)|campaign/, 'post'],
  [/page|web|url|site/, 'page'],
  [/study|tutor|teach|learn|quiz/, 'tutor'],
  [/code|develop|debug|program/, 'code'],
  [/number|calc|math|finance|budget|tax/, 'numbers'],
  [/draft|review|proof/, 'review'],
  [/research|brief|sense|search|insight/, 'research'],
  [/write|copy|content/, 'words'],
]

const BY_CATEGORY: Record<string, AgentPortraitName> = {
  coding: 'code',
  research: 'research',
  finance: 'numbers',
  marketing: 'post',
  business: 'maker',
  productivity: 'calendar',
  education: 'tutor',
  support: 'support',
  sales: 'lead',
  operations: 'meeting',
  product: 'pulse',
}

export interface PortraitSubject {
  name?: string | null
  slug?: string | null
  category?: string | { name: string | null } | null
}

/** The character for an agent: by what its name says, then by category, then the general maker. */
export function portraitName({ name, slug, category }: PortraitSubject): AgentPortraitName {
  const text = `${name ?? ''} ${(slug ?? '').replace(/-/g, ' ')}`.toLowerCase()
  for (const [pattern, portrait] of BY_NAME) if (pattern.test(text)) return portrait
  const kind = (typeof category === 'string' ? category : category?.name)?.toLowerCase() ?? ''
  return BY_CATEGORY[kind] ?? 'maker'
}

export function portraitOf(subject: PortraitSubject): AgentPortraitArt {
  return AGENT_PORTRAITS[portraitName(subject)]
}
