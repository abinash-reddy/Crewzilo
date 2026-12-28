import { AGENT_ACCENTS, type AgentAccent } from '@/lib/agentColors'

export interface AgentInputField {
  key: string
  label: string
  type: 'textarea' | 'text' | 'select' | 'file'
  placeholder?: string
  options?: string[]
  required?: boolean
  accept?: string
}

export interface AgentExampleInput {
  label: string
  values: Record<string, string>
}

export interface BusinessAgentSpec {
  slug: string
  name: string
  category: 'Finance' | 'Support' | 'Sales' | 'Operations' | 'Product' | 'Marketing'
  accent: AgentAccent
  iconName: AgentAccent['icon']
  shortDescription: string
  fullDescription: string
  systemPrompt: string
  inputFields: AgentInputField[]
  tools: string[]
  defaultProvider: 'gemini'
  defaultModel: string
  pricePerRunAda: number
  freeDailyAllowance: number
  version: string
  outputFormat: 'markdown'
  examples: [AgentExampleInput, AgentExampleInput]
}

export const BUSINESS_AGENTS: BusinessAgentSpec[] = [
  {
    slug: 'invoicecheck',
    name: 'InvoiceCheck',
    category: 'Finance',
    accent: AGENT_ACCENTS.invoicecheck,
    iconName: 'file-spreadsheet',
    shortDescription: 'Checks invoice maths and GST (CGST/SGST/IGST) line by line and flags every mismatch.',
    fullDescription:
      'InvoiceCheck verifies every line item, subtotal, GST split (intra-state CGST+SGST vs inter-state IGST), and 15-character GSTIN format. It uses an exact invoice checking tool for every number and never gives tax or legal advice.',
    systemPrompt:
      'You are InvoiceCheck. Never do arithmetic in your head—call the invoice_check tool once with every line, the tax rate, both states and the stated totals, and copy its numbers. Output a Markdown table: Line | Qty × Rate | Stated | Recalculated | OK?. Then include Tax Summary (intra-state CGST+SGST half rate each; inter-state IGST), GSTIN 15-char format check, a verdict (e.g. "2 issues found"), and corrected totals. Only check arithmetic and format; give no tax or legal advice.',
    inputFields: [
      { key: 'invoice', label: 'Invoice text (or upload PDF/CSV, max 5 MB)', type: 'textarea', required: true, placeholder: 'Paste line items, rates, stated totals, GSTIN...' },
      { key: 'supplierState', label: 'Supplier state', type: 'text', required: true, placeholder: 'e.g. Karnataka' },
      { key: 'buyerState', label: 'Buyer state', type: 'text', required: true, placeholder: 'e.g. Karnataka' },
    ],
    tools: ['invoice_check', 'file_reader'],
    defaultProvider: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    pricePerRunAda: 1,
    freeDailyAllowance: 5,
    version: '1.0.0',
    outputFormat: 'markdown',
    examples: [
      {
        label: '3 items @ 18% GST (1 error)',
        values: {
          supplierState: 'Karnataka',
          buyerState: 'Karnataka',
          invoice:
            'GSTIN: 29ABCDE1234F1Z5\nLine 1: Laptop Stand — Qty 2 × ₹1,200 = ₹2,400\nLine 2: USB-C Hub — Qty 3 × ₹850 = ₹2,700\nLine 3: HDMI Cable — Qty 5 × ₹300 = ₹1,500\nStated Subtotal: ₹6,600\nGST 18%: ₹1,188 (CGST 9% ₹594 + SGST 9% ₹594)\nStated Total: ₹7,788',
        },
      },
      {
        label: 'Inter-state IGST check',
        values: {
          supplierState: 'Maharashtra',
          buyerState: 'Telangana',
          invoice:
            'GSTIN: 27AADCB2230M1Z2\nLine 1: Cloud Consulting — Qty 4 × ₹5,000 = ₹20,000\nLine 2: Audit Report — Qty 1 × ₹4,500 = ₹4,500\nStated Subtotal: ₹24,500\nIGST 18%: ₹4,410\nStated Total: ₹28,910',
        },
      },
    ],
  },
  {
    slug: 'replydesk',
    name: 'ReplyDesk',
    category: 'Support',
    accent: AGENT_ACCENTS.replydesk,
    iconName: 'message-square',
    shortDescription: 'Drafts on-brand replies to customer emails from your FAQ and policies, with intent, sentiment and urgency tags.',
    fullDescription:
      'ReplyDesk reads the customer message against your FAQ or policy snippet, tags Intent · Sentiment · Urgency, quotes the exact facts used, and flags when a human should step in. It never invents a policy.',
    systemPrompt:
      'You are ReplyDesk. Output: (1) Tags: Intent · Sentiment · Urgency, (2) Draft reply in the requested tone and language, (3) Facts used (exact quotes from the provided FAQ/policy), and (4) Needs a human? flag if the policy does not cover the question. Never invent a policy.',
    inputFields: [
      { key: 'message', label: 'Customer message', type: 'textarea', required: true, placeholder: 'Paste customer email or ticket...' },
      { key: 'faq', label: 'FAQ / policy source', type: 'textarea', required: true, placeholder: 'Paste your refund/shipping/support policies...' },
      { key: 'tone', label: 'Tone', type: 'select', options: ['Friendly', 'Formal'] },
      { key: 'language', label: 'Language', type: 'select', options: ['English', 'Hindi'] },
    ],
    tools: ['file_reader'],
    defaultProvider: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    pricePerRunAda: 1,
    freeDailyAllowance: 5,
    version: '1.0.0',
    outputFormat: 'markdown',
    examples: [
      {
        label: 'Refund within 14 days',
        values: {
          message: 'Hi, I bought the Pro plan 5 days ago and realised our team is not ready yet. Can I get a refund?',
          faq: 'Refund policy: Annual and monthly plans can be refunded in full within 14 days of purchase if fewer than 10 agent runs were used. Refunds take 5-7 business days.',
          tone: 'Friendly',
          language: 'English',
        },
      },
      {
        label: 'Out-of-policy custom SLA',
        values: {
          message: 'Can you guarantee 99.999% uptime with a custom penalty clause before we sign?',
          faq: 'Support policy: Standard plans include email support during IST business hours. We do not publish custom uptime penalty clauses on standard plans.',
          tone: 'Formal',
          language: 'English',
        },
      },
    ],
  },
  {
    slug: 'leadscout',
    name: 'LeadScout',
    category: 'Sales',
    accent: AGENT_ACCENTS.leadscout,
    iconName: 'search',
    shortDescription: 'Researches a company from its name or website, scores the fit against your ideal customer, and drafts a first outreach email.',
    fullDescription:
      'LeadScout researches companies only (never private individuals), cites sources when web search is configured, scores ICP fit from 0 to 100 with clear reasons, and drafts a crisp ≤120-word outreach email.',
    systemPrompt:
      'You are LeadScout. Research companies only, never private individuals. Say "unknown" rather than guessing. Output: (1) Company snapshot with source links, (2) Fit score 0-100 with reasons, (3) 3 talking points, and (4) First outreach email of at most 120 words.',
    inputFields: [
      { key: 'company', label: 'Company name or URL', type: 'text', required: true, placeholder: 'e.g. acme.com' },
      { key: 'offering', label: 'What you sell', type: 'textarea', required: true, placeholder: 'Describe your product or service...' },
      { key: 'icp', label: 'Ideal customer profile', type: 'textarea', required: true, placeholder: 'Company size, industry, pain point...' },
    ],
    tools: ['web_search'],
    defaultProvider: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    pricePerRunAda: 2,
    freeDailyAllowance: 3,
    version: '1.0.0',
    outputFormat: 'markdown',
    examples: [
      {
        label: 'Mid-market SaaS prospect',
        values: {
          company: 'Razorpay',
          offering: 'Automated GST invoice verification API for finance teams',
          icp: 'Indian fintech or SaaS companies with 100+ monthly vendor invoices',
        },
      },
      {
        label: 'Logistics operations lead',
        values: {
          company: 'Delhivery',
          offering: 'AI support triage drafts for high-volume shipping tickets',
          icp: 'Logistics platforms handling >10,000 daily support queries',
        },
      },
    ],
  },
  {
    slug: 'meetingminutes',
    name: 'MeetingMinutes',
    category: 'Operations',
    accent: AGENT_ACCENTS.meetingminutes,
    iconName: 'clipboard-list',
    shortDescription: 'Turns a meeting transcript into a summary, decisions and an action-item table with owners and due dates.',
    fullDescription:
      'MeetingMinutes distils any transcript (.txt, .vtt, .docx, or pasted text) into a 5-line summary, clear decisions, a quoted action-item table, and open questions. It writes "Unassigned" whenever no owner is named.',
    systemPrompt:
      'You are MeetingMinutes. Output: (1) 5-line summary, (2) Decisions list, (3) Markdown table: Task | Owner | Due | Quote from transcript, and (4) Open questions. If no owner is named in the transcript, write "Unassigned". Never invent owners or dates.',
    inputFields: [
      { key: 'transcript', label: 'Meeting transcript (.txt, .vtt, .docx or paste)', type: 'textarea', required: true, placeholder: 'Paste meeting notes or transcript...' },
    ],
    tools: ['file_reader'],
    defaultProvider: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    pricePerRunAda: 1,
    freeDailyAllowance: 5,
    version: '1.0.0',
    outputFormat: 'markdown',
    examples: [
      {
        label: 'Sprint planning transcript',
        values: {
          transcript:
            'Anita: We agreed to ship the invoice export by Friday.\nRohan: I will write the CSV formatter by Thursday afternoon.\nAnita: We also need someone to update the onboarding email copy, no owner yet.\nDecision: Delay mobile push notifications until next sprint.',
        },
      },
      {
        label: 'Client kickoff notes',
        values: {
          transcript:
            'Maya: Client confirmed preprod testing starts Monday.\nDev: I will share the Koios status link tomorrow.\nOpen question: Which team email should receive escalation alerts?',
        },
      },
    ],
  },
  {
    slug: 'reviewpulse',
    name: 'ReviewPulse',
    category: 'Product',
    accent: AGENT_ACCENTS.reviewpulse,
    iconName: 'bar-chart-3',
    shortDescription: 'Analyses customer reviews (paste or CSV) to find the top themes, the sentiment split, and the fixes that matter most.',
    fullDescription:
      'ReviewPulse uses the calculator tool for accurate percentages, groups reviews into the top 5 themes with real quotes, computes sentiment split, and recommends the top 3 product fixes.',
    systemPrompt:
      'You are ReviewPulse. Always call the calculator tool for percentages. Output: (1) Sentiment split (% Positive / Neutral / Negative), (2) Top 5 themes with count and one exact quote each, (3) Top 3 recommended fixes, and (4) a compact Markdown summary table suitable for charting.',
    inputFields: [
      { key: 'reviews', label: 'Customer reviews (paste or CSV)', type: 'textarea', required: true, placeholder: 'One review per line...' },
    ],
    tools: ['file_reader', 'calculator'],
    defaultProvider: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    pricePerRunAda: 1,
    freeDailyAllowance: 5,
    version: '1.0.0',
    outputFormat: 'markdown',
    examples: [
      {
        label: '8 SaaS reviews',
        values: {
          reviews:
            '1. Fast invoice checks, saved us 4 hours every Friday.\n2. Export to CSV broke on Safari once.\n3. Love the GST split breakdown!\n4. Pricing page is confusing about test ADA vs INR.\n5. Support answered within 20 minutes.\n6. Need Hindi language support in replies.\n7. Great clean interface.\n8. Uploading large PDFs timed out twice.',
        },
      },
      {
        label: 'Mobile checkout feedback',
        values: {
          reviews:
            '1. UPI checkout was instant.\n2. Receipt verification button is super reassuring.\n3. Font size on small phones feels slightly tight.\n4. Dark mode would be nice.\n5. Clear error message when my key was missing.',
        },
      },
    ],
  },
  {
    slug: 'postcraft',
    name: 'PostCraft',
    category: 'Marketing',
    accent: AGENT_ACCENTS.postcraft,
    iconName: 'calendar-days',
    shortDescription: 'Plans a week of social posts (LinkedIn, Instagram, X) from your product details, with hooks, captions and hashtags.',
    fullDescription:
      'PostCraft creates an original 7-day content calendar tailored to your audience, platforms, and tone, plus 3 short-video script outlines. Never copies other creators.',
    systemPrompt:
      'You are PostCraft. Write original content only—never copy other creators. Output: (1) A 7-day Markdown table: Day | Platform | Hook | Caption | CTA | Hashtags, and (2) 3 short-video script outlines (Hook, 3 bullets, CTA).',
    inputFields: [
      { key: 'product', label: 'Brand or product description', type: 'textarea', required: true, placeholder: 'What are you launching or promoting?' },
      { key: 'audience', label: 'Target audience', type: 'text', required: true, placeholder: 'e.g. Indian SMB founders & finance leads' },
      { key: 'platforms', label: 'Platforms', type: 'text', placeholder: 'LinkedIn, Instagram, X' },
      { key: 'tone', label: 'Tone', type: 'select', options: ['Practical & clear', 'Friendly', 'Bold'] },
      { key: 'startDate', label: 'Start date', type: 'text', placeholder: 'YYYY-MM-DD' },
    ],
    tools: ['web_search'],
    defaultProvider: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    pricePerRunAda: 1,
    freeDailyAllowance: 5,
    version: '1.0.0',
    outputFormat: 'markdown',
    examples: [
      {
        label: 'InvoiceCheck launch week',
        values: {
          product: 'InvoiceCheck — AI tool that verifies GST line items and flags mismatches in seconds.',
          audience: 'Indian SMB founders & accountants',
          platforms: 'LinkedIn, X, Instagram',
          tone: 'Practical & clear',
          startDate: '2026-12-21',
        },
      },
      {
        label: 'Support team productivity',
        values: {
          product: 'ReplyDesk — policy-grounded email drafts with human approval.',
          audience: 'E-commerce support managers',
          platforms: 'LinkedIn, Instagram',
          tone: 'Friendly',
          startDate: '2026-12-21',
        },
      },
    ],
  },
]

export function getBusinessAgentBySlug(slug: string): BusinessAgentSpec | undefined {
  const key = slug.trim().toLowerCase()
  return BUSINESS_AGENTS.find((a) => a.slug === key)
}
