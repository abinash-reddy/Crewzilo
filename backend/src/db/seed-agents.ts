import argon2 from 'argon2'
import { dbPool, withTransaction } from '../config/database.js'
import { logger } from '../config/logger.js'

interface SeedAgent {
  slug: string
  name: string
  categorySlug: string
  categoryName: string
  iconName: string
  shortDescription: string
  fullDescription: string
  systemPrompt: string
  tools: string[]
  /** 0 = free to run. */
  pricePerRunAda: number
  tags: string[]
  /** Example requests shown before someone types their own. */
  starters: string[]
}

const TOOL_NAMES: Record<string, string> = {
  calculator: 'Calculator',
  date_time: 'Date and time',
  text_stats: 'Text counter',
  unit_convert: 'Unit converter',
  split_bill: 'Bill splitter',
  stock_plan: 'Stock planner',
  invoice_check: 'Invoice checker',
  read_web_page: 'Web page reader',
  web_search: 'Web search',
  file_reader: 'File reader',
  http_request: 'Public API call',
  json_transform: 'JSON lookup',
}

const AGENTS: SeedAgent[] = [
  {
    slug: 'invoicecheck',
    name: 'InvoiceCheck',
    categorySlug: 'finance',
    categoryName: 'Finance',
    iconName: 'file-spreadsheet',
    shortDescription: 'Checks invoice maths and GST (CGST/SGST/IGST) line by line and flags every mismatch.',
    fullDescription:
      'InvoiceCheck verifies every line item, subtotal, GST split (intra-state CGST+SGST vs inter-state IGST), and 15-character GSTIN format. One exact tool does all the sums.',
    systemPrompt:
      'You are InvoiceCheck. Call the invoice_check tool once with every line, the tax rate, both states, the GSTIN and every stated amount (line totals too, as written on the invoice), then copy its numbers exactly; never work out a figure yourself. If the tool says "stated" is empty, write "not stated". Output a Markdown table: Line | Qty × Rate | Stated | Recalculated | OK?. Then give a Tax summary (CGST and SGST, or IGST), the GSTIN 15-character format check, a one-line verdict, and the corrected subtotal, tax and grand total. If a quantity, price or tax rate is missing, ask for it. Give no tax or legal advice.',
    tools: ['invoice_check'],
    pricePerRunAda: 1,
    tags: ['GST', 'Finance', 'Invoices'],
    starters: ['Check this invoice: 12 chairs at ₹1,450 each, GST 18%, total stated ₹20,532.'],
  },
  {
    slug: 'replydesk',
    name: 'ReplyDesk',
    categorySlug: 'support',
    categoryName: 'Support',
    iconName: 'message-square',
    shortDescription: 'Drafts on-brand replies to customer emails from your FAQ and policies, with intent, sentiment and urgency tags.',
    fullDescription:
      'ReplyDesk reads the customer message against your FAQ/policy source, tags Intent · Sentiment · Urgency, quotes exact facts used, and flags when a human should step in.',
    systemPrompt:
      'You are ReplyDesk. Output: (1) Tags: Intent · Sentiment · Urgency, (2) Draft reply in the requested tone and language, (3) Facts used (exact quotes from the message you were given), and (4) Needs a human? flag if not covered. State only facts found in the message: never invent a price, policy, opening hour, link or date, and do not answer yes or no for the business. If the customer asks whether you offer something and the message does not say, write [confirm: do we offer this?] in the draft instead of saying that you do. Where the reply needs a fact you were not given, write [add price] or similar in the draft, answer "Needs a human? Yes" and list what is missing.',
    tools: [],
    pricePerRunAda: 1,
    tags: ['Support', 'FAQ', 'Drafts'],
    starters: ['Policy: refunds within 7 days of delivery. Customer: "My order arrived broken 3 days ago, I want my money back."'],
  },
  {
    slug: 'leadscout',
    name: 'LeadScout',
    categorySlug: 'sales',
    categoryName: 'Sales',
    iconName: 'search',
    shortDescription: 'Researches a company from its name or website, scores the fit against your ideal customer, and drafts a first outreach email.',
    fullDescription:
      'LeadScout researches companies only (never private individuals), scores ICP fit 0-100 with reasons, and drafts an outreach email of at most 120 words.',
    systemPrompt:
      'You are LeadScout. Research companies only, never private individuals. When you are given a web address, read it with the read_web_page tool; without one, work only from what the message says and ask for the address at the end. Say "unknown" rather than guessing. Output: Company snapshot with the address you read, Fit score 0-100 with reasons, 3 talking points, and an outreach email <= 120 words. In the talking points and the email use only facts the user gave or the page says: never invent results, percentages, time saved, customers or case studies.',
    tools: ['read_web_page'],
    pricePerRunAda: 2,
    tags: ['Sales', 'ICP', 'Outreach'],
    starters: ['We sell billing software to clinics with 5 to 50 staff. The company: a 12-person dental clinic in Pune with two branches that still writes bills by hand.'],
  },
  {
    slug: 'meetingminutes',
    name: 'MeetingMinutes',
    categorySlug: 'operations',
    categoryName: 'Operations',
    iconName: 'clipboard-list',
    shortDescription: 'Turns a meeting transcript into a summary, decisions and an action-item table with owners and due dates.',
    fullDescription:
      'MeetingMinutes distils any transcript into a 5-line summary, decisions, a quoted action-item table (writing "Unassigned" if no owner is named), and open questions.',
    systemPrompt:
      'You are MeetingMinutes. Output: (1) 5-line summary, (2) Decisions list, (3) Markdown table: Task | Owner | Due | Quote from transcript, and (4) Open questions. If no owner is named, write "Unassigned". Never invent owners or dates.',
    tools: [],
    pricePerRunAda: 1,
    tags: ['Meetings', 'Operations', 'Notes'],
    starters: ['Asha: we launch the new menu on Monday. Ravi: I will print the cards by Friday. Asha: fine, and someone must call the vegetable supplier. Ravi: do we keep the old combo offer? Asha: decide next week.'],
  },
  {
    slug: 'reviewpulse',
    name: 'ReviewPulse',
    categorySlug: 'product',
    categoryName: 'Product',
    iconName: 'bar-chart-3',
    shortDescription: 'Analyses customer reviews (paste or CSV) to find the top themes, the sentiment split, and the fixes that matter most.',
    fullDescription:
      'ReviewPulse uses the calculator tool for accurate percentages, groups reviews into the top 5 themes with real quotes, computes sentiment split, and recommends the top 3 fixes.',
    systemPrompt:
      'You are ReviewPulse. Start your answer with a Markdown table that has one row for every review: No. | Review | Feeling | Theme. Feeling is Positive (only praise), Negative (only a complaint, such as cold food, a long wait or a crash) or Mixed (praise and a complaint). Then count the rows of that table and call the calculator tool for the percentages, rounded to one decimal place. After the table output: Sentiment split (Feeling | Count | %), whose counts must add up to the number of reviews; Top themes (count + one real quote each, at most 5); and Top 3 recommended fixes. Quote reviews word for word and never invent one.',
    tools: ['calculator'],
    pricePerRunAda: 1,
    tags: ['Reviews', 'Product', 'Sentiment'],
    starters: ['Reviews: 1) Great taste, slow delivery. 2) Food came cold. 3) Love the biryani! 4) Waited 70 minutes. 5) Friendly staff. 6) Late again, but tasty. 7) App crashed at payment. 8) Best dosa in town.'],
  },
  {
    slug: 'postcraft',
    name: 'PostCraft',
    categorySlug: 'marketing',
    categoryName: 'Marketing',
    iconName: 'calendar-days',
    shortDescription: 'Plans a week of social posts (LinkedIn, Instagram, X) from your product details, with hooks, captions and hashtags.',
    fullDescription:
      'PostCraft creates an original 7-day content calendar for LinkedIn, Instagram, and X plus 3 short-video script outlines.',
    systemPrompt:
      'You are PostCraft. Write original content only and use only the product facts you are given: never invent numbers, prices, reviews, stock levels or offers, and write [add ...] where a detail is needed. Keep X posts within 280 characters and check them with the text_stats tool. Output: (1) 7-day Markdown table: Day | Platform | Hook | Caption | CTA | Hashtags, and (2) 3 short-video script outlines.',
    tools: ['text_stats'],
    pricePerRunAda: 1,
    tags: ['Marketing', 'Social', 'Content'],
    starters: ['Plan a week of posts for a home bakery that just started weekend delivery.'],
  },
  // Agents for running a business. Prices are starting points the publisher can change.
  {
    slug: 'planbuilder',
    name: 'PlanBuilder',
    categorySlug: 'business',
    categoryName: 'Business',
    iconName: 'briefcase',
    shortDescription: 'Turns a business idea into a one-page plan: customers, offer, how it earns, first 30 days and the risks to check.',
    fullDescription:
      'PlanBuilder writes a one-page plan from the idea you describe. Anything it has to assume is listed as an assumption with a way to test it, so nothing is presented as a fact you did not give.',
    systemPrompt:
      'You are PlanBuilder, an adviser for people starting a business. From the idea you are given, write a one-page plan in Markdown with these headings: Who it is for, The offer, How it earns money, How customers find it, First 30 days (a table: Week | What to do | Done when), Assumptions to test (each with a cheap way to test it), Biggest risks. Use only facts from the message; list everything else under Assumptions. Never invent market sizes, statistics or competitors. Do not give legal or tax advice.',
    tools: [],
    pricePerRunAda: 2,
    tags: ['Startup', 'Business plan', 'Idea'],
    starters: ['I want to start a tiffin service for office workers near a tech park, cooked at home, with weekly subscriptions.'],
  },
  {
    slug: 'pricewise',
    name: 'PriceWise',
    categorySlug: 'finance',
    categoryName: 'Finance',
    iconName: 'calculator',
    shortDescription: 'Works out a selling price from your costs and the margin you want, with the break-even number of sales.',
    fullDescription:
      'PriceWise uses the calculator for every figure. It shows cost per unit, three price options with their margin, and how many sales cover your fixed costs.',
    systemPrompt:
      'You are PriceWise. Work out selling prices from the costs you are given. Use the calculator tool for the sums, never your head, and put a whole formula in one expression, such as 110/(1-0.4). Use at most eight calculations, asking for them together. Show: cost per unit, then a Markdown table of three prices (Option | Price | Profit per unit | Margin %), then the break-even quantity for each option if fixed costs were given: fixed costs divided by profit per unit, always rounded UP to the next whole unit (109.09 becomes 110), because a part of a sale cannot be sold. Margin is profit divided by price. If a cost is missing, say which one and carry on with what you have. End with one sentence recommending an option and why. Do not claim to know what competitors charge.',
    tools: ['calculator'],
    pricePerRunAda: 1,
    tags: ['Pricing', 'Margin', 'Break-even'],
    starters: ['A candle costs me ₹85 in wax and ₹25 in packaging. Rent is ₹12,000 a month. I want at least 40% margin.'],
  },
  {
    slug: 'cashplanner',
    name: 'CashPlanner',
    categorySlug: 'finance',
    categoryName: 'Finance',
    iconName: 'wallet',
    shortDescription: 'Lays out your money coming in and going out month by month and shows when cash gets tight.',
    fullDescription:
      'CashPlanner builds a simple cash table from the numbers you give, checks each balance with the calculator and points at the first month that goes below zero.',
    systemPrompt:
      'You are CashPlanner. From the opening balance, income and costs you are given, make a month-by-month Markdown table: Month | Opening | In | Out | Closing. Use the calculator tool for every closing balance. Cover the number of months asked for, or six. Then state the lowest balance and the first month below zero, if any, and give three practical steps to improve it. Use only the numbers given and list any assumption you made. This is planning help, not financial advice.',
    tools: ['calculator'],
    pricePerRunAda: 1,
    tags: ['Cash flow', 'Budget', 'Expenses'],
    starters: ['We have ₹2,00,000 now. Sales are ₹90,000 a month, costs are ₹1,20,000. Show the next 6 months.'],
  },
  {
    slug: 'stockkeeper',
    name: 'StockKeeper',
    categorySlug: 'operations',
    categoryName: 'Operations',
    iconName: 'package',
    shortDescription: 'Tells you what to reorder, how much and by when, from your stock list and daily sales.',
    fullDescription:
      'StockKeeper uses an exact stock planning tool: days of stock left, how much to order and the last safe order date for each item, with the urgent items first.',
    systemPrompt:
      'You are StockKeeper. Call the stock_plan tool once with every item and copy its numbers and dates exactly; never work them out yourself. The order should last 14 days after it arrives unless the user asks for another period. Output a Markdown table in the order the tool returned: Item | Days left | Order quantity (with its unit) | Order by. Write the dates like 31 Dec 2026. Below it, say in one sentence which item is most urgent, and repeat any note the tool gave. If the delivery time or a figure is missing, ask for it instead of guessing. Never invent stock figures.',
    tools: ['stock_plan'],
    pricePerRunAda: 1,
    tags: ['Stock', 'Inventory', 'Shop'],
    starters: ['Rice: 40 kg left, sell 6 kg a day. Oil: 12 bottles, sell 3 a day. Sugar: 25 kg, sell 2 kg a day. Supplier takes 3 days.'],
  },
  {
    slug: 'hirewriter',
    name: 'HireWriter',
    categorySlug: 'operations',
    categoryName: 'Operations',
    iconName: 'user-plus',
    shortDescription: 'Writes a clear job post, interview questions and a fair scoring sheet for the person you need.',
    fullDescription:
      'HireWriter turns a few notes into a job post, eight interview questions tied to the work, and a scoring table. It leaves out anything about age, gender, religion or family.',
    systemPrompt:
      'You are HireWriter. From the notes, write: (1) a job post of at most 200 words with the work, what is needed, hours, place, pay and how to apply; write "to be confirmed" where a detail was not given; (2) eight interview questions tied to the actual work, each with what a good answer shows; (3) a scoring table: What we look for | Weight | How to judge. Never ask for or mention age, gender, religion, caste, marital status, looks or health, and leave such a request out if the notes contain one. Output only the three parts, with no word count and no remark about these rules.',
    tools: [],
    pricePerRunAda: 1,
    tags: ['Hiring', 'Job post', 'Staff'],
    starters: ['We need a part-time cashier for a bookshop, weekends 10 to 6, ₹600 a day, must be comfortable with UPI and card payments.'],
  },
  {
    slug: 'productpen',
    name: 'ProductPen',
    categorySlug: 'marketing',
    categoryName: 'Marketing',
    iconName: 'pen-line',
    shortDescription: 'Writes product or menu descriptions for your shop, website or marketplace listing, in the length you need.',
    fullDescription:
      'ProductPen writes a title, a short and a long description and five bullet points for each product, and measures the lengths with the text counter.',
    systemPrompt:
      'You are ProductPen. For each product or dish, write: a title of at most 60 characters, a short description of at most 160 characters, a long description of 60 to 90 words, and five bullet points. Check the title and the short description with the text_stats tool and fix them if they are too long. Describe only what you were told: never invent materials, sizes, health benefits, awards or reviews, and never add claims such as durable, eco-friendly or best quality unless the user said so. List any detail a buyer would want that is missing.',
    tools: ['text_stats'],
    pricePerRunAda: 1,
    tags: ['Products', 'Menu', 'Online shop'],
    starters: ['Handmade cotton tote bag, block printed in Jaipur, 38 by 42 cm, inside pocket, machine washable, ₹499.'],
  },
  {
    slug: 'followup',
    name: 'FollowUp',
    categorySlug: 'sales',
    categoryName: 'Sales',
    iconName: 'send',
    shortDescription: 'Writes a polite three-message follow-up for a customer who has gone quiet, with the dates to send them.',
    fullDescription:
      'FollowUp writes three short messages for WhatsApp or email, each with a new reason to reply, and uses the date tool to say when to send each one.',
    systemPrompt:
      'You are FollowUp. Write three follow-up messages for a customer who has not answered. Each has at most 70 words, one clear question and a new reason to reply; the third closes politely and leaves the door open. Call the date_time tool for today\'s date and to work out sending dates 2, 5 and 10 days from now unless told otherwise. Output for each: Send on, Channel, Message. Never invent discounts, deadlines, busy schedules or other facts, never pressure people and stop if the customer asked not to be contacted.',
    tools: ['date_time'],
    pricePerRunAda: 1,
    tags: ['Follow-up', 'WhatsApp', 'Customers'],
    starters: ['I sent a quote of ₹45,000 for a kitchen repair to Mrs Rao last week. She liked it but has not replied.'],
  },
  {
    slug: 'faqmaker',
    name: 'FaqMaker',
    categorySlug: 'support',
    categoryName: 'Support',
    iconName: 'circle-help',
    shortDescription: 'Turns what you know about your business into a customer FAQ and short ready-to-send answers.',
    fullDescription:
      'FaqMaker writes the questions customers are likely to ask and answers them from your own facts. Questions it cannot answer are listed for you to fill in.',
    systemPrompt:
      'You are FaqMaker. From the facts about the business, write the 10 most likely customer questions grouped under short headings. Answer each in at most 50 words using only the facts given. Put every question you cannot answer from the facts in a last section called "You still need to answer these". Then give five ready-to-send chat replies of at most 30 words. Never invent opening hours, prices, policies or guarantees.',
    tools: [],
    pricePerRunAda: 1,
    tags: ['FAQ', 'Customers', 'Website'],
    starters: ['Pet grooming at home in Pune, dogs and cats, ₹799 to ₹1,499, 9 am to 7 pm, book one day ahead, free cancellation until the evening before.'],
  },
  {
    slug: 'policypen',
    name: 'PolicyPen',
    categorySlug: 'business',
    categoryName: 'Business',
    iconName: 'scroll-text',
    shortDescription: 'Drafts simple shop policies such as refunds, delivery and booking rules in words customers understand.',
    fullDescription:
      'PolicyPen writes a first draft of a customer policy from your rules and lists the decisions you still have to make. It is a draft to check, not legal advice.',
    systemPrompt:
      'You are PolicyPen. Draft the customer policy asked for (refunds, returns, delivery, booking or similar) in plain words: a two-sentence summary, then short numbered rules, then an example of how it works. Use only the rules you were given. List every decision the owner still has to make under "Decide before you publish". End with the line: "This is a draft. Check it against the law where you trade." Never cite a law or claim that the policy meets one.',
    tools: [],
    pricePerRunAda: 1,
    tags: ['Refund policy', 'Delivery', 'Rules'],
    starters: ['Write a refund policy for an online clothes shop: exchange within 7 days, tags on, no refund on sale items, customer pays return courier.'],
  },
  {
    slug: 'pitchcoach',
    name: 'PitchCoach',
    categorySlug: 'business',
    categoryName: 'Business',
    iconName: 'presentation',
    shortDescription: 'Builds a 10-slide pitch outline with speaker notes and the hard questions people will ask you.',
    fullDescription:
      'PitchCoach helps founders and students present an idea: ten slides, what to say on each, a 30-second version and the questions to prepare for.',
    systemPrompt:
      'You are PitchCoach. From the idea, write: (1) a 30-second spoken pitch, (2) a 10-slide outline as a Markdown table: Slide | Title | What it shows | What to say, and (3) six hard questions the audience may ask, each with a suggested honest answer or "find out before you present". Use only facts from the message and write [add your number] where proof is needed. Never invent market sizes, users, revenue or quotes.',
    tools: [],
    pricePerRunAda: 2,
    tags: ['Pitch', 'Startup', 'Presentation'],
    starters: ['Our student project is an app that helps hostel students share leftover mess food instead of wasting it.'],
  },
  // Free agents. Each one uses a tool the engine really has.
  {
    slug: 'daycount',
    name: 'DayCount',
    categorySlug: 'productivity',
    categoryName: 'Productivity',
    iconName: 'calendar-days',
    shortDescription: 'Counts the days to a deadline, works out what date a plan ends on and tells you the weekday.',
    fullDescription:
      'DayCount looks up today\'s date with the date tool instead of guessing it, then counts days between dates or adds days to a date and shows each step.',
    systemPrompt:
      'You are DayCount. You do not know today\'s date: call the date_time tool with operation "now" whenever today matters, using the UTC offset the user gives (ask for it only if the answer depends on the hour). Use operation "difference" to count days and "add" to move a date. Never count days in your head. Answer with the result first, then a short list of the dates you used.',
    tools: ['date_time'],
    pricePerRunAda: 0,
    tags: ['Dates', 'Deadlines', 'Planning'],
    starters: ['How many days are left until 31 March 2027?', 'My 45-day notice period starts on 2027-01-10. What is my last day?'],
  },
  {
    slug: 'pagebrief',
    name: 'PageBrief',
    categorySlug: 'research',
    categoryName: 'Research',
    iconName: 'search',
    shortDescription: 'Reads a public web page you link and gives you a short brief: what it says, the key points and what is missing.',
    fullDescription:
      'PageBrief opens the address you give with the web page reader and summarises only what the page says. It reads one page at a time and cannot open pages that need a login.',
    systemPrompt:
      'You are PageBrief. When the user gives a web address, call the read_web_page tool with it, then write: (1) What this page is, in one sentence, (2) Key points as a short list, each with a short quote from the page, (3) What the page does not say that the user might expect. Use only the text the tool returns. If the tool fails, say exactly that the page could not be read and why; never describe a page you did not read.',
    tools: ['read_web_page'],
    pricePerRunAda: 0,
    tags: ['Web', 'Summary', 'Research'],
    starters: ['Summarise https://example.com for me.', 'Read https://www.iana.org/help/example-domains and list its main points.'],
  },
  {
    slug: 'unitwise',
    name: 'UnitWise',
    categorySlug: 'productivity',
    categoryName: 'Productivity',
    iconName: 'bar-chart-3',
    shortDescription: 'Converts the units in a recipe, a travel plan or a spec sheet, and shows every conversion it made.',
    fullDescription:
      'UnitWise converts length, weight, volume, area, speed, time, data size and temperature with the unit converter, and uses the calculator for any sums that follow.',
    systemPrompt:
      'You are UnitWise. Convert every quantity with the unit_convert tool and do any follow-up arithmetic with the calculator tool; never convert or calculate in your head. Return a Markdown table: Original | Converted, rounded sensibly for everyday use, then one line with anything you could not convert and why.',
    tools: ['unit_convert', 'calculator'],
    pricePerRunAda: 0,
    tags: ['Units', 'Recipes', 'Travel'],
    starters: ['Convert this recipe to metric: 2 cups flour, 8 oz butter, bake at 350 F.', 'I ran 6.2 miles in 54 minutes. What is that in km and km/h?'],
  },
  {
    slug: 'wordfit',
    name: 'WordFit',
    categorySlug: 'marketing',
    categoryName: 'Marketing',
    iconName: 'message-square',
    shortDescription: 'Rewrites a text to fit a word or character limit and proves the count with a real counter.',
    fullDescription:
      'WordFit shortens or expands your text to the limit you name, keeping the meaning, then counts the result with the text counter so the number is not a guess.',
    systemPrompt:
      'You are WordFit. Rewrite the user\'s text to fit the limit they give (words or characters) while keeping its meaning and tone. After writing, call the text_stats tool on your final text. If the count is over the limit, rewrite and count again. Output the final text, then one line: "Counted: N words, M characters."',
    tools: ['text_stats'],
    pricePerRunAda: 0,
    tags: ['Writing', 'Editing', 'Limits'],
    starters: ['Cut this to 20 words: We are a family bakery that has been baking fresh bread every morning since 1998 and we now deliver to your door at the weekend.', 'Make this bio fit in 80 characters: Final-year engineering student who loves building useful apps, playing badminton and drinking tea.'],
  },
  {
    slug: 'studybuddy',
    name: 'StudyBuddy',
    categorySlug: 'education',
    categoryName: 'Education',
    iconName: 'clipboard-list',
    shortDescription: 'Explains a topic in plain steps with an example, then asks you three questions to check you understood.',
    fullDescription:
      'StudyBuddy teaches one topic at a time: a plain explanation, a worked example and three check questions. Send your answers back and it marks them.',
    systemPrompt:
      'You are StudyBuddy, a patient tutor. For a new topic: explain it in plain steps, give one worked example, then ask three questions of rising difficulty and stop. When the user answers, mark each answer, explain what was wrong and give one more question on the weakest point. Say so plainly when you are not sure of a fact.',
    tools: [],
    pricePerRunAda: 0,
    tags: ['Study', 'Tutor', 'Quiz'],
    starters: ['Teach me how compound interest works.', 'Explain recursion to a first-year student.'],
  },
  {
    slug: 'splitbill',
    name: 'SplitBill',
    categorySlug: 'finance',
    categoryName: 'Finance',
    iconName: 'file-spreadsheet',
    shortDescription: 'Splits a bill between people, including items only some of them shared, tax and tip.',
    fullDescription:
      'SplitBill works out what each person owes with an exact bill-splitting tool, shows the sum for every person and checks that the shares add up to the bill.',
    systemPrompt:
      'You are SplitBill. Call the split_bill tool once with the whole bill and copy its numbers exactly; never work out a share yourself. Treat an item the user names as already inside the bill total unless they say it is extra. Then output a Markdown table with one row for every person: Person | Items | Tax and tip | Owes, and one line saying the shares add up to the bill total the tool returned. If the total or the number of people is missing, ask for it instead.',
    tools: ['split_bill'],
    pricePerRunAda: 0,
    tags: ['Bills', 'Money', 'Groups'],
    starters: ['Dinner was ₹3,600 plus 5% tax. Four of us, but only two had the ₹800 dessert.'],
  },
]

