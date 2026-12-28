import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Developers } from '@/components/landing/Developers'
import { Pricing } from '@/components/landing/Pricing'
import { FinalCta, SiteFooter } from '@/components/landing/SiteFooter'
import { SiteHeader } from '@/components/landing/SiteHeader'
import { PrimaryLink, SecondaryLink } from '@/components/landing/primitives'
import { brand, pageTitle } from '@/config/brand'

/* ------------------------------------------------------------------------- */
/* Shared shell                                                              */
/* ------------------------------------------------------------------------- */

export function PublicPage({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    document.title = pageTitle(title)
  }, [title])

  return (
    <div className="brand-surface min-h-screen bg-white font-body text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-forge focus:shadow-soft"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="animate-page-in">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}

export function PageIntro({ title, intro, children }: { title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-white">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,rgba(14,19,48,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(14,19,48,0.045)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
      />
      <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
        <h1
          className="max-w-3xl font-brand text-[2.6rem] font-semibold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[3.6rem]"
        >
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-[1.1rem] leading-relaxed text-ink-soft">{intro}</p>
        {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  )
}

function Code({ children }: { children: string }) {
  return (
    <pre className="mt-4 overflow-x-auto rounded-xl bg-ink p-4 font-mono text-[12.5px] leading-relaxed text-[#c9d3ff]">
      {children}
    </pre>
  )
}

function InlineCode({ children }: { children: ReactNode }) {
  return <code className="rounded bg-mist px-1.5 py-0.5 font-mono text-[0.85em] text-forge-deep">{children}</code>
}

/* ------------------------------------------------------------------------- */
/* Developers (public)                                                       */
/* ------------------------------------------------------------------------- */

const BUILD_STEPS = [
  {
    title: 'Create the agent',
    body: 'Give it a name, a description, a category and the tools it may use. New agents start as private drafts.',
  },
  {
    title: 'Write a version',
    body: 'A version holds the system prompt and model settings. Each published version is fixed, so runs are repeatable.',
  },
  {
    title: 'Test it in the playground',
    body: 'Start runs against the draft, follow each step and log line, and cancel when needed.',
  },
  {
    title: 'Publish to the marketplace',
    body: 'Publishing lists the agent for other signed-in users. You can roll back to an earlier version at any time.',
  },
]

export function DevelopersPage() {
  return (
    <PublicPage title="Developers">
      <PageIntro
        title="Build agents people can rely on"
        intro={`${brand.name} gives you versioned agents, a run history with every step logged, and a REST API to start and follow runs from your own systems.`}
      >
        <PrimaryLink to="/auth/signup">Create an account</PrimaryLink>
        <SecondaryLink to="/docs">Read the docs</SecondaryLink>
      </PageIntro>

      <section aria-labelledby="build-steps" className="bg-white">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
          <h2 id="build-steps" className="font-brand text-[2rem] font-semibold tracking-[-0.025em] text-ink sm:text-[2.5rem]">
            From draft to published
          </h2>
          <ol className="mt-10 grid gap-px overflow-hidden rounded-[20px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
            {BUILD_STEPS.map((step, i) => (
              <li key={step.title} className="bg-white p-6 sm:p-7">
                <span className="font-brand text-[2rem] font-semibold leading-none text-forge/30">{i + 1}</span>
                <h3 className="mt-5 text-[1.05rem] font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Developers />
      <FinalCta />
    </PublicPage>
  )
}

/* ------------------------------------------------------------------------- */
/* Documentation                                                             */
/* ------------------------------------------------------------------------- */

const DOC_SECTIONS = [
  { id: 'getting-started', label: 'Getting started' },
  { id: 'authentication', label: 'Authentication' },
  { id: 'responses', label: 'Responses and errors' },
  { id: 'agents', label: 'Agents and publishing' },
  { id: 'runs', label: 'Running agents' },
  { id: 'tools', label: 'Tools and limits' },
]

function DocSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-line py-10 first:border-t-0 first:pt-0">
      <h2 id={`${id}-title`} className="text-[1.5rem] font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[1rem] leading-relaxed text-ink-soft">{children}</div>
    </section>
  )
}

export function DocumentationPage() {
  return (
    <PublicPage title="Documentation">
      <PageIntro
        title="Documentation"
        intro="How to build, publish and run agents, and how to call the API. Everything here describes what the platform does today."
      />

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:py-20">
        <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-sm font-semibold text-ink">On this page</p>
          <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:gap-0.5">
            {DOC_SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="block rounded-lg px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-mist hover:text-ink max-lg:border max-lg:border-line"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <article className="max-w-3xl">
          <DocSection id="getting-started" title="Getting started">
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <Link to="/auth/signup" className="font-medium text-forge hover:text-forge-deep">Create an account</Link> and sign in.
              </li>
              <li>Open <strong className="text-ink">Create agent</strong>, describe what it does and pick the tools it may use.</li>
              <li>Save a version with a system prompt, then try it in the <strong className="text-ink">Playground</strong>.</li>
              <li>When it behaves as you expect, publish it so it appears in the marketplace.</li>
            </ol>
          </DocSection>

          <DocSection id="authentication" title="Authentication">
            <p>
              Sign in with <InlineCode>POST /api/v1/auth/login</InlineCode>. The response contains a short-lived access token
              (15 minutes) and sets an HttpOnly refresh cookie. Send the access token on every request:
            </p>
            <Code>{`Authorization: Bearer $ACCESS_TOKEN`}</Code>
            <p>
              Refresh it with <InlineCode>POST /api/v1/auth/refresh</InlineCode>. Refresh tokens rotate on every use, and reusing
              an old one ends the session.
            </p>
          </DocSection>

          <DocSection id="responses" title="Responses and errors">
            <p>Every response uses the same envelope. Lists put the array in <InlineCode>data</InlineCode> and add <InlineCode>meta</InlineCode>.</p>
            <Code>{`{ "success": true, "data": { ... }, "timestamp": "..." }
{ "success": true, "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { } } }`}</Code>
            <p>
              List endpoints accept <InlineCode>page</InlineCode>, <InlineCode>limit</InlineCode> (1–100),{' '}
              <InlineCode>sortOrder</InlineCode> and <InlineCode>search</InlineCode>. Resources you are not allowed to see return
              404, so private records cannot be probed.
            </p>
          </DocSection>

          <DocSection id="agents" title="Agents and publishing">
            <p>
              <InlineCode>GET /agents</InlineCode> lists the agents you can see; <InlineCode>POST /agents</InlineCode> creates a
              private draft. Versions live under <InlineCode>/agents/:agentId/versions</InlineCode>.
            </p>
            <p>To publish with <InlineCode>POST /agents/:agentId/publish</InlineCode>, an agent needs:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>a name of at least 2 characters, a short description of at least 10 and a full description of at least 15;</li>
              <li>a category and at least one tag;</li>
              <li>visibility other than private;</li>
              <li>a version whose system prompt is at least 15 characters.</li>
            </ul>
            <p>Publishing lists the agent in the marketplace. It does not deploy or run it.</p>
          </DocSection>

          <DocSection id="runs" title="Running agents">
            <p>
              Start a run with <InlineCode>POST /executions</InlineCode>. It is queued and returns <InlineCode>202</InlineCode>.
              Send an <InlineCode>Idempotency-Key</InlineCode> header so a retried request returns the original run instead of
              starting a second one.
            </p>
            <Code>{`curl -X POST https://<your-host>/api/v1/executions \\
  -H "Authorization: Bearer $ACCESS_TOKEN" \\
  -H "Idempotency-Key: run-0193" \\
  -H "Content-Type: application/json" \\
  -d '{ "agentId": "<agent-id>", "input": { "message": "Summarise this week" } }'`}</Code>
            <p>
              A run moves through <InlineCode>queued</InlineCode>, <InlineCode>running</InlineCode> and ends as{' '}
              <InlineCode>completed</InlineCode>, <InlineCode>failed</InlineCode>, <InlineCode>cancelled</InlineCode> or{' '}
              <InlineCode>timed_out</InlineCode>. Follow it with <InlineCode>GET /executions/:id</InlineCode>, its{' '}
              <InlineCode>/steps</InlineCode> and <InlineCode>/logs</InlineCode>, and stop it with{' '}
              <InlineCode>POST /executions/:id/cancel</InlineCode>.
            </p>
          </DocSection>

          <DocSection id="tools" title="Tools and limits">
            <p>
              An agent can call only the tools enabled on its version; asking for any other tool fails that step. The tool
              available today is a calculator. Agents never run arbitrary code.
            </p>
            <p>
              Each run has limits on duration, steps, tool calls and output size. <InlineCode>GET /executions/capabilities</InlineCode>{' '}
              returns the limits the server enforces.
            </p>
          </DocSection>
        </article>
      </div>
    </PublicPage>
  )
}

/* ------------------------------------------------------------------------- */
/* Pricing                                                                   */
/* ------------------------------------------------------------------------- */

export function PricingPage() {
  return (
    <PublicPage title="Pricing">
      <Pricing />
      <FinalCta />
    </PublicPage>
  )
}

/* ------------------------------------------------------------------------- */
/* About                                                                     */
/* ------------------------------------------------------------------------- */

export function AboutPage() {
  return (
    <PublicPage title="About">
      <PageIntro
        title={`About ${brand.name}`}
        intro="A place to find, build and run AI agents for business work, where every run is recorded and anything important waits for a person to approve it."
      />
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 py-16 sm:px-8 md:grid-cols-3 lg:py-20">
          {[
            {
              title: 'Where it stands',
              body: 'The platform is in preview. Accounts, teams, agents, the marketplace and agent runs work today; workflows, recommendations and billing are being built.',
            },
            {
              title: 'What we will not do',
              body: 'Show numbers we cannot back up. Costs, ratings and statistics appear only when real data exists, and estimates are always labelled.',
            },
            {
              title: 'The name',
              body: `${brand.name} is built around the word “crew”: a team of agents, each with one job, working for you.`,
            },
          ].map((item) => (
            <div key={item.title}>
              <h2 className="text-[1.15rem] font-semibold text-ink">{item.title}</h2>
              <p className="mt-2 leading-relaxed text-ink-soft">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
      <FinalCta />
    </PublicPage>
  )
}

/* ------------------------------------------------------------------------- */
/* Not found                                                                 */
/* ------------------------------------------------------------------------- */

export function NotFoundPage() {
  return (
    <PublicPage title="Page not found">
      <PageIntro
        title="This page does not exist"
        intro="The address may be mistyped, or the page may have moved. The links below take you somewhere useful."
      >
        <PrimaryLink to="/home">Back to home</PrimaryLink>
        <SecondaryLink to="/marketplace">Explore agents</SecondaryLink>
      </PageIntro>
    </PublicPage>
  )
}
