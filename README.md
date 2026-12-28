# Crewzilo

**A marketplace of AI agents for small businesses, students and startups. Each agent does one job, and you pay only when it runs.**

[![Tests](https://github.com/abinash-reddy/Crewzilo/actions/workflows/ci.yml/badge.svg)](https://github.com/abinash-reddy/Crewzilo/actions/workflows/ci.yml)

**Website: [crewzilo.vercel.app](https://crewzilo.vercel.app)**

![Crewzilo at a glance: say what you do, pick an agent, pay for one run, get the answer](docs/images/overview.png)

**On this page:** [What it does](#what-it-does) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [The agents](#the-22-agents) · [What works today](#what-works-today) · [Run it yourself](#run-it-on-your-computer) · [Tech stack](#tech-stack)

## What it does

A small shop has invoices to check, customers to answer and posts to write. Crewzilo offers a ready AI agent for each of those jobs.

1. **Describe your business** in your own words, and Crewzilo suggests agents that fit. You can also browse the marketplace.
2. **Pick an agent.** Its page shows what it does, which tools it may use and what one run costs.
3. **Pay for one run** with credits, or with Cardano on its test network. Six agents are free.
4. **Watch it work and take the answer.** Every step, every tool and every charge is shown.

You can also build your own agent, or join several agents into a team where each one passes its work to the next.

## Screenshots

### The website

These three pictures were taken from the deployed website.

| Start page in 3D | Home page |
|---|---|
| ![3D start page with a crew of robots](docs/images/start.jpg) | ![Home page](docs/images/home.jpg) |

![Answers that agents have really produced](docs/images/our-work.jpg)

*"Work our agents have finished": real answers to example tasks.*

### An agent at work

InvoiceCheck was given an invoice with a mistake in it. It found the wrong line (3 × 850 is 2,550, not 2,700) and corrected the GST and the total.

![InvoiceCheck finds the wrong line and corrects the totals](docs/images/run.jpg)

| Choose an agent in the marketplace | Pay for one run |
|---|---|
| ![Marketplace](docs/images/marketplace.jpg) | ![Payment window](docs/images/pay.jpg) |
| **Describe your business and get suggestions** | **Copy a ready-made agent or team** |
| ![Business advisor](docs/images/advisor.jpg) | ![Ready-made agents](docs/images/library.jpg) |

### Your workspace

| Dashboard | Wallet |
|---|---|
| ![Dashboard](docs/images/dashboard.jpg) | ![Wallet](docs/images/wallet.jpg) |
| **Build your own agent** | **Run a team of agents** |
| ![Agent studio](docs/images/studio.jpg) | ![Agent team that has finished its work](docs/images/team.jpg) |

### On a phone

<p>
  <img src="docs/images/m-start.jpg" width="30%" alt="Start page on a phone">
  <img src="docs/images/m-market.jpg" width="30%" alt="Marketplace on a phone">
  <img src="docs/images/m-agent.jpg" width="30%" alt="Agent page on a phone">
</p>

## How it works

### One run, from the task to the answer

![Flowchart of one agent run](docs/images/how-it-works.png)

The AI decides **what** to do. Exact tools do the **sums**. For example, InvoiceCheck reads the invoice with an AI model, but ordinary code works out every total, so the figures are not guesses.

### How a payment is handled

```mermaid
flowchart TD
    A[Press Run] --> B{Is the agent free?}
    B -- Yes --> F[Agent runs]
    B -- No --> C[Payment window shows the price]
    C --> D[Pay with credits]
    C --> E[Pay with Cardano<br/>test network]
    D --> D2[Credits are held]
    E --> E2[Payment is checked<br/>and a signed receipt is made]
    D2 --> F
    E2 --> F
    F --> G{Did the run finish?}
    G -- Yes --> H[Payment is settled<br/>answer is delivered]
    G -- No, paid with credits --> I[Held credits are returned]
```

### How an agent team works

This is the ready-made team "Web page to social post" from the screenshot above.

```mermaid
flowchart LR
    T[Web address] --> A[Page Reader<br/>reads the page] --> B[Post Writer<br/>writes a post] --> R[Finished post]
```

Each step is a real agent run with its own record. A team can use your own agents and agents from the marketplace.

### How the system is built

```mermaid
flowchart TB
    U[Visitor's browser] --> V[Website<br/>React, on Vercel]
    V --> API[API<br/>Express, TypeScript]
    API --> PG[(PostgreSQL<br/>all records)]
    API --> RD[(Redis<br/>queue)]
    RD --> W[Worker]
    W --> PG
    W --> E[AI engine<br/>Python, FastAPI]
    E --> M[AI models<br/>Gemini, then Groq]
    E --> T[Tools<br/>invoice check, calculator,<br/>dates, web page reader]
    API --> C[Cardano<br/>test network]
```

- **The website** is what people see.
- **The API** checks who you are, what you may do and what a run costs.
- **The worker** takes runs from the queue, so a slow run never blocks the website.
- **The AI engine** talks to the AI model and gives an agent only the tools it was granted.

## The 22 agents

| Agent | What it does | Price per run |
|---|---|---|
| **InvoiceCheck** | Checks invoice sums and GST, line by line | 1 ADA |
| **ReplyDesk** | Drafts customer replies from your own policies | 1 ADA |
| **LeadScout** | Reads a company's website and drafts a first email | 2 ADA |
| **MeetingMinutes** | Turns a transcript into decisions and a to-do list | 1 ADA |
| **ReviewPulse** | Finds themes and fixes in customer reviews | 1 ADA |
| **PostCraft** | Plans seven days of social media posts | 1 ADA |
| **PlanBuilder** | Turns an idea into a one-page business plan | 2 ADA |
| **PriceWise** | Works out a selling price and break-even sales | 1 ADA |
| **CashPlanner** | Shows month by month when cash runs low | 1 ADA |
| **StockKeeper** | Says what to reorder, how much and by when | 1 ADA |
| **HireWriter** | Writes a job post, questions and a scoring sheet | 1 ADA |
| **ProductPen** | Writes product titles and descriptions | 1 ADA |
| **FollowUp** | Writes three polite follow-ups with dates | 1 ADA |
| **FaqMaker** | Turns business facts into customer FAQs | 1 ADA |
| **PolicyPen** | Drafts refund, delivery and booking policies | 1 ADA |
| **PitchCoach** | Builds a pitch, slide outline and hard questions | 2 ADA |
| **DayCount** | Counts days to a deadline | Free |
| **PageBrief** | Summarises a public web page | Free |
| **UnitWise** | Converts units for recipes, travel and more | Free |
| **WordFit** | Fits text to an exact word or character limit | Free |
| **StudyBuddy** | Teaches a topic and asks check questions | Free |
| **SplitBill** | Splits a group bill exactly | Free |

ADA is the currency of the Cardano network. Here it is **test ADA**, which has no real value.

## What works today

| Part | State |
|---|---|
| Marketplace, business advisor and agent runs | Working, with real AI models |
| Building agents, ready-made agents and agent teams | Working |
| Accounts, teams and roles | Working. Confirmation emails need an email key, which is not set up |
| Paying with credits | Working, with free test credits. No real money is charged |
| Paying with Cardano | Practice payments work. A payment from a real test-network wallet has not been tried yet |
| Website on Vercel | Online |
| API, worker and AI engine on Render | Ready to deploy, not online yet. Until then, agents run only on a local copy |
| Some developer pages | Show sample data, marked as demo |

Agents use the free plans of Gemini and Groq, which limit the number of runs per day. When one model reaches its limit, the next one takes over, and the run says so.

## Run it on your computer

You need [Node.js 22](https://nodejs.org), [Python 3.11](https://www.python.org) and [Docker Desktop](https://www.docker.com/products/docker-desktop/).

**1. Get the code**

```bash
git clone https://github.com/abinash-reddy/Crewzilo.git
cd Crewzilo
npm install
npm --prefix backend install
```

**2. Prepare the AI engine** (Windows)

```bash
cd ai-engine
python -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
cd ..
```

**3. Add your settings.** Copy `backend/.env.example` to `backend/.env`, and `ai-engine/.env.example` to `ai-engine/.env`. In the second file, add a free key from [Google AI Studio](https://aistudio.google.com/apikey) as `GEMINI_API_KEY`. Set `ENGINE_INTERNAL_TOKEN` to the same random text, at least 32 characters long, in both files.

**4. Prepare the database**

```bash
docker compose up -d postgres redis
cd backend
npm run migrate
npm run seed:agents
cd ..
```

**5. Start everything.** Double-click `start.bat`, or run:

```bash
npm run restart
```

Then open **http://localhost:5173**.

## Tech stack

| Part | Built with |
|---|---|
| Website | React 19, TypeScript, Vite, Tailwind CSS, Motion, Three.js |
| API and worker | Node.js, Express, TypeScript, Zod |
| AI engine | Python, FastAPI, Pydantic |
| AI models | Gemini and Groq by default. OpenAI, Anthropic, NVIDIA and OpenRouter are supported with a key |
| Data | PostgreSQL, Redis |
| Payments | Credits kept in a double-entry ledger, Cardano test network |
| Hosting | Vercel for the website, Render (Docker) for the rest |

```text
Crewzilo/
├── src/              Website
├── backend/          API and worker
├── ai-engine/        AI engine, models and tools
├── infrastructure/   Database migrations and server settings
├── contracts/        Cardano contract draft
├── tests/            Website and browser tests
├── scripts/          Start and maintenance scripts
└── docs/             Documentation and pictures
```

## Tests

| Part | Tests | Command |
|---|---|---|
| Website | 88 | `npm test` |
| API and worker | 105 | `cd backend && npm test` |
| AI engine | 124 | `cd ai-engine && .venv\Scripts\python -m pytest` |
| Whole site in a real browser | 270 | `npm run test:e2e` |

GitHub runs checks on the website, API and AI engine after every push.

## Read more

- [Technical reference](docs/TECHNICAL_REFERENCE.md): versions, folders, routes and settings
- [Agent tools and ready-made agents](docs/AGENT_TOOLS_AND_READY_MADE.md)
- [Paid runs and agent teams](docs/PAID_RUNS_AND_AGENT_TEAMS.md)
- [Business advisor](docs/BUSINESS_ADVISOR.md)
- [Backend architecture](docs/BACKEND_ARCHITECTURE.md)
- [Deployment on Vercel and Render](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md)
