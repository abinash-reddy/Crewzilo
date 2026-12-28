import { z } from 'zod'
import type {
  AgentBuilderDraft,
  BuilderFlowEdge,
  BuilderFlowNode,
} from '@/features/agent-builder/types/builderTypes'

export const step1Schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Agent Name must be at least 2 characters.')
    .max(50, 'Agent Name must be 50 characters or less.'),
  shortDescription: z
    .string()
    .trim()
    .min(10, 'Short Description must be at least 10 characters.')
    .max(120, 'Short Description must be 120 characters or less.'),
  fullDescription: z
    .string()
    .trim()
    .min(15, 'Full Description must be at least 15 characters.'),
  category: z.string().min(1, 'Please select a category.'),
  tags: z
    .array(z.string())
    .min(1, 'Add at least 1 tag.')
    .max(5, 'Maximum 5 tags allowed.'),
})

export const step2Schema = z.object({
  modelProvider: z.string().min(1, 'Select an AI model provider.'),
  systemInstructions: z
    .string()
    .trim()
    .min(15, 'System instructions must be at least 15 characters.'),
})

export const step5Schema = z.object({
  termsAccepted: z
    .boolean()
    .refine((val) => val === true, 'Please accept the demo publishing terms.'),
})

export interface WorkflowValidationResult {
  isValid: boolean
  errors: string[]
  warnings: string[]
}

export function validateWorkflowGraph(
  nodes: BuilderFlowNode[],
  edges: BuilderFlowEdge[]
): WorkflowValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  const hasStart = nodes.some((n) => n.data.kind === 'start')
  const hasResponse = nodes.some((n) => n.data.kind === 'response')

  if (!hasStart) {
    errors.push('Workflow must include a Start node.')
  }
  if (!hasResponse) {
    errors.push('Workflow must include a Response node.')
  }
  if (nodes.length > 1 && edges.length === 0) {
    errors.push('Connect your nodes so the execution flow is valid.')
  }

  // Check disconnected nodes
  const connectedIds = new Set<string>()
  for (const edge of edges) {
    connectedIds.add(edge.source)
    connectedIds.add(edge.target)
  }

  const disconnected = nodes.filter((n) => !connectedIds.has(n.id))
  if (disconnected.length > 0 && nodes.length > 1) {
    warnings.push(
      `${disconnected.length} disconnected node${disconnected.length > 1 ? 's' : ''}: ${disconnected.map((n) => n.data.label).join(', ')}`
    )
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  }
}

export function validateStep(
  step: number,
  draft: AgentBuilderDraft
): string | null {
  if (step === 1) {
    const res = step1Schema.safeParse(draft)
    return res.success ? null : res.error.issues[0]?.message ?? 'Invalid input.'
  }
  if (step === 2) {
    const res = step2Schema.safeParse(draft)
    return res.success ? null : res.error.issues[0]?.message ?? 'Invalid input.'
  }
  if (step === 4) {
    const wf = validateWorkflowGraph(draft.nodes, draft.edges)
    return wf.isValid ? null : wf.errors[0] ?? 'Invalid workflow.'
  }
  if (step === 5) {
    const res = step5Schema.safeParse(draft)
    return res.success ? null : res.error.issues[0]?.message ?? 'Invalid input.'
  }
  return null
}
