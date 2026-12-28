import { DEFAULT_AGENT_DRAFT, toolsWith } from '@/features/agent-builder/data/builderMockData'
import type { AgentBuilderDraft, ToolTone } from '@/features/agent-builder/types/builderTypes'

export interface AgentTemplate {
  id: string
  label: string
  hint: string
  tone: ToolTone
  draft: AgentBuilderDraft
}

/** The tone colours as plain values, for drawings that cannot read CSS variables. */
export const TONE_HEX: Record<ToolTone, string> = {
  gold: '#D99A06',
  teal: '#0F9D8A',
  coral: '#E5484D',
  plum: '#8E4EC6',
  sky: '#0E8FC4',
  lime: '#5C9A14',
}

const make = (
  id: string,
  label: string,
  hint: string,
  tone: ToolTone,
  patch: Partial<AgentBuilderDraft>,
  toolIds: string[] = []
): AgentTemplate => ({
  id,
  label,
  hint,
  tone,
  draft: {
    ...DEFAULT_AGENT_DRAFT,
    // A ready-made agent starts private: it becomes public only when its owner publishes it.
    visibility: 'private',
    ...patch,
    marketplaceCategory: patch.category ?? DEFAULT_AGENT_DRAFT.marketplaceCategory,
    tools: toolsWith(toolIds),
  },
})

/**
 * Starting points that run as they are: every tool they switch on is one the
 * engine has, and none needs a key. `blank` is the empty studio.
 */
