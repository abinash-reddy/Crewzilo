import { MOCK_MARKETPLACE_AGENTS } from '@/data/mockAgents'
import type {
  PlaygroundAgentPreset,
  PlaygroundModelProvider,
  PlaygroundToolItem,
} from '@/features/playground/types/playgroundTypes'

export const PLAYGROUND_MODEL_OPTIONS: {
  provider: PlaygroundModelProvider
  models: string[]
}[] = [
  { provider: 'Gemini', models: ['Gemini 2.5 Flash', 'Gemini 2.5 Pro'] },
  { provider: 'OpenAI', models: ['GPT-4o', 'GPT-4o Mini'] },
  { provider: 'Anthropic', models: ['Claude Opus 5.5', 'Claude Sonnet 5.5', 'Claude Haiku 5.5'] },
  { provider: 'Local Model', models: ['Llama 3.3 70B (Local)', 'Qwen 2.5 Coder'] },
]

export const DEFAULT_PLAYGROUND_TOOLS: PlaygroundToolItem[] = [
  {
    id: 'code-execution',
    name: 'Code Execution',
    iconName: 'code',
    enabled: true,
    configNote: 'Sandboxed JS/TS runtime (Demo)',
  },
  {
    id: 'web-search',
    name: 'Web Search',
    iconName: 'globe',
    enabled: true,
    configNote: 'Top 5 verified references (Demo)',
  },
  {
    id: 'file-reader',
    name: 'File Reader',
    iconName: 'file-text',
    enabled: false,
    configNote: 'Supports .ts, .md, .json, .csv',
  },
  {
    id: 'database-demo',
    name: 'Database (Demo)',
    iconName: 'database',
    enabled: false,
    configNote: 'Read-only schema mock',
  },
  {
    id: 'calculator',
    name: 'Calculator',
    iconName: 'calculator',
    enabled: false,
    configNote: 'Deterministic math engine',
  },
  {
    id: 'memory',
    name: 'Memory',
    iconName: 'brain',
    enabled: false,
    configNote: 'Session context window',
  },
]

const SIGNATURE_IDS = [
  'codegen-pro',
  'research-ai',
  'marketsense',
  'supportbot',
  'data-analyst-ai',
  'contentforge',
] as const

function getAgent(id: string) {
  return (
    MOCK_MARKETPLACE_AGENTS.find((a) => a.id === id) ??
    MOCK_MARKETPLACE_AGENTS[0]
  )
}

const LOGIN_CODE_SAMPLE = `import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleLogin} className="space-y-4 rounded-2xl bg-white p-6 shadow">
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button type="submit" disabled={loading}>
        {loading ? "Signing in..." : "Sign In"}
      </button>
    </form>
  );
}`