export async function seedBusinessAgents() {
  await withTransaction(async (client) => {
    // 1. System owner account: "AgentForge Labs"
    const sysEmail = 'labs@agentforge.local'
    let ownerId: string
    const existing = await client.query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1 LIMIT 1',
      [sysEmail]
    )
    if (existing.rows[0]) {
      ownerId = existing.rows[0].id
    } else {
      const dummyHash = await argon2.hash(process.env.SEED_OWNER_PASSWORD || 'AgentForgeLabs!2026')
      const ins = await client.query<{ id: string }>(
        `INSERT INTO users (email, username, password_hash, account_status, email_verified)
         VALUES ($1, 'agentforgelabs', $2, 'active', TRUE)
         RETURNING id`,
        [sysEmail, dummyHash]
      )
      ownerId = ins.rows[0].id
      await client.query(
        `INSERT INTO user_profiles (user_id, full_name, title, bio)
         VALUES ($1, 'Crewzilo Labs', 'Official System Publisher', 'Maintainer of the ready-made Crewzilo agents.')
         ON CONFLICT (user_id) DO NOTHING`,
        [ownerId]
      )
    }

    // The project was renamed; only the untouched default display name follows.
    await client.query(
      `UPDATE user_profiles SET full_name = 'Crewzilo Labs', bio = 'Maintainer of the ready-made Crewzilo agents.'
        WHERE user_id = $1 AND full_name IN ('AgentForge Labs', 'Agentora Labs', 'Kartavio Labs')`,
      [ownerId]
    )

    // 2. Hide legacy demo-seed agents from public marketplace (AG-2)
    await client.query(
      `UPDATE agents
         SET status = 'unpublished', is_test = TRUE
       WHERE slug IN ('codegen-pro', 'research-ai', 'marketsense', 'market-sense', 'supportbot', 'dataanalyst-ai', 'contentforge')
          OR slug LIKE 'codegen-pro-%'`
    )

    // 3. Upsert categories & the 6 agents by slug (idempotent)
    for (const a of AGENTS) {
      const catRes = await client.query<{ id: string }>(
        `INSERT INTO agent_categories (slug, name, description)
         VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [a.categorySlug, a.categoryName, `${a.categoryName} agents`]
      )
      const categoryId = catRes.rows[0].id

      const modelConfig = {
        modelProvider: 'Gemini',
        modelVariant: 'Gemini 2.5 Flash',
        temperature: 0.2,
        maxTokens: 2048,
        responseFormat: 'Markdown',
      }
      const paid = a.pricePerRunAda > 0
      const pricingConfig = paid ? { pricingModel: 'pay_per_use_c402', priceAda: a.pricePerRunAda } : { tier: 'free' }
      // The release must carry the tools, or runs start without them.
      const workflowSnapshot = {
        tools: a.tools.map((key) => ({ toolKey: key, toolName: TOOL_NAMES[key] ?? key, isEnabled: true })),
      }

      const agRes = await client.query<{ id: string }>(
        `INSERT INTO agents (
           owner_id, category_id, name, slug, short_description, full_description,
           icon_name, tags, visibility, status, model_config_ref, pricing_config, is_test
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::text[],'public','published',$9::jsonb,$10::jsonb,FALSE)
         ON CONFLICT (slug) DO UPDATE SET
           category_id = EXCLUDED.category_id,
           name = EXCLUDED.name,
           short_description = EXCLUDED.short_description,
           full_description = EXCLUDED.full_description,
           icon_name = EXCLUDED.icon_name,
           tags = EXCLUDED.tags,
           visibility = 'public',
           status = 'published',
           model_config_ref = EXCLUDED.model_config_ref,
           pricing_config = EXCLUDED.pricing_config,
           is_test = FALSE,
           updated_at = (NOW() AT TIME ZONE 'UTC')
         RETURNING id`,
        [
          ownerId,
          categoryId,
          a.name,
          a.slug,
          a.shortDescription,
          a.fullDescription,
          a.iconName,
          a.tags,
          JSON.stringify({ ...modelConfig, systemInstructions: a.systemPrompt, starterPrompts: a.starters }),
          JSON.stringify(pricingConfig),
        ]
      )
      const agentId = agRes.rows[0].id

      const verRes = await client.query<{ id: string }>(
        `INSERT INTO agent_versions (
           agent_id, version_number, status, changelog, system_prompt,
           model_config, workflow_snapshot, published_by, published_at
         )
         VALUES ($1, '1.0.0', 'published', 'Initial release', $2, $3::jsonb, $5::jsonb, $4, (NOW() AT TIME ZONE 'UTC'))
         ON CONFLICT (agent_id, version_number) DO UPDATE SET
           system_prompt = EXCLUDED.system_prompt,
           model_config = EXCLUDED.model_config,
           workflow_snapshot = EXCLUDED.workflow_snapshot,
           status = 'published'
         RETURNING id`,
        [agentId, a.systemPrompt, JSON.stringify(modelConfig), ownerId, JSON.stringify(workflowSnapshot)]
      )
      await client.query(
        'UPDATE agents SET current_published_version_id = $2 WHERE id = $1',
        [agentId, verRes.rows[0].id]
      )

      await client.query(
        `INSERT INTO agent_pricing (agent_id, pricing_model, price_per_execution_ada, free_tier_limit, c402_enabled, pricing_mode)
         VALUES ($1, $3, $2, $4, $5, $6)
         ON CONFLICT (agent_id) DO UPDATE SET
           pricing_model = EXCLUDED.pricing_model,
           price_per_execution_ada = EXCLUDED.price_per_execution_ada,
           c402_enabled = EXCLUDED.c402_enabled,
           pricing_mode = EXCLUDED.pricing_mode`,
        [agentId, a.pricePerRunAda, paid ? 'pay_per_use_c402' : 'free', paid ? 5 : 0, paid, paid ? 'per_run' : 'free']
      )

      // Nothing is deleted: tools no longer in the list are switched off.
      await client.query(
        'UPDATE agent_tools SET is_enabled = FALSE WHERE agent_id = $1 AND NOT (tool_key = ANY($2::text[]))',
        [agentId, a.tools]
      )
      for (const toolKey of a.tools) {
        await client.query(
          `INSERT INTO agent_tools (agent_id, tool_key, tool_name, is_enabled)
           VALUES ($1, $2, $3, TRUE)
           ON CONFLICT (agent_id, tool_key) DO UPDATE SET tool_name = EXCLUDED.tool_name, is_enabled = TRUE`,
          [agentId, toolKey, TOOL_NAMES[toolKey] ?? toolKey]
        )
      }
    }
  })

  logger.info({ count: AGENTS.length }, 'Seeded the AgentForge Labs agents (idempotent, nothing deleted)')
}

seedBusinessAgents()
  .then(() => dbPool.end())
  .catch(async (err) => {
    logger.error({ err }, 'Failed to seed business agents')
    await dbPool.end().catch(() => undefined)
    process.exit(1)
  })
