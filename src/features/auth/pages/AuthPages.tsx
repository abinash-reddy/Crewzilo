import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  MailCheck,
  ShieldCheck,
} from 'lucide-react'
import { BrandLockup } from '@/components/landing/BrandMark'
import { brand, pageTitle } from '@/config/brand'
import { Button } from '@/components/ui/button'
import { AuthField } from '@/features/auth/components/AuthField'
import { AuthHost, type HostMood } from '@/features/auth/components/AuthHost'
import { PASSWORD_RULES } from '@/features/auth/passwordRules'
import { authApi } from '@/features/auth/api/authApi'
import { useAuthStore } from '@/features/auth/store/useAuthStore'
import type { DevMailPreview } from '@/features/auth/types/authTypes'
import { useSystemStatus } from '@/features/system/useSystemStatus'

const SPEECH: Record<HostMood, string> = {
  idle: 'Hello! Ready when you are.',
  watch: 'I’m following along.',
  hide: 'Not looking. Promise.',
  busy: 'One moment…',
  error: 'Hmm, that didn’t work.',
  happy: 'All done. Nice work!',
}

function AuthShell({
  title,
  subtitle,
  error,
  busy = false,
  done = false,
  children,
}: {
  title: string
  subtitle: string
  error?: string | null
  busy?: boolean
  done?: boolean
  children: ReactNode
}) {
  const [field, setField] = useState<{ secret: boolean; progress: number } | null>(null)
  const systemStatus = useSystemStatus()
  const apiStatus = systemStatus.services.find((s) => s.id === 'api')
  const backendDown = systemStatus.ready === false && apiStatus && !apiStatus.ok

  useEffect(() => {
    document.title = pageTitle(title)
  }, [title])

  // One listener for every form: which kind of field is active, and how far it is filled.
  const track = (target: EventTarget) => {
    if (target instanceof HTMLInputElement)
      setField({ secret: target.type === 'password', progress: Math.min(target.value.length / 28, 1) })
  }
  const mood: HostMood = done ? 'happy' : busy ? 'busy' : field ? (field.secret ? 'hide' : 'watch') : error ? 'error' : 'idle'
  const progress = field?.progress ?? 0

  return (
    <div className="grid min-h-screen bg-white font-body text-ink lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Link to="/home" aria-label={`${brand.name} home`} className="w-fit rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forge">
          <BrandLockup />
        </Link>
        <main className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[420px] animate-page-in">
            <div className="stage hero-panel mb-7 flex items-center gap-4 overflow-hidden rounded-2xl px-4 pt-3 lg:hidden">
              <AuthHost mood={mood} progress={progress} className="-mb-6 w-28 shrink-0" />
              <p className="font-brand text-lg font-bold leading-snug text-white">{SPEECH[mood]}</p>
            </div>
            <h1 className="font-brand text-[2.4rem] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">{title}</h1>
            <p className="mt-2.5 text-base leading-relaxed text-ink-soft">{subtitle}</p>
            {backendDown && systemStatus.problem && (
              <p role="status" className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
                <span>
                  <strong className="font-semibold">Backend status: {apiStatus.detail}.</strong>{' '}
                  {systemStatus.problem}
                </span>
              </p>
            )}
            {error && (
              <p role="alert" className="mt-6 flex items-start gap-2.5 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {error}
              </p>
            )}
            <div
              className="mt-7"
              onFocus={(e) => track(e.target)}
              onInput={(e) => track(e.target)}
              onBlur={() => setField(null)}
              onSubmit={() => setField(null)}
            >
              {children}
            </div>
          </div>
        </main>
        <p className="text-xs text-ink-soft">
          <Link to="/legal/privacy" className="hover:text-ink">Privacy</Link>
          <span aria-hidden className="mx-2 text-line">|</span>
          <Link to="/legal/terms" className="hover:text-ink">Terms</Link>
        </p>
      </div>

      <aside className="hidden p-3 lg:block" aria-label={`About ${brand.name}`}>
        <div className="stage auth-stage sticky top-3 flex h-[calc(100vh-1.5rem)] min-h-[560px] flex-col items-center overflow-hidden rounded-[28px]">
          <p className="relative z-10 max-w-[15ch] pt-[clamp(1.75rem,6vh,4rem)] text-center font-brand text-[clamp(2.1rem,3.3vw,3.4rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-white">
            {brand.tagline}
          </p>
          <div className="relative mt-auto flex w-full flex-col items-center">
            <div aria-hidden className="auth-floor" />
            <p aria-hidden key={mood} className="auth-speech relative z-10">{SPEECH[mood]}</p>
            <AuthHost mood={mood} progress={progress} className="z-10 mb-[5vh] w-[min(58vh,80%)]" />
          </div>
        </div>
      </aside>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, isLoading, error, clearError } = useAuthStore()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')

  const from = (location.state as { from?: { pathname?: string; search?: string } } | null)
    ?.from
  const fromState = from?.pathname
  // Keep the query string so deep links (e.g. invitation links) survive sign-in.
  const redirectTarget =
    fromState && fromState !== '/auth/signin' ? `${fromState}${from?.search ?? ''}` : '/app'

  useEffect(() => {
    clearError()
  }, [clearError])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await login(identifier, password)
      navigate(redirectTarget, { replace: true })
    } catch {
      // Error surfaced via store
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in with your email address or username."
      error={error}
      busy={isLoading}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          id="auth-email-or-username"
          label="Email or username"
          required
          value={identifier}
          onValue={setIdentifier}
          autoComplete="username"
          placeholder="you@company.com or username"
        />

        <AuthField
          id="auth-password"
          label="Password"
          type="password"
          required
          value={password}
          onValue={setPassword}
          autoComplete="current-password"
          aside={
            <Link to="/auth/forgot-password" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
              Forgot password?
            </Link>
          }
        />

        <Button type="submit" disabled={isLoading} className="h-12 w-full text-base">
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>

        <p className="pt-2 text-center text-sm text-ink-soft">
          Don&apos;t have an account?{' '}
          <Link to="/auth/signup" className="font-semibold text-forge hover:underline">
            Create one
          </Link>
        </p>
      </form>
    </AuthShell>
  )
}

