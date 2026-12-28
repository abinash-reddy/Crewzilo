import { Reveal } from '@/components/motion/Reveal'

/*
 * For readers who know LangChain or LangGraph. This project imports neither;
 * the table says where each familiar idea lives in this codebase instead.
 * Every "In this project" cell names real code.
 */
interface Row {
  idea: string
  theirs: string
  ours: string
  where: string
}

const ROWS: Row[] = [
  {
    idea: 'Talking to a model',
    theirs: 'Chat model classes such as ChatOpenAI and ChatAnthropic',
    ours: 'Provider adapters behind one contract, for OpenAI, Anthropic, Gemini and NVIDIA',
    where: 'ai-engine/app/providers/',
  },
  {
    idea: 'Tools',
    theirs: 'The @tool decorator and ToolNode',
    ours: 'A tool registry with JSON-schema parameters, a timeout and an output cap per tool',
    where: 'ai-engine/app/tools/registry.py',
  },
  {
    idea: 'The agent loop',
    theirs: 'A prebuilt ReAct agent, or a StateGraph with a model node and a tool node',
    ours: 'A while-loop: call the model, run the tools it asked for, repeat',
    where: 'ExecutionRun._run in runner.py',
  },
  {
    idea: 'State',
    theirs: 'Graph state, usually a list of messages',
    ours: 'A list of messages held on the run, never shared between runs',
    where: 'runner.py',
  },
  {
    idea: 'Choosing the next step',
    theirs: 'A conditional edge (tools_condition)',
    ours: 'One check: if the reply has no tool calls, the loop ends',
    where: 'runner.py',
  },
  {
    idea: 'Stopping a runaway loop',
    theirs: 'recursion_limit',
    ours: 'Step, tool-call, time and output limits, each capped by the engine’s own settings',
    where: 'ai-engine/app/config.py',
  },
  {
    idea: 'Streaming',
    theirs: 'stream and astream_events',
    ours: 'Ordered events from the engine, relayed to the browser as server-sent events',
    where: 'docs/AI_STREAMING.md',
  },
  {
    idea: 'Persistence',
    theirs: 'A checkpointer',
    ours: 'PostgreSQL stores every run, step, log line and model call. A retried run starts again from the beginning; there is no mid-run checkpoint',
    where: 'backend/src/modules/executions/',
  },
  {
    idea: 'Model fallback',
    theirs: 'with_fallbacks',
    ours: 'One switch to the configured fallback, only when nothing was billed, and always shown on the run',
    where: 'docs/AI_PROVIDER_ARCHITECTURE.md',
  },
  {
    idea: 'Multi-step graphs',
    theirs: 'LangGraph nodes and edges',
    ours: 'Agent teams: a chain of steps where each agent step is a real run (same queue, engine and payment rules) and hands its result to the next. Text, calculator, condition and HTTP steps run on the server too',
    where: 'backend/src/modules/workflows/workflows.executor.ts',
  },
  {
    idea: 'Tracing',
    theirs: 'LangSmith',
    ours: 'Every step and model call is stored with its duration, and token counts when the provider reports them',
    where: 'Runs & logs',
  },
]

export function ConceptMap() {
  return (
    <div>
      {/* Wide screens: a table. */}
      <Reveal className="hidden overflow-hidden rounded-[24px] border border-line bg-white shadow-card md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-ink text-white">
              <th scope="col" className="w-[19%] px-6 py-4 text-[0.9rem] font-semibold">The idea</th>
              <th scope="col" className="w-[29%] px-6 py-4 text-[0.9rem] font-semibold text-white/75">LangChain / LangGraph</th>
              <th scope="col" className="px-6 py-4 text-[0.9rem] font-semibold text-gold">In this project</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.idea} className="border-t border-line align-top transition-colors hover:bg-bg">
                <th scope="row" className="px-6 py-4 text-[0.95rem] font-semibold text-ink">{row.idea}</th>
                <td className="px-6 py-4 text-[0.92rem] leading-relaxed text-ink-soft">{row.theirs}</td>
                <td className="px-6 py-4">
                  <p className="text-[0.95rem] leading-relaxed text-ink">{row.ours}</p>
                  <p className="type-code mt-1.5 text-text-3">{row.where}</p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>

      {/* Small screens: one card per idea. */}
      <ul className="grid gap-3 md:hidden">
        {ROWS.map((row) => (
          <li key={row.idea} className="rounded-2xl border border-line bg-white p-4 shadow-card">
            <h3 className="text-[1rem] font-semibold text-ink">{row.idea}</h3>
            <dl className="mt-3 grid gap-3">
              <div>
                <dt className="text-[12.5px] font-medium text-text-3">LangChain / LangGraph</dt>
                <dd className="mt-0.5 text-[0.92rem] leading-relaxed text-ink-soft">{row.theirs}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-medium text-gold-deep">In this project</dt>
                <dd className="mt-0.5 text-[0.95rem] leading-relaxed text-ink">{row.ours}</dd>
                <dd className="type-code mt-1 break-all text-text-3">{row.where}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </div>
  )
}
