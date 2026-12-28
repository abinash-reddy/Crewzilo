import dns from 'node:dns/promises'
import net from 'node:net'
import { env } from '../../config/env.js'
import { AppError } from '../../utils/apiResponse.js'
import { executionsRepository } from '../executions/executions.repository.js'
import { executionsService } from '../executions/executions.service.js'
import { isTerminal } from '../executions/executions.types.js'
import { workflowsRepository, type WorkflowEdgeRow, type WorkflowNodeRow } from './workflows.repository.js'
import { validateWorkflowGraph, type WorkflowGraphInput } from './workflows.validator.js'

const PRIVATE_V4_PREFIXES = [
  /^127\./,
  /^10\./,
  /^169\.254\./,
  /^192\.168\./,
  /^0\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
]

export function isPrivateIp(ip: string): boolean {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase()
  if (clean === '::1' || clean === '::' || clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) {
    return true
  }
  if (net.isIPv4(clean)) {
    return PRIVATE_V4_PREFIXES.some((re) => re.test(clean))
  }
  return false
}

export async function assertSafeHttpUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl)
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`)
  }
  const host = parsed.hostname.toLowerCase()
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Blocked private or local hostname')
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Blocked private IP address')
    return parsed
  }
  const resolved = await dns.lookup(host, { all: true }).catch(() => [])
  if (resolved.length === 0) throw new Error(`Could not resolve host '${host}'`)
  for (const r of resolved) {
    if (isPrivateIp(r.address)) throw new Error('Blocked private IP address')
  }
  return parsed
}

function getPath(obj: unknown, path: string): unknown {
  const parts = path.split('.').filter(Boolean)
  let cur: unknown = obj
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part]
    } else {
      return undefined
    }
  }
  return cur
}

export function interpolateTemplate(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_m, key: string) => {
    const val = getPath(context, key)
    if (val === undefined || val === null) return ''
    return typeof val === 'object' ? JSON.stringify(val) : String(val)
  })
}

function evaluateCondition(config: Record<string, unknown>, context: Record<string, unknown>): boolean {
  const leftRaw = typeof config.left === 'string' ? interpolateTemplate(config.left, context) : String(config.left ?? '')
  const rightRaw = typeof config.right === 'string' ? interpolateTemplate(config.right, context) : String(config.right ?? '')
  const op = String(config.op ?? '==')
  if (op === '==') return leftRaw === rightRaw
  if (op === '!=') return leftRaw !== rightRaw
  if (op === 'contains') return leftRaw.includes(rightRaw)
  const ln = Number(leftRaw)
  const rn = Number(rightRaw)
  if (Number.isFinite(ln) && Number.isFinite(rn)) {
    if (op === '>') return ln > rn
    if (op === '<') return ln < rn
  }
  return Boolean(leftRaw)
}

function safeCalculate(expr: string): number {
  const clean = expr.replace(/\s+/g, '')
  if (!/^[0-9+\-*/().]+$/.test(clean)) {
    throw new Error('Calculator expression contains invalid characters')
  }
  const fn = new Function(`"use strict"; return (${clean});`) as () => unknown
  const val = fn()
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    throw new Error('Calculator did not produce a finite number')
  }
  return val
}

/** Who runs the workflow and whether its paid agent steps may spend their credits. */
export interface WorkflowRunner {
  userId: string
  payWithCredits: boolean
  workflowExecutionId: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The text a step hands to the next one. */
function textOf(value: unknown): string {
  if (typeof value === 'string') return value
  if (value && typeof value === 'object') {
    const v = value as Record<string, unknown>
    for (const key of ['text', 'result', 'message', 'value', 'body']) {
      const item = v[key]
      if (typeof item === 'string' && item) return item
      if (typeof item === 'number') return String(item)
    }
    return JSON.stringify(value)
  }
  return value === undefined || value === null ? '' : String(value)
}

/**
 * Runs one agent step as a real execution: the same queue, worker, engine and
 * access rules as a run started by hand, in the name of the workflow's runner.
 * A paid agent is charged to the runner's credits, and only when they agreed.
 */
async function runAgentStep(
  node: WorkflowNodeRow,
  message: string,
  runner: WorkflowRunner,
  attempt: number
): Promise<{ output: Record<string, unknown>; costPaise: number }> {
  const agentId = String(node.config?.agentId ?? '')
  const create = (payment?: { method: 'credits' }) =>
    executionsService.create(
      runner.userId,
      { agentId, input: { message }, ...(payment ? { payment } : {}) },
      `wf-${runner.workflowExecutionId}-${node.node_key}-${attempt}`.slice(0, 128).replace(/[^A-Za-z0-9._:-]/g, '_')
    )

  let costPaise = 0
  let created: Awaited<ReturnType<typeof create>>
  try {
    created = await create()
  } catch (err) {
    if (!(err instanceof AppError) || err.code !== 'PAYMENT_REQUIRED') throw err
    const price = err.details as { priceAda: number; pricePaise: number; agentName: string }
    if (!runner.payWithCredits) {
      throw new Error(`${price.agentName} costs ${price.priceAda} ADA per run. Allow this workflow to pay from your credits to run it.`)
    }
    created = await create({ method: 'credits' })
    costPaise = price.pricePaise
  }

  const executionId = created.execution.id
  const deadline = Date.now() + env.EXEC_MAX_TIMEOUT_MS + 30_000
  for (;;) {
    const row = await executionsRepository.findById(executionId)
    if (!row) throw new Error('The agent run disappeared before it finished')
    if (isTerminal(row.status)) {
      if (row.status !== 'completed') {
        throw new Error(row.error_message || `The agent run ended as ${row.status}`)
      }
      const out = (row.output ?? {}) as { text?: unknown }
      return {
        output: {
          text: typeof out.text === 'string' ? out.text : '',
          executionId,
          agentId,
          durationMs: row.duration_ms ?? null,
          charged: costPaise > 0,
        },
        costPaise,
      }
    }
    if (Date.now() > deadline) throw new Error('The agent run did not finish in time')
    await new Promise((r) => setTimeout(r, 600))
  }
}

async function runSingleNode(
  node: WorkflowNodeRow,
  context: Record<string, unknown>,
  triggerPayload: Record<string, unknown>,
  runner: WorkflowRunner | null,
  attempt: number
): Promise<{ output: Record<string, unknown>; costPaise: number; costLovelace: number; input?: Record<string, unknown> }> {
  const cfg = node.config ?? {}
  switch (node.node_type) {
    case 'trigger':
      return { output: { ...triggerPayload }, costPaise: 0, costLovelace: 0 }

    case 'transform': {
      const tpl = typeof cfg.template === 'string' ? cfg.template : ''
      const result = tpl ? interpolateTemplate(tpl, context) : context
      return { output: { result }, costPaise: 0, costLovelace: 0 }
    }

    case 'condition': {
      const matched = evaluateCondition(cfg, context)
      return { output: { matched, branch: matched ? 'true' : 'false' }, costPaise: 0, costLovelace: 0 }
    }

    case 'delay': {
      const ms = Math.min(Math.max(Number(cfg.delayMs ?? 10), 0), 5000)
      if (ms > 0) await new Promise((r) => setTimeout(r, ms))
      return { output: { delayedMs: ms }, costPaise: 0, costLovelace: 0 }
    }

    case 'tool': {
      const toolKey = String(cfg.toolKey ?? 'calculator')
      if (toolKey === 'calculator') {
        const expr = interpolateTemplate(String(cfg.expression ?? '0'), context)
        const value = safeCalculate(expr)
        return { output: { value }, costPaise: 0, costLovelace: 0 }
      }
      if (toolKey === 'json_transform') {
        const pick = typeof cfg.path === 'string' ? getPath(context, cfg.path) : context
        return { output: { value: pick ?? null }, costPaise: 0, costLovelace: 0 }
      }
      return { output: { toolKey, executed: true }, costPaise: 0, costLovelace: 0 }
    }

    case 'http': {
      const rawUrl = interpolateTemplate(String(cfg.url ?? ''), context)
      const url = await assertSafeHttpUrl(rawUrl)
      const method = String(cfg.method ?? 'GET').toUpperCase()
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 10_000)
      try {
        const res = await fetch(url.toString(), {
          method: method === 'POST' ? 'POST' : 'GET',
          headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
          body: method === 'POST' && cfg.body ? JSON.stringify(cfg.body) : undefined,
          signal: controller.signal,
        })
        const text = (await res.text()).slice(0, 1_048_576)
        return { output: { status: res.status, body: text }, costPaise: 0, costLovelace: 0 }
      } finally {
        clearTimeout(timer)
      }
    }

    case 'agent': {
      if (runner && typeof cfg.agentId === 'string' && UUID.test(cfg.agentId)) {
        const template = typeof cfg.prompt === 'string' && cfg.prompt.trim() ? cfg.prompt : ''
        const fallback = textOf(context.previous) || textOf(triggerPayload)
        const message = (template ? interpolateTemplate(template, context) : fallback).trim()
        if (!message) throw new Error('This step has nothing to send to its agent')
        const res = await runAgentStep(node, message, runner, attempt)
        return { ...res, costLovelace: 0, input: { message } }
      }
      // An agent step without a chosen agent keeps the old behaviour: it only
      // records its prompt. Nothing here calls a model.
      const promptTpl = typeof cfg.prompt === 'string' ? cfg.prompt : ''
      return {
        output: { nodeType: node.node_type, label: node.label, prompt: promptTpl ? interpolateTemplate(promptTpl, context) : '', completed: true },
        costPaise: Number.isInteger(cfg.costPaise) ? Number(cfg.costPaise) : 0,
        costLovelace: Number.isInteger(cfg.costLovelace) ? Number(cfg.costLovelace) : 0,
      }
    }

    case 'output': {
      if (runner) {
        const template = typeof cfg.template === 'string' && cfg.template.trim() ? cfg.template : ''
        const text = template ? interpolateTemplate(template, context) : textOf(context.previous)
        return { output: { text, completed: true }, costPaise: 0, costLovelace: 0 }
      }
      return {
        output: { nodeType: node.node_type, label: node.label, prompt: '', completed: true },
        costPaise: 0,
        costLovelace: 0,
      }
    }

    case 'action':
    default: {
      const promptTpl = typeof cfg.prompt === 'string' ? cfg.prompt : ''
      const prompt = promptTpl ? interpolateTemplate(promptTpl, context) : ''
      const costPaise = Number.isInteger(cfg.costPaise) ? Number(cfg.costPaise) : 0
      const costLovelace = Number.isInteger(cfg.costLovelace) ? Number(cfg.costLovelace) : 0
      return {
        output: {
          nodeType: node.node_type,
          label: node.label,
          prompt,
          completed: true,
        },
        costPaise,
        costLovelace,
      }
    }
  }
}

export async function executeWorkflowGraph(input: {
  executionId: string
  nodes: WorkflowNodeRow[]
  edges: WorkflowEdgeRow[]
  triggerPayload: Record<string, unknown>
  /** Present for runs started through the API: agent steps then run for real. */
  runner?: { userId: string; payWithCredits: boolean }
}) {
  const runner: WorkflowRunner | null = input.runner
    ? { ...input.runner, workflowExecutionId: input.executionId }
    : null
  const graphInput: WorkflowGraphInput = {
    nodes: input.nodes.map((n) => ({
      nodeKey: n.node_key,
      nodeType: n.node_type as WorkflowGraphInput['nodes'][number]['nodeType'],
      label: n.label,
      positionX: Number(n.position_x),
      positionY: Number(n.position_y),
      config: n.config ?? {},
    })),
    edges: input.edges.map((e) => ({
      edgeKey: e.edge_key,
      sourceNodeKey: e.source_node_key,
      targetNodeKey: e.target_node_key,
      conditionConfig: e.condition_config ?? {},
    })),
  }
  const levels = validateWorkflowGraph(graphInput)
  const nodeMap = new Map(input.nodes.map((n) => [n.node_key, n]))
  const incomingEdges = new Map<string, WorkflowEdgeRow[]>()
  for (const e of input.edges) {
    const arr = incomingEdges.get(e.target_node_key) ?? []
    arr.push(e)
    incomingEdges.set(e.target_node_key, arr)
  }

  const context: Record<string, unknown> = { input: input.triggerPayload }
  const skippedNodes = new Set<string>()
  const steps = []
  let totalCostPaise = 0
  let totalCostLovelace = 0
  const runStart = Date.now()
  let runError: string | null = null

  for (const level of levels) {
    if (runError) break
    const levelResults = await Promise.all(
      level.map(async (nodeKey) => {
        const node = nodeMap.get(nodeKey)!
        const preds = incomingEdges.get(nodeKey) ?? []
        const shouldSkip =
          preds.length > 0 &&
          preds.every((edge) => {
            if (skippedNodes.has(edge.source_node_key)) return true
            const condBranch = edge.condition_config?.branch
            if (typeof condBranch === 'string') {
              const srcOut = context[edge.source_node_key] as { branch?: string } | undefined
              return srcOut?.branch !== condBranch
            }
            return false
          })

        if (shouldSkip) {
          skippedNodes.add(nodeKey)
          const step = await workflowsRepository.insertExecutionStep({
            executionId: input.executionId,
            nodeKey,
            status: 'skipped',
            attempt: 1,
            costPaise: 0,
            costLovelace: 0,
            inputSummary: {},
            outputSummary: {},
            errorMessage: null,
            durationMs: 0,
          })
          return { step, ok: true as const }
        }

        const maxRetries = Math.min(Math.max(Number(node.config?.retryCount ?? 0), 0), 3)
        const retryDelayMs = Math.min(Math.max(Number(node.config?.retryDelayMs ?? 50), 0), 1000)
        const nodeStart = Date.now()
        let attempt = 0
        let lastErr: Error | null = null

        while (attempt <= maxRetries) {
          attempt += 1
          try {
            // "previous" is what the step(s) feeding this one produced.
            const feeds = preds.filter((e) => !skippedNodes.has(e.source_node_key)).map((e) => context[e.source_node_key])
            const stepContext = { ...context, previous: feeds.length === 1 ? feeds[0] : feeds.length > 1 ? { text: feeds.map(textOf).join('\n\n') } : undefined }
            const res = await runSingleNode(node, stepContext, input.triggerPayload, runner, attempt)
            // Every step can be quoted the same way, as {{<step>.text}} or {{previous.text}},
            // whatever shape its own output has.
            context[nodeKey] = typeof res.output.text === 'string' ? res.output : { ...res.output, text: textOf(res.output) }
            totalCostPaise += res.costPaise
            totalCostLovelace += res.costLovelace
            const step = await workflowsRepository.insertExecutionStep({
              executionId: input.executionId,
              nodeKey,
              status: 'completed',
              attempt,
              costPaise: res.costPaise,
              costLovelace: res.costLovelace,
              inputSummary: res.input ?? { trigger: input.triggerPayload },
              outputSummary: res.output,
              errorMessage: null,
              durationMs: Date.now() - nodeStart,
            })
            return { step, ok: true as const }
          } catch (err) {
            lastErr = err instanceof Error ? err : new Error(String(err))
            if (attempt <= maxRetries && retryDelayMs > 0) {
              await new Promise((r) => setTimeout(r, retryDelayMs))
            }
          }
        }

        const step = await workflowsRepository.insertExecutionStep({
          executionId: input.executionId,
          nodeKey,
          status: 'failed',
          attempt,
          costPaise: 0,
          costLovelace: 0,
          inputSummary: { trigger: input.triggerPayload },
          outputSummary: {},
          errorMessage: lastErr?.message ?? 'Node failed',
          durationMs: Date.now() - nodeStart,
        })
        return { step, ok: false as const, error: lastErr?.message ?? 'Node failed' }
      })
    )

    for (const r of levelResults) {
      steps.push(r.step)
      if (!r.ok && !runError) {
        runError = r.error
      }
    }
  }

  const finalStatus = runError ? 'failed' : 'completed'
  const run = await workflowsRepository.finishExecution(
    input.executionId,
    finalStatus,
    totalCostPaise,
    totalCostLovelace,
    Date.now() - runStart,
    runError
  )
  return { run, steps }
}