export const PLAYGROUND_AGENT_PRESETS: PlaygroundAgentPreset[] = SIGNATURE_IDS.map(
  (id) => {
    const agent = getAgent(id)
    const pricingShort = agent.pricingModel === 'Free' ? 'Free' : 'C402'

    if (id === 'codegen-pro') {
      return {
        agent,
        pricingShort,
        defaultModelProvider: 'Gemini',
        defaultModelName: 'Gemini 2.5 Flash',
        defaultEnabledTools: ['code-execution', 'web-search'],
        sampleComparisonSummary:
          'Synthesizes modular React + TypeScript components with clean state handling and Tailwind CSS.',
        sampleComparisonLatency: '2.4 s',
        sampleComparisonTokens: '412 / 1,892',
        initialMessages: [
          {
            id: 'cg-user-1',
            role: 'user',
            text: 'Create a React login component with Firebase authentication and Tailwind CSS.',
            timestamp: 'Today, 10:24 AM',
          },
          {
            id: 'cg-bot-1',
            role: 'assistant',
            text: "Here's a production-ready React login component with Firebase authentication and Tailwind CSS:",
            timestamp: '10:24 AM',
            codeLanguage: 'tsx',
            code: LOGIN_CODE_SAMPLE,
            demoPreviewOutput:
              'Rendered <Login /> preview: Email input, Password input, Submit button ("Sign In") — zero runtime errors (Demo).',
            explanation:
              'This component provides a login form using Firebase Authentication. It handles email/password login, loading state and error handling, styled with Tailwind CSS.',
            qualityChips: [
              'React + TypeScript',
              'Firebase Auth',
              'Tailwind CSS',
              'Responsive',
            ],
            metrics: {
              status: 'Completed',
              executionTime: '2.4 s',
              modelUsed: 'Gemini 2.5 Flash',
              inputTokens: 412,
              outputTokens: 1892,
              estimatedCostAda: '~ 0.05 ADA',
            },
          },
        ],
      }
    }

    return {
      agent,
      pricingShort,
      defaultModelProvider: 'Gemini',
      defaultModelName: 'Gemini 2.5 Flash',
      defaultEnabledTools:
        id === 'research-ai'
          ? ['web-search', 'file-reader']
          : id === 'data-analyst-ai'
            ? ['database-demo', 'calculator']
            : ['web-search'],
      sampleComparisonSummary: `${agent.name} structures ${agent.category.toLowerCase()} insights into actionable bullet points with verifiable demo metadata.`,
      sampleComparisonLatency: agent.sampleLatency.replace('~', ''),
      sampleComparisonTokens: '310 / 980',
      initialMessages: [
        {
          id: `${id}-user-1`,
          role: 'user',
          text: `Run a quick ${agent.category.toLowerCase()} demonstration task for ${agent.name}.`,
          timestamp: 'Today, 10:20 AM',
        },
        {
          id: `${id}-bot-1`,
          role: 'assistant',
          text: `${agent.name} sample preview (sign in and select a live provider to run on the engine):`,
          timestamp: '10:20 AM',
          codeLanguage: 'json',
          code: JSON.stringify(
            {
              agent: agent.name,
              category: agent.category,
              status: 'completed (demo)',
              summary: agent.description,
              keyOutputs: agent.capabilities,
            },
            null,
            2
          ),
          demoPreviewOutput: `${agent.name} demo payload validated and formatted cleanly.`,
          explanation: `${agent.longDescription} (Illustrative local demonstration output.)`,
          qualityChips: [agent.category, ...agent.tags.slice(0, 2), 'Demo Mode'],
          metrics: {
            status: 'Completed',
            executionTime: '1.8 s',
            modelUsed: 'Gemini 2.5 Flash',
            inputTokens: 310,
            outputTokens: 980,
            estimatedCostAda: pricingShort === 'Free' ? '0.00 ADA (Free)' : '~ 0.03 ADA',
          },
        },
      ],
    }
  }
)

export function buildSimulatedReply(
  preset: PlaygroundAgentPreset,
  prompt: string,
  modelName: string,
  style: string,
  enabledTools: string[]
) {
  const isCoding = preset.agent.id === 'codegen-pro'
  const toolSummary =
    enabledTools.length > 0 ? enabledTools.join(', ') : 'base reasoning'

  return {
    text: `[Demo · ${style}] ${preset.agent.name} processed your prompt using ${modelName} (${toolSummary}):`,
    codeLanguage: isCoding ? 'tsx' : 'json',
    code: isCoding
      ? `// Simulated ${preset.agent.name} output for: ${prompt.slice(0, 48)}
export function DemoComponent() {
  return (
    <div className="rounded-xl border p-4">
      <h2>${preset.agent.name} Demo</h2>
      <p>Model: ${modelName} | Style: ${style}</p>
    </div>
  );
}`
      : JSON.stringify(
          {
            agent: preset.agent.name,
            model: modelName,
            style,
            prompt,
            toolsUsed: enabledTools,
            note: 'Simulated local playground output.',
          },
          null,
          2
        ),
    demoPreviewOutput: `Safe local preview executed for ${preset.agent.name} (${modelName}).`,
    explanation: `Generated locally in ${style.toLowerCase()} mode with ${enabledTools.length} enabled tool(s). No external LLM API or Cardano transaction was executed.`,
    qualityChips: [preset.agent.category, modelName, style, 'Simulated'],
    metrics: {
      status: 'Completed' as const,
      executionTime: '2.1 s',
      modelUsed: modelName,
      inputTokens: Math.max(120, prompt.length * 4),
      outputTokens: style === 'Detailed' ? 1420 : style === 'Balanced' ? 840 : 420,
      estimatedCostAda:
        preset.pricingShort === 'Free' ? '0.00 ADA (Free)' : '~ 0.04 ADA',
    },
  }
}
