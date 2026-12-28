import { useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'

interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  id: string
  label: string
  value: string
  onValue: (value: string) => void
  /** Shown beside the label, e.g. a "Forgot password?" link. */
  aside?: ReactNode
  hint?: ReactNode
}

/** One labelled input of the account forms. Passwords get a show/hide button. */
export function AuthField({ id, label, value, onValue, aside, hint, type = 'text', className, ...rest }: AuthFieldProps) {
  const [shown, setShown] = useState(false)
  const secret = type === 'password'
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
        {aside}
      </div>
      <div className="relative mt-1.5">
        <input
          {...rest}
          id={id}
          type={secret && shown ? 'text' : type}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={cn(
            'h-12 w-full rounded-xl border border-line bg-white px-4 text-base text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-soft/70 hover:border-ink-soft/50 focus:border-ink focus:ring-4 focus:ring-gold/30',
            secret && 'pr-12',
            className
          )}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={shown}
            className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-ink"
          >
            {shown ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>
      {hint && <div id={`${id}-hint`}>{hint}</div>}
    </div>
  )
}
