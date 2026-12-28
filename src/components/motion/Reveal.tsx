import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { EASE_OUT } from './ease'

/**
 * Brings content in once, the first time it scrolls into view. Only opacity and
 * transform move, so the browser never repaints the text while it travels.
 * With reduced motion the content is simply there.
 */
export function Reveal({
  children,
  delay = 0,
  y = 18,
  className,
  style,
  as = 'div',
}: {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
  style?: CSSProperties
  as?: 'div' | 'li' | 'section' | 'span'
}) {
  const reduceMotion = useReducedMotion()
  const Tag = motion[as]
  if (reduceMotion) {
    return (
      <Tag className={className} style={style}>
        {children}
      </Tag>
    )
  }
  return (
    <Tag
      className={className}
      style={style}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, delay: Math.min(delay, 0.24), ease: EASE_OUT }}
    >
      {children}
    </Tag>
  )
}

/**
 * Headline whose words rise from behind a mask, one after the other. The
 * movement is a CSS animation, so it runs off the main thread. `gold` lets a
 * band of gold run through the last line once, after the words have landed.
 */
export function KineticHeadline({ lines, startDelay = 0.02, gold = false }: { lines: string[]; startDelay?: number; gold?: boolean }) {
  // Each word's position in the whole headline, so the stagger runs across lines.
  const words = lines.map((line) => line.split(' '))
  const offsets = words.map((_, i) => words.slice(0, i).reduce((n, w) => n + w.length, 0))

  return (
    <>
      {lines.map((line, lineIndex) => (
        <span key={line} aria-hidden className="block overflow-hidden pb-[0.16em] pt-[0.04em]">
          {words[lineIndex].map((word, wordInLine) => {
            const i = offsets[lineIndex] + wordInLine
            return (
              <span key={`${word}-${i}`} className="word-rise mr-[0.22em] inline-block last:mr-0" style={{ animationDelay: `${startDelay + i * 0.055}s` }}>
                <span className={gold && lineIndex === lines.length - 1 ? 'text-molten text-sweep inline-block pb-[0.12em]' : undefined}>{word}</span>
              </span>
            )
          })}
        </span>
      ))}
    </>
  )
}

/**
 * A title that arrives word by word when it scrolls into view. The words are
 * ordinary text with ordinary spaces, so it reads, copies and wraps as usual.
 */
export function RisingText({ text }: { text: string }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return <>{text}</>
  return (
    <motion.span initial="below" whileInView="here" viewport={{ once: true, amount: 0.4 }} transition={{ staggerChildren: 0.045 }}>
      {text.split(' ').map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          {i > 0 && ' '}
          <motion.span
            className="inline-block"
            variants={{ below: { opacity: 0, y: '0.5em' }, here: { opacity: 1, y: 0 } }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            {word}
          </motion.span>
        </Fragment>
      ))}
    </motion.span>
  )
}
