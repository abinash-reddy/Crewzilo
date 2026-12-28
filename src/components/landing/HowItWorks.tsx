import { useRef } from 'react'
import { useInView, useReducedMotion } from 'motion/react'
import { ArtImage } from '@/components/illustrations/ArtImage'
import type { ArtName } from '@/components/illustrations/art'
import { Section, SectionHeading } from './primitives'

const STEP_ART: ArtName[] = ['settings', 'logs', 'workflow', 'insights']

const STEPS = [
  { title: 'Describe your business', body: 'Say what you do and what takes your time. You get agents that suit it, each with its price.' },
  { title: 'Pick an agent', body: 'Free ones run straight away. The others show what one run costs before you press anything.' },
  { title: 'Give it a task', body: 'Write it in your own words and watch each step until the answer is ready.' },
  { title: 'Join agents into a team', body: 'Let one agent hand its answer to the next, so a longer job runs in one go.' },
]

export function HowItWorks() {
  const listRef = useRef<HTMLOListElement>(null)
  const reduceMotion = useReducedMotion()
  // The steps light up one after the other, once, when the list comes into view.
  // Nothing here is tied to the scroll position, so scrolling stays smooth.
  const seen = useInView(listRef, { once: true, amount: 0.35 })
  const lit = seen || Boolean(reduceMotion)

  return (
    <Section id="product" labelledBy="how-title">
      <SectionHeading
        id="how-title"
        title="How to start"
      />
      <div className="relative mt-14">
        <div aria-hidden className="absolute inset-x-0 -top-4 hidden h-[3px] overflow-hidden rounded-full bg-line lg:block">
          <div className={`h-full origin-left rounded-full bg-forge transition-transform duration-[1600ms] ease-out ${lit ? '' : 'scale-x-0'}`} />
        </div>
        <ol
          ref={listRef}
          className="grid gap-px overflow-hidden rounded-[20px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4"
        >
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex flex-col bg-white p-7">
              <div className="art-panel -mx-7 -mt-7 mb-7 flex h-48 items-center justify-center overflow-hidden">
                <ArtImage name={STEP_ART[i]} className="h-44 w-auto max-w-[92%] object-contain" />
              </div>
              <span
                className={`font-brand text-[2.6rem] font-semibold leading-none transition-colors duration-500 ${
                  lit ? 'text-forge' : 'text-forge/25'
                }`}
                style={{ transitionDelay: `${i * 0.35}s` }}
                aria-hidden
              >
                {i + 1}
              </span>
              <h3 className="mt-5 text-[1.15rem] font-semibold text-ink">
                <span className="sr-only">Step {i + 1}: </span>
                {step.title}
              </h3>
              <p className="mt-2.5 flex-1 text-[0.95rem] leading-relaxed text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  )
}
