import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { AgentPortrait } from '@/components/illustrations/AgentPortrait'
import { portraitOf } from '@/components/illustrations/agentPortraits'
import { MarkdownBody } from '@/components/ui/MarkdownOutput'
import { WORK_SAMPLES, WORK_SAMPLES_DATE } from '@/data/workSamples'
import { Section, SectionHeading } from './primitives'

/** Finished work: pick a job on the left, read the agent's whole answer on the right. */
export function WorkGallery() {
  const [current, setCurrent] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const sample = WORK_SAMPLES[current]
  const art = portraitOf({ name: sample.agent })

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (current + step + WORK_SAMPLES.length) % WORK_SAMPLES.length
    setCurrent(next)
    tabs.current[next]?.focus()
  }

  return (
    <Section id="work" labelledBy="work-title">
      <SectionHeading
        id="work-title"
        title="Work our agents have finished"
        intro={`Real answers from ${WORK_SAMPLES_DATE}, unedited. The tasks are examples, not customers.`}
      />

      <div className="mt-12 grid gap-5 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div role="tablist" aria-label="Finished work" aria-orientation="vertical" onKeyDown={onKeyDown} className="-mx-5 flex snap-x gap-2.5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:content-start sm:px-0 sm:pb-0 lg:grid-cols-1">
          {WORK_SAMPLES.map((s, i) => {
            const selected = i === current
            return (
              <button
                key={s.agent}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`work-tab-${i}`}
                aria-selected={selected}
                aria-controls="work-panel"
                tabIndex={selected ? 0 : -1}
                onClick={(e) => {
                  setCurrent(i)
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
                }}
                className={`flex w-64 min-w-0 shrink-0 cursor-pointer snap-center items-center gap-3 rounded-2xl border p-3 text-left transition-colors sm:w-auto ${
                  selected ? 'border-ink bg-mist' : 'border-line bg-white hover:border-ink-soft'
                }`}
              >
                <AgentPortrait agent={{ name: s.agent }} className="h-16 w-16 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-[0.95rem] font-semibold leading-snug text-ink">{s.title}</span>
                  <span className="mt-0.5 block text-sm text-ink-soft">{s.agent}</span>
                </span>
              </button>
            )
          })}
        </div>

        <div
          role="tabpanel"
          id="work-panel"
          aria-labelledby={`work-tab-${current}`}
          className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card lg:h-[37.25rem]"
        >
          <div className="flex shrink-0 items-center gap-5 px-5 py-4 sm:px-7" style={{ backgroundColor: art.color }}>
            <AgentPortrait key={sample.agent} agent={{ name: sample.agent }} className="h-20 w-20 shrink-0 bg-white" />
            <div className="min-w-0" style={{ color: '#160a1c' }}>
              <h3 className="font-brand text-lg font-bold leading-snug sm:text-xl">{sample.title}</h3>
              <p className="mt-1 text-sm font-medium">{sample.agent} finished in {sample.seconds} seconds</p>
            </div>
          </div>
          <div key={current} tabIndex={0} aria-label="Task and answer" role="group" className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
            <p className="text-sm font-semibold text-ink">Task</p>
            <p className="mt-1 leading-relaxed text-ink-soft">{sample.task}</p>
            <p className="mb-2 mt-6 text-sm font-semibold text-ink">Answer</p>
            <MarkdownBody content={sample.answer} />
          </div>
          <div className="flex shrink-0 justify-end border-t border-line px-5 py-4 sm:px-7">
            <Link to="/marketplace" className="btn-gold px-6 py-2.5 text-sm">
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden /> Give an agent your own task
            </Link>
          </div>
        </div>
      </div>
    </Section>
  )
}