function PasswordRules({ value }: { value: string }) {
  return (
    <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(value)
        return (
          <li key={rule.label} className={ok ? 'flex items-center gap-2 text-ink' : 'flex items-center gap-2 text-ink-soft'}>
            <span className={`flex h-4 w-4 items-center justify-center rounded-full transition-colors ${ok ? 'bg-ink text-white' : 'border border-ink-soft/50'}`}>
              {ok && <Check className="h-2.5 w-2.5" strokeWidth={4} aria-hidden />}
            </span>
            {rule.label}
            <span className="sr-only">{ok ? '(met)' : '(not met)'}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function RegisterPage() {
  const { register, isLoading, error, clearError } = useAuthStore()

  const [fullName, setFullName] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [localError, setLocalError] = useState('')
  const [preview, setPreview] = useState<DevMailPreview | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    clearError()
  }, [clearError])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError('')
    if (password !== passwordConfirmation) {
      setLocalError('Password confirmation does not match.')
      return
    }
    try {
      const res = await register({
        fullName,
        username,
        email,
        password,
        passwordConfirmation,
      })
      setPreview(res.devMailPreview)
      setDone(true)
    } catch {
      // Error surfaced via store
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Build, publish and run agents. Nothing is charged during the preview."
      error={localError || error}
      busy={isLoading}
      done={done}
    >
      {done ? (
        <div className="space-y-4 text-center">
          <MailCheck className="mx-auto h-10 w-10 text-forge-bright" />
          <h2 className="text-lg font-semibold text-ink">
            Account created
          </h2>
          <p className="text-sm leading-relaxed text-ink-soft">
            Your account has been created with the default <strong>Viewer</strong> role.
            Verify your email before signing in.
          </p>
          {preview && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-800">
              <p className="font-semibold">Local mail preview (not sent by email)</p>
              <p className="mt-1">{preview.note}</p>
              <Link
                to={preview.previewPath}
                className="mt-2 inline-block font-semibold text-forge underline"
              >
                Open verification link
              </Link>
            </div>
          )}
          <Link to="/auth/signin" className="block">
            <Button className="w-full">Go to sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AuthField
            id="auth-full-name"
            label="Full name"
            required
            value={fullName}
            onValue={setFullName}
            autoComplete="name"
          />

          <AuthField
            id="auth-username"
            label="Username"
            required
            value={username}
            onValue={setUsername}
            autoComplete="username"
          />

          <AuthField
            id="auth-email"
            label="Email"
            type="email"
            required
            value={email}
            onValue={setEmail}
            autoComplete="email"
          />

          <AuthField
            id="auth-password-2"
            label="Password"
            type="password"
            required
            value={password}
            onValue={setPassword}
            autoComplete="new-password"
            hint={<PasswordRules value={password} />}
          />

          <AuthField
            id="auth-confirm-password"
            label="Confirm password"
            type="password"
            required
            value={passwordConfirmation}
            onValue={setPasswordConfirmation}
            autoComplete="new-password"
          />

          <Button type="submit" disabled={isLoading} className="h-12 w-full text-base">
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating account…
              </>
            ) : (
              <>
                Create account
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <p className="pt-1 text-center text-sm text-ink-soft">
            Already have an account?{' '}
            <Link to="/auth/signin" className="font-semibold text-forge hover:underline">
              Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [preview, setPreview] = useState<DevMailPreview | null>(null)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await authApi.forgotPassword(email)
      setPreview(res.devMailPreview)
      setSubmitted(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="Enter your email address and we will prepare a single-use reset link."
      error={error}
      busy={loading}
      done={submitted}
    >
      {submitted ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-forge-bright" />
          <p className="text-sm leading-relaxed text-ink-soft">
            If an active account exists for <strong>{email}</strong>, password reset
            instructions have been prepared.
          </p>
          {preview && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-800">
              <p className="font-semibold">Local Dev Reset Preview</p>
              <Link
                to={preview.previewPath}
                className="mt-1 inline-block font-semibold text-forge underline"
              >
                Open Reset Password Link →
              </Link>
            </div>
          )}
          <Link to="/auth/signin" className="block">
            <Button variant="outline" className="h-12 w-full text-base">
              Back to Sign In
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <AuthField
            id="auth-email-2"
            label="Email"
            type="email"
            required
            value={email}
            onValue={setEmail}
            autoComplete="email"
            placeholder="you@company.com"
          />
          <Button type="submit" disabled={loading} className="h-12 w-full text-base">
            {loading ? 'Preparing...' : 'Send Reset Instructions'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const [token, setToken] = useState(params.get('token') ?? '')
  const [newPassword, setNewPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (newPassword !== passwordConfirmation) {
      setError('Password confirmation does not match.')
      return
    }
    setLoading(true)
    try {
      await authApi.resetPassword({ token, newPassword, passwordConfirmation })
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Changing your password signs you out everywhere else."
      error={error}
      busy={loading}
      done={done}
    >
      {done ? (
        <div className="space-y-4 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-forge-bright" />
          <p className="text-sm text-ink-soft">
            Your password has been updated and previous sessions were revoked.
          </p>
          <Link to="/auth/signin" className="block">
            <Button className="w-full">Sign in with your new password</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <AuthField
            id="auth-reset-token"
            label="Reset token"
            required
            value={token}
            onValue={setToken}
            placeholder="Paste reset token"
            className="font-mono"
          />
          <AuthField
            id="auth-new-password"
            label="New password"
            type="password"
            required
            value={newPassword}
            onValue={setNewPassword}
            autoComplete="new-password"
          />
          <AuthField
            id="auth-confirm-new-password"
            label="Confirm new password"
            type="password"
            required
            value={passwordConfirmation}
            onValue={setPasswordConfirmation}
            autoComplete="new-password"
          />
          <Button type="submit" disabled={loading} className="h-12 w-full text-base">
            {loading ? 'Updating...' : 'Reset Password'}
          </Button>
        </form>
      )}
    </AuthShell>
  )
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const setVerifiedUser = useAuthStore((s) => s.setVerifiedUser)

  const [token, setToken] = useState(params.get('token') ?? '')
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const initialToken = params.get('token')
    if (!initialToken) return
    setStatus('loading')
    authApi
      .verifyEmail(initialToken)
      .then((res) => {
        setVerifiedUser(res.user)
        setStatus('success')
        setMessage('Your email address is now verified.')
      })
      .catch((err) => {
        setStatus('error')
        setMessage(err instanceof Error ? err.message : 'Verification failed')
      })
  }, [params, setVerifiedUser])

  const handleManualVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setStatus('loading')
    try {
      const res = await authApi.verifyEmail(token)
      setVerifiedUser(res.user)
      setStatus('success')
      setMessage('Your email address is now verified.')
    } catch (err) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : 'Verification failed')
    }
  }

  return (
    <AuthShell
      title="Verify your email address"
      subtitle="Paste the single-use token from your verification link."
      error={status === 'error' ? message : null}
      busy={status === 'loading'}
      done={status === 'success'}
    >
      {status === 'loading' ? (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-forge" />
          Verifying token...
        </div>
      ) : status === 'success' ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-forge-bright" />
          <p className="text-sm font-medium text-slate-800">{message}</p>
          <Link to="/auth/signin" className="block">
            <Button className="w-full">Continue to sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleManualVerify} className="space-y-4">
          <AuthField
            id="auth-verification-token"
            label="Verification token"
            required
            value={token}
            onValue={setToken}
            placeholder="Paste verification token"
            className="font-mono"
          />
          <Button type="submit" className="h-12 w-full text-base">
            Verify Email
          </Button>
        </form>
      )}
    </AuthShell>
  )
}