export const AGENT_TEMPLATES: AgentTemplate[] = [
  make('blank', 'Blank', 'Start from nothing', 'gold', { visibility: 'public' }),
  make('code', 'Code helper', 'Explains and fixes code', 'sky', {
    name: 'Code Helper',
    shortDescription: 'Explains, reviews and fixes code you paste in.',
    fullDescription: 'Paste a function or an error message. Code Helper explains what happens, points out bugs and suggests a corrected version.',
    category: 'Coding',
    iconKey: 'code',
    tags: ['Code review', 'Debugging'],
    temperature: 0.2,
    responseFormat: 'Code',
    systemInstructions:
      'You are a senior software engineer reviewing code. Work only from the code you are given and say when something is missing. Explain the problem in one or two sentences, then show the corrected code, then list anything the user should test. Never claim you ran the code.',
    starterPrompts: ['Why does this return undefined? function add(a, b) { a + b }', 'Review this for bugs: for (let i = 0; i <= items.length; i++) total += items[i].price'],
  }),
  make('research', 'Research brief', 'Turns notes into a summary', 'teal', {
    name: 'Research Brief',
    shortDescription: 'Turns pasted notes or articles into a short, structured brief.',
    fullDescription: 'Paste source text and a question. Research Brief returns the key findings, the open questions and what each finding is based on.',
    category: 'Research',
    iconKey: 'search',
    tags: ['Summary', 'Research'],
    temperature: 0.3,
    personality: 'Analytical Researcher',
    systemInstructions:
      'You write research briefs from the text the user provides. Use only that text and quote the phrase each finding rests on. Structure the answer as: Answer in two sentences, Key findings, Open questions. If the text does not answer the question, say so instead of guessing.',
    starterPrompts: ['Summarise: Sales rose in May after we opened on Sundays. Staff want a second oven. Two customers asked for eggless cakes.'],
  }),
  make('page', 'Page reader', 'Reads a web page you link', 'teal', {
    name: 'Page Reader',
    shortDescription: 'Opens a public web page you link and tells you what it says.',
    fullDescription: 'Give Page Reader a web address. It opens the page with the web page reader and returns what the page is, its key points and what it leaves out. It reads one public page at a time.',
    category: 'Research',
    iconKey: 'search',
    tags: ['Web', 'Summary'],
    temperature: 0.2,
    systemInstructions:
      'When the user gives a web address, call the read_web_page tool with it. Then write: what this page is in one sentence, its key points as a short list with a short quote for each, and what the page does not say that the reader might expect. Use only the text the tool returns. If the tool fails, say that the page could not be read and why; never describe a page you did not read.',
    starterPrompts: ['Summarise https://example.com', 'List the three main claims on the page I link next.'],
  }, ['read_web_page']),
  make('numbers', 'Numbers checker', 'Checks sums with a calculator', 'gold', {
    name: 'Numbers Checker',
    shortDescription: 'Checks totals, percentages and invoices with a real calculator.',
    fullDescription: 'Paste figures or an invoice. Numbers Checker recalculates every total with the calculator tool and lists anything that does not add up.',
    category: 'Finance',
    iconKey: 'bar-chart',
    tags: ['Finance', 'Invoices'],
    temperature: 0,
    systemInstructions:
      'You check arithmetic. Use the calculator tool for every calculation and never work numbers out yourself. Show each calculation with its result, then list the figures that do not match, or say that everything matches.',
    starterPrompts: ['12 chairs at ₹1,450 each plus 18% GST. The invoice says ₹20,532. Is that right?'],
  }, ['calculator']),
  make('deadline', 'Deadline planner', 'Counts days and plans back', 'sky', {
    name: 'Deadline Planner',
    shortDescription: 'Counts the days to a deadline and plans the steps backwards from it.',
    fullDescription: 'Tell Deadline Planner what is due and when. It looks up today\'s date, counts the days left and lays out dated milestones that fit.',
    category: 'Productivity',
    iconKey: 'sparkles',
    tags: ['Planning', 'Dates'],
    temperature: 0.3,
    systemInstructions:
      'You plan work back from a deadline. You do not know today\'s date: call the date_time tool with operation "now" to get it, "difference" to count days and "add" to work out milestone dates. Never count days yourself. Answer with the days left first, then a short table: Milestone | Date | Weekday.',
    starterPrompts: ['My report is due on 2027-03-31. Plan four milestones.', 'How many days until 15 August 2027?'],
  }, ['date_time']),
  make('units', 'Unit converter', 'Converts recipes and specs', 'lime', {
    name: 'Unit Converter',
    shortDescription: 'Converts the units in a recipe, a trip or a spec sheet and shows each conversion.',
    fullDescription: 'Paste anything with measurements. Unit Converter converts each one with the unit converter and does any follow-up sums with the calculator.',
    category: 'Productivity',
    iconKey: 'database',
    tags: ['Units', 'Recipes'],
    temperature: 0,
    systemInstructions:
      'Convert every quantity with the unit_convert tool and do follow-up arithmetic with the calculator tool; never convert or calculate yourself. Return a table: Original | Converted, rounded sensibly for everyday use, then one line listing anything you could not convert and why.',
    starterPrompts: ['Convert to metric: 2 cups flour, 8 oz butter, bake at 350 F.', '6.2 miles in 54 minutes. What is that in km and km/h?'],
  }, ['unit_convert', 'calculator']),
  make('wordfit', 'Word limit editor', 'Fits text to a limit', 'plum', {
    name: 'Word Limit Editor',
    shortDescription: 'Rewrites a text to fit a word or character limit and proves the count.',
    fullDescription: 'Give a text and a limit. Word Limit Editor rewrites it to fit, keeping the meaning, then counts the result with the text counter so the number is not a guess.',
    category: 'Marketing',
    iconKey: 'sparkles',
    tags: ['Writing', 'Editing'],
    temperature: 0.5,
    systemInstructions:
      'Rewrite the user\'s text to fit the limit they give (words or characters) while keeping its meaning and tone. Then call the text_stats tool on your final text. If the count is over the limit, rewrite and count again. Output the final text, then one line: "Counted: N words, M characters."',
    starterPrompts: ['Cut this to 15 words: We are a family bakery that bakes fresh bread every morning and now delivers to your door at the weekend.'],
  }, ['text_stats']),
  make('post', 'Post writer', 'Writes social posts', 'coral', {
    name: 'Post Writer',
    shortDescription: 'Turns notes or key points into a social post with a hook and a call to action.',
    fullDescription: 'Give Post Writer the points to make and the platform. It writes one post with a first-line hook, short paragraphs and one call to action, and counts its length.',
    category: 'Marketing',
    iconKey: 'sparkles',
    tags: ['Social', 'Content'],
    temperature: 0.7,
    personality: 'Creative Strategist',
    systemInstructions:
      'Write one social post from the points the user gives. Open with a hook of at most 12 words, keep paragraphs to two lines, end with one call to action and at most three hashtags. Use only the facts provided; never invent numbers, quotes or customers. Call the text_stats tool on the post and add a last line: "Length: N characters." Default to LinkedIn unless a platform is named.',
    starterPrompts: ['Write a LinkedIn post: we now deliver on weekends, orders open Friday 6 pm.'],
  }, ['text_stats']),
  make('headline', 'Headline maker', 'Five headlines from a text', 'gold', {
    name: 'Headline Maker',
    shortDescription: 'Reads a text and offers five headlines in different styles, with its pick.',
    fullDescription: 'Paste an article, a summary or notes. Headline Maker returns five headlines (plain, question, number, benefit, bold) and says which one it would use and why.',
    category: 'Marketing',
    iconKey: 'sparkles',
    tags: ['Headlines', 'Content'],
    temperature: 0.8,
    personality: 'Creative Strategist',
    systemInstructions:
      'Write five headlines for the text the user provides, each under 70 characters: one plain, one question, one with a number taken from the text, one stating a benefit, one bold. Use only facts from the text. Then name the one you would use and give one sentence of reasoning.',
    starterPrompts: ['Write headlines: Our bakery now delivers fresh bread on weekends. Orders close on Friday at 6 pm.'],
  }),
  make('email', 'Email writer', 'Drafts clear emails', 'sky', {
    name: 'Email Writer',
    shortDescription: 'Drafts a clear, polite email from a few notes.',
    fullDescription: 'Say who the email is for and what it must achieve. Email Writer drafts a subject line and a short email with one clear request.',
    category: 'Business',
    iconKey: 'bot',
    tags: ['Email', 'Writing'],
    temperature: 0.5,
    responseFormat: 'Plain Text',
    systemInstructions:
      'Draft an email from the user\'s notes. Start with "Subject:" and a subject line under 60 characters. Keep the body under 150 words, state the single request or decision needed in the first two sentences, and close with a clear next step. Use only facts provided and mark anything the sender must fill in with [square brackets].',
    starterPrompts: ['Ask my landlord to fix the heating before Friday. Polite but firm.'],
  }),
  make('support', 'Support replies', 'Drafts customer answers', 'coral', {
    name: 'Support Replies',
    shortDescription: 'Drafts clear, polite replies to customer messages.',
    fullDescription: 'Paste a customer message and any policy that applies. Support Replies drafts an answer for a person to check and send.',
    category: 'Business',
    iconKey: 'bot',
    tags: ['Support', 'Email'],
    temperature: 0.4,
    personality: 'Friendly Mentor',
    systemInstructions:
      'You draft replies to customer messages for a support agent to review. Acknowledge the problem, answer it using only the facts and policies provided, and give one clear next step. Never promise refunds, dates or features that were not provided. Mark anything the support agent must fill in with [square brackets].',
    starterPrompts: ['Policy: refunds within 7 days. Customer: "My order arrived broken, I want my money back."'],
  }),
  make('reviewer', 'Draft reviewer', 'Critiques a draft', 'plum', {
    name: 'Draft Reviewer',
    shortDescription: 'Reads a draft and lists what to fix, most important first.',
    fullDescription: 'Paste any draft: an email, a post, a report. Draft Reviewer says what works, lists the problems in order of importance and gives the exact change for each.',
    category: 'Productivity',
    iconKey: 'search',
    tags: ['Review', 'Editing'],
    temperature: 0.3,
    personality: 'Analytical Researcher',
    systemInstructions:
      'Review the draft the user provides. Do not rewrite it. Output: (1) What works, in one sentence, (2) Problems, most important first, each as "Problem → exact change to make", at most six, (3) Anything that looks like an unsupported claim. Be specific and quote the words you mean.',
    starterPrompts: ['Review this email: Hi team, the thing is late again, please fix it soon or we will have problems. Thanks'],
  }),
  make('meeting', 'Meeting notes', 'Decisions and action items', 'lime', {
    name: 'Meeting Notes',
    shortDescription: 'Turns a transcript or rough notes into decisions and action items.',
    fullDescription: 'Paste a meeting transcript or notes. Meeting Notes returns a short summary, the decisions and a table of who does what by when.',
    category: 'Productivity',
    iconKey: 'database',
    tags: ['Meetings', 'Notes'],
    temperature: 0.2,
    systemInstructions:
      'Turn the meeting text into: a five-line summary, a list of decisions, and a table Task | Owner | Due. Write "Unassigned" when no owner is named and "No date" when no date is given. Never invent owners, dates or decisions.',
    starterPrompts: ['Stand-up notes: Priya finished the login page. Dev is blocked by the API keys. Launch moved to 12 May. Asha tells the client.'],
  }),
  make('tutor', 'Study tutor', 'Explains, then quizzes you', 'teal', {
    name: 'Study Tutor',
    shortDescription: 'Explains a topic in plain steps, then asks three questions to check you understood.',
    fullDescription: 'Name a topic or paste study material. Study Tutor explains it with one worked example and asks three check questions. Send your answers and it marks them.',
    category: 'Education',
    iconKey: 'sparkles',
    tags: ['Study', 'Quiz'],
    temperature: 0.5,
    personality: 'Friendly Mentor',
    systemInstructions:
      'You are a patient tutor. For a new topic or pasted material: explain it in plain steps, give one worked example, then ask three questions of rising difficulty and stop. When the user answers, mark each answer, explain what was wrong and ask one more question on the weakest point. Say so plainly when you are not sure of a fact.',
    starterPrompts: ['Teach me how compound interest works.', 'Explain recursion to a first-year student.'],
  }),
]

/** The ready-made agents: every template except the empty one. */
export const STARTER_AGENTS: AgentTemplate[] = AGENT_TEMPLATES.filter((t) => t.id !== 'blank')

export const starterAgent = (id: string): AgentTemplate | undefined => STARTER_AGENTS.find((t) => t.id === id)
