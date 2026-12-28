import { Check } from 'lucide-react'
import type { BuilderStep } from '@/features/agent-builder/types/builderTypes'
import { cn } from '@/lib/utils'

const STEPS: { step: BuilderStep; title: string; subtitle: string }[] = [
  { step: 1, title: 'Basic Info', subtitle: 'Agent identity' },
  { step: 2, title: 'Agent Setup', subtitle: 'Model & behavior' },
  { step: 3, title: 'Tools', subtitle: 'What it can use' },
  { step: 4, title: 'Run path', subtitle: 'How a run goes' },
  { step: 5, title: 'Pricing & Publish', subtitle: 'Set price and launch' },
]

interface CreationStepperProps {
  currentStep: BuilderStep
  completedSteps: BuilderStep[]
  onSelectStep: (step: BuilderStep) => void
}

export function CreationStepper({
  currentStep,
  completedSteps,
  onSelectStep,
}: CreationStepperProps) {
  const progressPct = Math.round((completedSteps.length / 5) * 100)

  return (
    <div className="rounded-2xl border border-slate-200/85 bg-white p-3 shadow-card sm:px-4 sm:py-3">
      <div className="flex items-center justify-between gap-2 overflow-x-auto pb-1">
        {STEPS.map((item, idx) => {
          const isCurrent = currentStep === item.step
          const isCompleted = completedSteps.includes(item.step)

          return (
            <div key={item.step} className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectStep(item.step)}
                aria-current={isCurrent ? 'step' : undefined}
                className="group flex items-center gap-2.5 text-left cursor-pointer"
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all',
                    isCurrent
                      ? 'bg-gradient-to-r from-forge to-forge-deep text-on-primary shadow-[0_4px_12px_rgba(48,67,230,0.4)]'
                      : isCompleted
                        ? 'bg-emerald-50 text-forge-bright border border-emerald-200'
                        : 'border border-slate-200 bg-slate-50 text-slate-500 group-hover:border-emerald-200 group-hover:text-forge'
                  )}
                >
                  {isCompleted && !isCurrent ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    item.step
                  )}
                </span>

                <div className="min-w-0">
                  <p
                    className={cn(
                      'whitespace-nowrap font-display text-xs font-semibold',
                      isCurrent ? 'text-ink' : 'text-slate-700'
                    )}
                  >
                    {item.title}
                  </p>
                  <p className="hidden whitespace-nowrap text-xs text-slate-400 sm:block">
                    {item.subtitle}
                  </p>
                </div>
              </button>

              {idx < STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className="mx-1 hidden h-px w-6 bg-slate-200 xl:block"
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Subtle completion progress bar */}
      <div className="mt-2 flex items-center gap-2.5">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-forge to-forge-bright transition-all duration-300"
            style={{ width: `${Math.max(progressPct, currentStep * 20)}%` }}
          />
        </div>
        <span className="text-xs font-medium text-slate-400">
          Step {currentStep} of 5
        </span>
      </div>
    </div>
  )
}
