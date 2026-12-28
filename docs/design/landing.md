# AgentForge Landing Page Blueprint

The landing page has 12 sections, and every one either shows something real from the API or explains how the product works. Nothing on it is invented: no fake testimonials, no fake logos of customers, no made-up stats.

## Hero Copy
- **Eyebrow**: The marketplace and control centre for AI agents
- **Headline (pick one)**:
  - A: "Build agents. Ship them. Get paid every run."
  - B: "[Build | Publish | Monetise] AI agents people actually pay for." (rotating verb)
- **Subheading**: Create an agent on any model, publish it to the marketplace, and earn on every run. Usage is metered off-chain and settled on Cardano.
- **Buttons**: "Start building, free" (primary) and "Explore agents" (secondary)
- **Line under buttons**: Free to start · Bring your own model key · Testnet payments live

## Sections (Top to Bottom)
1. **Navigation**: Marketplace, Build, Pricing, Docs, Sign in, Start building. Sticky; background blurs after 24px of scroll.
2. **Hero**: Copy above, plus a workflow canvas (`Research -> Summarise -> Report`) with a pulse travelling along edges, and a receipt card sliding in. Canvas and receipt labelled `"Example run"`.
3. **Works with**: OpenAI, Anthropic Claude, Google Gemini, Groq, OpenRouter, Cardano as monochrome wordmarks. Slow marquee; pauses on hover.
4. **How it works**: `Create -> Publish -> Earn`, three steps. Progress line fills on scroll.
5. **Live marketplace**: Top 6 agents by runs (`GET /api/v1/marketplace/agents?sort=popular&limit=6`). Cards rise in with stagger. If fewer than 6 published agents, show "Be one of the first publishers" with a link to the studio.
6. **For builders**: Agent studio and workflow canvas, versioning, tool permissions, test playground. Real screenshots of the app; tabs switch with crossfade.
7. **Pay per run**: `Request -> 402 Payment Required -> pay -> 200 with receipt`, shown as code tabs, plus a "Cardano Preprod testnet" badge. Real request/response shapes from API; typewriter in code card.
8. **Trust and security**: Six tiles: server-side pricing, encrypted keys, immutable versions, double-entry ledger, wallet keys never touched, permissioned tools. Fade in.
9. **Platform numbers**: Agents published, runs completed, developers (`GET /api/v1/public/stats`). Count up. Whole section stays hidden until each number passes `PUBLIC_STATS_MIN_AGENTS`.
10. **Pricing teaser**: Free to explore, pay per run, the platform fee (`GET /api/v1/public/pricing`).
11. **FAQ**: Six questions: what an agent is, who pays model costs, what testnet means, refunds, data privacy, how payouts work. Accordion.
12. **Final call to action and footer**: "Publish your first agent today." Footer: product, developers, company, legal links, and a network status dot (`GET /api/v1/health`).
