import type { ChangelogEntry } from '@/features/agents/api/agentsApi'

/** "Fixed: crash on empty input" → { category: 'Fixed', text: 'crash on empty input' }; default Added. */
export function parseChangelogLines(text: string): ChangelogEntry[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 50)
    .map((line) => {
      const m = /^(added|improved|fixed)\s*:\s*(.+)$/i.exec(line)
      if (!m) return { category: 'Added' as const, text: line.slice(0, 500) }
      const cat = (m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()) as ChangelogEntry['category']
      return { category: cat, text: m[2].slice(0, 500) }
    })
}
