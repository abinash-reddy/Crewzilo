# Agent tools, agent settings and the ready-made library

What an agent can be given, how each setting reaches the model, and how the
ready-made agents and teams work. Added 2026-12-28.

## Tools

A tool is granted to a run only when it is switched on in the agent's released
version **and** registered in the engine (`ai-engine/app/tools/registry.py`).
The studio's list (`src/features/agent-builder/data/builderMockData.ts`,
`DEFAULT_TOOLS`) uses the engine's keys, and a unit test fails if it ever names
a tool the engine does not have.

| Key | Name | What it does | Needs a key |
|---|---|---|---|
| `calculator` | Calculator | Exact arithmetic, parsed with `ast`, never `eval` | no |
| `date_time` | Date and time | Today's date and time at a UTC offset, days between two dates, a date plus N days | no |
| `text_stats` | Text counter | Characters, words, sentences, paragraphs, reading time at 200 words a minute | no |
| `unit_convert` | Unit converter | Length, mass, volume, area, time, speed, data size, temperature | no |
| `split_bill` | Bill splitter | Each person's share of a bill, with items only some had, tax and tip; the shares always add up to the total | no |
| `stock_plan` | Stock planner | Days of stock left, order quantity and last safe order date per item, most urgent first | no |
| `invoice_check` | Invoice checker | Every line, the subtotal, CGST and SGST or IGST and the grand total, compared with the stated amounts; GSTIN format | no |
| `read_web_page` | Web page reader | GET one public page, return its title and readable text (max 20,000 characters) | no |
| `web_search` | Web search | Tavily or Serper search | `TAVILY_API_KEY` or `SERPER_API_KEY` in `ai-engine/.env` |
| `http_request` | Public API call | GET or POST to a public address | no |
| `json_transform`, `file_reader` | | Registered, not offered in the studio | no |

`date_time`, `text_stats`, `unit_convert`, `split_bill`, `stock_plan` and `invoice_check` are pure functions in
`ai-engine/app/tools/builtin.py`. `date_time` takes a UTC offset such as
`+05:30` instead of a time-zone name, because the engine does not ship a
time-zone database.

`read_web_page` and `http_request` refuse private, loopback, link-local and
`.local`/`.internal` addresses. `read_web_page` follows at most three
redirects and checks every hop again, reads at most 1 MB, and accepts only
HTML, plain text, JSON, Markdown and XML. Known limit, shared with
`http_request`: the address is resolved once to check it and again to connect,
so a DNS answer that changes between the two is not caught.

`GET /executions/capabilities` returns `supportedTools` and
`toolsNeedingSetup` (registered, but waiting for a server key). The studio
shows each tool as Ready, Needs a key on the server, or Not available in runs
yet, and says so when the engine cannot be reached.

Guest demo runs (`modules/public`) may use `calculator`, `json_transform`,
`file_reader`, `date_time`, `text_stats` and `unit_convert`. Tools that make
network requests are never given to guests.

## Settings that reach the model

| Setting | Stored in | Sent as | Effect |
|---|---|---|---|
| Instructions | `config.systemInstructions` → version `system_prompt` | `version.systemPrompt`, unchanged | The system prompt |
| Voice | `config.personality` | `modelConfig.personality` | One fixed sentence per voice, added after the instructions |
| Answer format | `config.responseFormat` | `modelConfig.responseFormat` | One fixed sentence per format; also names the result file |
| Things it should know | `config.knowledge` (max 8,000 characters) | `modelConfig.knowledge` | Added last, marked as facts to use, not instructions |
| Conversation starters | `config.starterPrompts` (max 4, 160 characters each) | not sent to the model | Shown as buttons on the run screen |

The engine builds the final system prompt in
`ai-engine/app/execution/prompting.py`. An unknown voice or format adds
nothing. Before this change the voice was saved but never used.

Reference notes are part of the private configuration: only editors see them,
they are checked for credential-like values like every other config field, and
they never appear in marketplace responses. Conversation starters are public
(`starterPrompts` on agent and marketplace responses).

No migration was needed: both fields live in the existing `model_config_ref`
JSON column and in the version's `model_config`.

## Ready-made agents and teams (`/app/library`)

- `src/features/agent-builder/data/agentTemplates.ts`: 14 ready-made agents.
  Each is a complete studio draft (instructions, voice, tools, starters). None
  uses a tool that needs a key.
- `src/features/library/teamTemplates.ts`: 6 ready-made teams. Each is a chain
  of ready-made agents with the hand-over text written, using the placeholders
  the workflow executor fills in (`{{input.message}}`, `{{previous.text}}`,
  `{{step_N.text}}`).
- `src/features/library/addStarter.ts`: "Use this agent" creates a private,
  free agent in the caller's own account with its tools and a first version,
  then opens the run screen. "Use this team" adds whichever of its agents the
  account lacks, saves the team and opens the team builder with an example
  task. An agent the account already has (same name, editable, not archived)
  is reused, never created twice.

Nothing here is seeded server-side or shared between accounts: a ready-made
agent is an ordinary agent that belongs to whoever added it.

## Seeded marketplace agents (`npm run seed:agents`, in `backend/`)

The seeder holds 22 agents owned by the system publisher: 16 priced business
agents (the first six plus PlanBuilder, PriceWise, CashPlanner, StockKeeper,
HireWriter, ProductPen, FollowUp, FaqMaker, PolicyPen and PitchCoach) and six
free ones (DayCount, PageBrief, UnitWise, WordFit, StudyBuddy, SplitBill).
Prices are defaults set in the seeder. Notes:

- The released version now carries the agent's tools. Before, the snapshot was
  empty, so every seeded agent ran with no tools at all.
- Free agents are stored as `{ "tier": "free" }` and never answer 402.
- The seeder deletes nothing: a tool that leaves an agent's list is switched
  off instead of removed.

No seeded agent needs a search key: LeadScout reads the address it is given
with `read_web_page`, and PostCraft uses `text_stats`.

SplitBill uses `split_bill` because chained calculator calls gave wrong shares
in repeated real runs. StockKeeper uses `stock_plan` for the same
reason: order dates came out later than was safe. InvoiceCheck uses `invoice_check`: with the calculator it once
stated a wrong tax split and once a wrong grand total. Prefer one exact tool over a
long chain of sums.

## Tests

- `ai-engine/tests/test_builtin_tools.py`: every new tool, blocked addresses,
  redirects, the composed system prompt.
- `backend/tests/agent-settings.test.ts`: validation, privacy of notes, what a
  run sends to the engine, capabilities.
- `tests/frontend/ready-made.test.mjs`: the studio's tools, the ready-made
  agents and teams, the seeder's tool lists.
- `tests/e2e/ready-made.spec.ts`: using an agent, using a team, saving tools,
  notes and starters from the studio.
