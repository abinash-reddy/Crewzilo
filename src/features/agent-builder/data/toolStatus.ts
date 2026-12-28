export type ToolReadiness = 'ready' | 'needs-key' | 'unavailable' | 'unknown'

/** What the engine says about one tool. `unknown` while the engine cannot be asked. */
export function toolReadiness(
  toolId: string,
  caps: { engineReachable: boolean; supportedTools: string[]; toolsNeedingSetup?: string[] } | undefined
): ToolReadiness {
  if (!caps?.engineReachable) return 'unknown'
  if (!caps.supportedTools.includes(toolId)) return 'unavailable'
  return caps.toolsNeedingSetup?.includes(toolId) ? 'needs-key' : 'ready'
}
