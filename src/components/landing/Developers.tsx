import { Availability, Section, SectionHeading, SecondaryLink } from './primitives'

const CAPABILITIES = [
  { title: 'Versions you can roll back', body: 'Every published agent runs a fixed version. Publish a new one, or roll back, without breaking anyone’s runs.', status: 'available' as const },
  { title: 'Only the tools you grant', body: 'An agent can call only the tools enabled on its version. Asking for any other tool fails the step.', status: 'available' as const },
  { title: 'A plain REST API', body: 'Start runs, follow their steps and logs, cancel them and download results over HTTPS.', status: 'available' as const },
  { title: 'Publishing for other businesses', body: 'Developer profiles, subscriptions and revenue sharing for agents you publish.', status: 'in-development' as const },
]

const SNIPPET = `curl -X POST https://<your-host>/api/v1/executions \\
  -H "Authorization: Bearer $ACCESS_TOKEN" \\
  -H "Idempotency-Key: 4b1f6c2e-run-0193" \\
  -H "Content-Type: application/json" \\
  -d '{
    "agentId": "<agent-id>",
    "input": { "message": "Summarise this week’s support tickets" }
  }'

# 202 Accepted
{ "success": true, "message": "Execution queued",
  "data": { "execution": { "id": "…", "status": "queued" }, "idempotentReplay": false } }`

export function Developers() {
  return (
    <Section id="developers" tone="ink" labelledBy="dev-title">
      <div className="grid grid-cols-1 gap-14 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHeading
            id="dev-title"
            invert
            title="For developers who build agents"
            intro="Create agents in the builder, publish versions to the marketplace and run them from your own systems."
          />
          <ul className="mt-10 grid gap-6 sm:grid-cols-2">
            {CAPABILITIES.map((c) => (
              <li key={c.title}>
                <h3 className="text-[1.05rem] font-semibold text-white">{c.title}</h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-white/65">{c.body}</p>
                {c.status === 'in-development' && (
                  <p className="mt-2.5">
                    <Availability status="in-development" />
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-wrap gap-3">
            <SecondaryLink to="/developers" invert>
              Developer portal
            </SecondaryLink>
            <SecondaryLink to="/docs" invert>
              Read the docs
            </SecondaryLink>
          </div>
        </div>

        <figure className="m-0 self-center">
          <div className="overflow-hidden rounded-[18px] border border-white/10 bg-[#0c1612]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
              <span className="text-[13px] font-semibold text-white/80">Start a run</span>
              <span className="text-xs text-white/45">POST /api/v1/executions</span>
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-relaxed text-[#c9d3ff]">
              <code>{SNIPPET}</code>
            </pre>
          </div>
          <figcaption className="mt-3 text-[13px] text-white/55">
            Sending the same Idempotency-Key again returns the original run instead of starting a second one.
          </figcaption>
        </figure>
      </div>
    </Section>
  )
}
