import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { PageIntro, PublicPage } from '@/pages/SubPages'
import acceptableUseMd from '../../content/legal/acceptable-use.md?raw'
import developerAgreementMd from '../../content/legal/developer-agreement.md?raw'
import privacyMd from '../../content/legal/privacy.md?raw'
import refundsMd from '../../content/legal/refunds.md?raw'
import termsMd from '../../content/legal/terms.md?raw'

export type LegalDocType = 'terms' | 'privacy' | 'refunds' | 'developer-agreement' | 'acceptable-use'

const DOCS: Record<LegalDocType, { title: string; content: string; to: string }> = {
  terms: { title: 'Terms of Service', content: termsMd, to: '/legal/terms' },
  privacy: { title: 'Privacy Policy', content: privacyMd, to: '/legal/privacy' },
  refunds: { title: 'Refund Policy', content: refundsMd, to: '/legal/refunds' },
  'developer-agreement': { title: 'Developer Agreement', content: developerAgreementMd, to: '/legal/developer-agreement' },
  'acceptable-use': { title: 'Acceptable Use Policy', content: acceptableUseMd, to: '/legal/acceptable-use' },
}

/** Inline **bold** and `code`. The legal files use nothing else inline. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith('**')) return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>
    if (part.startsWith('`')) {
      return <code key={i} className="rounded bg-mist px-1.5 py-0.5 font-mono text-[0.85em] text-forge-deep">{part.slice(1, -1)}</code>
    }
    return part
  })
}

type Block =
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'p'; lines: string[] }
  | { kind: 'ol' | 'ul'; items: string[] }

/**
 * The legal documents are our own files and use a small part of Markdown:
 * headings, paragraphs, bold, code and simple lists. The top-level "# Title"
 * line is dropped because the page heading already shows it.
 */
function parse(markdown: string): Block[] {
  const blocks: Block[] = []
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim()
    const last = blocks[blocks.length - 1]
    if (!line) {
      blocks.push({ kind: 'p', lines: [] })
    } else if (line.startsWith('# ')) {
      continue
    } else if (line.startsWith('## ')) {
      blocks.push({ kind: 'h2', text: line.slice(3) })
    } else if (line.startsWith('### ')) {
      blocks.push({ kind: 'h3', text: line.slice(4) })
    } else if (/^\d+\.\s/.test(line)) {
      const item = line.replace(/^\d+\.\s+/, '')
      if (last?.kind === 'ol') last.items.push(item)
      else blocks.push({ kind: 'ol', items: [item] })
    } else if (/^[-*]\s/.test(line)) {
      const item = line.slice(2)
      if (last?.kind === 'ul') last.items.push(item)
      else blocks.push({ kind: 'ul', items: [item] })
    } else if (last?.kind === 'p') {
      last.lines.push(line)
    } else {
      blocks.push({ kind: 'p', lines: [line] })
    }
  }
  return blocks.filter((b) => b.kind !== 'p' || b.lines.length > 0)
}

function LegalBody({ markdown }: { markdown: string }) {
  return (
    <div className="space-y-4 text-[1rem] leading-relaxed text-ink-soft">
      {parse(markdown).map((block, i) => {
        if (block.kind === 'h2') {
          return <h2 key={i} className="pt-5 text-[1.3rem] font-semibold tracking-[-0.01em] text-ink first:pt-0">{inline(block.text)}</h2>
        }
        if (block.kind === 'h3') return <h3 key={i} className="pt-2 text-[1.05rem] font-semibold text-ink">{inline(block.text)}</h3>
        if (block.kind === 'p') {
          return (
            <p key={i}>
              {block.lines.map((line, j) => (
                <span key={j} className="block">{inline(line)}</span>
              ))}
            </p>
          )
        }
        const List = block.kind === 'ol' ? 'ol' : 'ul'
        return (
          <List key={i} className={`space-y-1.5 pl-5 ${block.kind === 'ol' ? 'list-decimal' : 'list-disc'}`}>
            {block.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </List>
        )
      })}
    </div>
  )
}

export function LegalMarkdownPage({ type }: { type: LegalDocType }) {
  const doc = DOCS[type]

  return (
    <PublicPage title={doc.title}>
      <PageIntro title={doc.title} intro="Plain-language policies for the preview. They are drafts until legal review is complete." />
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 py-14 sm:px-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:py-20">
        <nav aria-label="Legal documents" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-0.5">
            {(Object.keys(DOCS) as LegalDocType[]).map((key) => (
              <li key={key}>
                <Link
                  to={DOCS[key].to}
                  aria-current={key === type ? 'page' : undefined}
                  className={`block rounded-lg px-3 py-1.5 text-sm transition-colors max-lg:border max-lg:border-line ${
                    key === type ? 'bg-mint font-semibold text-forge-deep' : 'text-ink-soft hover:bg-mist hover:text-ink'
                  }`}
                >
                  {DOCS[key].title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="max-w-3xl">
          <LegalBody markdown={doc.content} />
        </article>
      </div>
    </PublicPage>
  )
}
