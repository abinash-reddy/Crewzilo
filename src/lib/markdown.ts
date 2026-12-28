/**
 * The part of Markdown that agents write, turned into plain data. The page
 * builds React elements from it, so nothing an agent writes becomes HTML.
 */
export type Inline =
  | { type: 'text' | 'strong' | 'em' | 'code'; text: string }
  | { type: 'link'; text: string; href: string }

export type Block =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; start: number; items: { text: string; depth: number }[] }
  | { type: 'quote'; lines: string[] }
  | { type: 'code'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'rule' }

const LIST = /^(\s*)(?:[-*•]|(\d{1,3})[.)])\s+(.*)$/
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)*\|?\s*$/

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())

const SIGNS: Record<string, string> = { times: '×', cdot: '×', div: '÷', approx: '≈', leq: '≤', geq: '≥' }

/** `$12 \times 1450$` → `12 × 1450`. Only text with a known sign is touched, so prices such as $5 stay. */
const plainSums = (line: string) =>
  line.replace(/\$([^$]*\\(?:times|cdot|div|approx|leq|geq)\b[^$]*)\$/g, (_, sum: string) =>
    sum.replace(/\\(times|cdot|div|approx|leq|geq)\b/g, (_sign, name: string) => SIGNS[name]).replace(/\\([%₹$,])/g, '$1').trim()
  )

export function parseBlocks(source: string): Block[] {
  let inCode = false
  const lines = source
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => {
      if (line.trim().startsWith('```')) inCode = !inCode
      return inCode ? line : plainSums(line)
    })
  const blocks: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()
    if (!trimmed) {
      i += 1
    } else if (trimmed.startsWith('```')) {
      const code: string[] = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++])
      i += 1
      blocks.push({ type: 'code', text: code.join('\n') })
    } else if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('|') && DIVIDER.test(lines[i + 1])) {
      const headers = cells(line)
      const rows: string[][] = []
      i += 2
      while (i < lines.length && lines[i].includes('|')) rows.push(cells(lines[i++]))
      blocks.push({ type: 'table', headers, rows })
    } else if (RULE.test(line)) {
      blocks.push({ type: 'rule' })
      i += 1
    } else if (/^#{1,6}\s/.test(trimmed)) {
      const level = trimmed.indexOf(' ')
      blocks.push({ type: 'heading', level, text: trimmed.slice(level + 1).replace(/^\*\*(.+)\*\*$/, '$1') })
      i += 1
    } else if (trimmed.startsWith('>')) {
      const quote: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) quote.push(lines[i++].trim().replace(/^>\s?/, ''))
      blocks.push({ type: 'quote', lines: quote.filter((q) => q.trim() !== '') })
    } else if (LIST.test(line)) {
      const first = LIST.exec(line)!
      const items: { text: string; depth: number }[] = []
      while (i < lines.length) {
        const m = LIST.exec(lines[i])
        if (m) {
          const depth = Math.min(3, Math.floor((m[1].length - first[1].length) / 2))
          // A list of the other kind at the same level is a new list.
          if (depth <= 0 && Boolean(m[2]) !== Boolean(first[2])) break
          items.push({ text: m[3], depth: Math.max(0, depth) })
        } else if (lines[i].trim() === '' && i + 1 < lines.length && LIST.test(lines[i + 1])) {
          // A blank line between items does not end the list.
        } else if (/^\s{2,}\S/.test(lines[i]) && items.length > 0) {
          items[items.length - 1].text += ` ${lines[i].trim()}`
        } else break
        i += 1
      }
      blocks.push({ type: 'list', ordered: Boolean(first[2]), start: first[2] ? Number(first[2]) : 1, items })
    } else {
      blocks.push({ type: 'paragraph', text: trimmed })
      i += 1
    }
  }
  return blocks
}

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(?<![\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?![\w*])/g

export function parseInline(text: string): Inline[] {
  const out: Inline[] = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push({ type: 'text', text: text.slice(last, m.index) })
    if (m[1] !== undefined) out.push({ type: 'code', text: m[1] })
    else if (m[2] !== undefined) out.push({ type: 'strong', text: m[2] })
    else if (m[3] !== undefined) out.push({ type: 'link', text: m[3], href: m[4] })
    else out.push({ type: 'em', text: m[5] })
    last = m.index + m[0].length
  }
  if (last < text.length) out.push({ type: 'text', text: text.slice(last) })
  return out
}
