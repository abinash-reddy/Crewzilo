import { useMemo, useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { parseBlocks, parseInline, type Block } from '@/lib/markdown'

function Text({ children }: { children: string }) {
  return parseInline(children).map((t, i) => {
    if (t.type === 'strong') return <strong key={i} className="font-bold text-ink">{t.text}</strong>
    if (t.type === 'em') return <em key={i}>{t.text}</em>
    if (t.type === 'code') return <code key={i} className="rounded bg-mist px-1 py-0.5 font-mono text-[0.88em]">{t.text}</code>
    if (t.type === 'link') {
      return (
        <a key={i} href={t.href} target="_blank" rel="noreferrer nofollow" className="break-words font-semibold underline underline-offset-2">
          {t.text}
        </a>
      )
    }
    return t.text
  })
}

const HEADING = ['text-xl', 'text-lg', 'text-base', 'text-base', 'text-sm', 'text-sm']

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'heading': {
      // The page around the answer already uses the higher levels.
      const Tag = block.level <= 1 ? 'h3' : block.level === 2 ? 'h4' : 'h5'
      return (
        <Tag className={`pt-2 font-brand font-bold leading-tight text-ink ${HEADING[block.level - 1]}`}>
          <Text>{block.text}</Text>
        </Tag>
      )
    }
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul'
      return (
        <Tag
          {...(block.ordered ? { start: block.start } : {})}
          className={`space-y-1.5 pl-6 marker:text-ink-soft ${block.ordered ? 'list-decimal' : 'list-disc'}`}
        >
          {block.items.map((item, i) => (
            <li key={i} className={item.depth > 0 ? 'list-[circle]' : undefined} style={item.depth > 0 ? { marginLeft: `${item.depth * 1.25}rem` } : undefined}>
              <Text>{item.text}</Text>
            </li>
          ))}
        </Tag>
      )
    }
    case 'quote':
      return (
        <blockquote className="space-y-2 rounded-xl bg-mist px-4 py-3">
          {block.lines.map((l, i) => (
            <p key={i}>
              <Text>{l}</Text>
            </p>
          ))}
        </blockquote>
      )
    case 'code':
      return <pre className="overflow-x-auto rounded-xl bg-stage p-4 font-mono text-xs leading-relaxed text-white">{block.text}</pre>
    case 'rule':
      return <hr className="border-line" />
    case 'table':
      return (
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-mist font-semibold text-ink">
              <tr>
                {block.headers.map((h, i) => (
                  <th key={i} className="px-3 py-2.5">
                    <Text>{h}</Text>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-white">
              {block.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, ci) => (
                    <td key={ci} className="px-3 py-2.5 align-top tabular-nums">
                      <Text>{c}</Text>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    default:
      return (
        <p>
          <Text>{block.text}</Text>
        </p>
      )
  }
}

/** The formatted text alone. */
export function MarkdownBody({ content }: { content: string }) {
  const blocks = useMemo(() => parseBlocks(content), [content])
  return (
    <div className="space-y-3 text-[0.95rem] leading-relaxed text-ink">
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  )
}

/** An agent's answer, formatted, with ways to copy it or keep it as a file. */
export function MarkdownOutput({
  content,
  filename = 'agent-output.md',
}: {
  content: string
  filename?: string
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const handleDownload = () => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[var(--live)]" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-2)] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Download .md
        </button>
      </div>

      <MarkdownBody content={content} />
    </div>
  )
}
