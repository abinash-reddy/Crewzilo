import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActiveSessionsTable } from '@/features/settings/components/ActiveSessionsTable'
import { TwoFactorCard } from '@/features/settings/components/TwoFactorCard'
import { useSettingsStore } from '@/features/settings/store/useSettingsStore'

interface SecurityOverviewProps {
  onOpenPasswordModal: () => void
  onFeedback: (msg: string) => void
}

export function SecurityOverview({
  onOpenPasswordModal,
  onFeedback,
}: SecurityOverviewProps) {
  const { security, apiKeys, toggleTwoFactor, terminateSession } = useSettingsStore()

  const activeKeyCount = apiKeys.filter((k) => k.status === 'Active').length

  const checklist = [
    {
      label: 'Password Protection',
      status: security.lastPasswordChangeLabel,
      ok: true,
    },
    {
      label: 'Two-Factor Authentication',
      status: security.twoFactorEnabled ? 'Enabled (Demo)' : 'Disabled (Demo)',
      ok: security.twoFactorEnabled,
    },
    {
      label: 'Active Sessions',
      status: `${security.sessions.length} simulated sessions`,
      ok: true,
    },
    {
      label: 'Login Activity Monitoring',
      status: `${security.loginEvents.length} recent demo events`,
      ok: true,
    },
    {
      label: 'API Access',
      status: `${activeKeyCount} active demo keys`,
      ok: true,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Top Checklist & Password */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-forge" />
              <h2 className="font-display text-base font-bold text-ink">
                Account Security Overview (Demo)
              </h2>
            </div>
            <Link
              to="/app/settings"
              className="inline-flex items-center gap-1 text-xs font-semibold text-forge hover:underline"
            >
              <Shield className="h-3.5 w-3.5" />
              Security Center →
            </Link>
          </div>

          <div className="mt-4 space-y-2.5">
            {checklist.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between rounded-xl border border-line bg-bg px-3.5 py-2.5 text-xs"
              >
                <span className="flex items-center gap-2 font-semibold text-ink">
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-forge-bright" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  )}
                  {item.label}
                </span>
                <span className="text-slate-500">{item.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-line bg-white p-5 shadow-xs lg:col-span-5">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-forge" />
              <h3 className="font-display text-base font-bold text-ink">
                Password Protection
              </h3>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
              {security.lastPasswordChangeLabel}. Password updates are simulated in the UI
              and never stored in localStorage.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-bg p-3.5">
            <span className="flex items-center gap-2 text-xs font-semibold text-ink">
              <KeyRound className="h-4 w-4 text-forge" />
              Demo Password Strength: Strong
            </span>
            <Button
              type="button"
              onClick={onOpenPasswordModal}
              className="h-8 rounded-lg bg-forge px-3 text-xs font-semibold text-on-primary hover:bg-forge-deep"
            >
              Change Password
            </Button>
          </div>
        </div>
      </div>

      {/* Two-Factor Authentication */}
      <TwoFactorCard
        enabled={security.twoFactorEnabled}
        onToggle={toggleTwoFactor}
        onFeedback={onFeedback}
      />

      {/* Active Sessions */}
      <ActiveSessionsTable
        sessions={security.sessions}
        onTerminate={terminateSession}
        onFeedback={onFeedback}
      />

      {/* Login Activity */}
      <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
        <h3 className="font-display text-base font-bold text-ink">
          Recent Login Activity (Fictional Demo)
        </h3>
        <p className="text-xs text-slate-500">
          Illustrative sign-in history. Does not represent live authentication logs.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-b border-line text-slate-500">
                <th className="pb-2.5 font-semibold">Timestamp</th>
                <th className="pb-2.5 font-semibold">Device</th>
                <th className="pb-2.5 font-semibold">Location</th>
                <th className="pb-2.5 font-semibold">IP (Demo)</th>
                <th className="pb-2.5 text-right font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {security.loginEvents.map((ev) => (
                <tr key={ev.id} className="hover:bg-bg">
                  <td className="py-3 font-medium text-ink">{ev.timestamp}</td>
                  <td className="py-3 text-slate-600">{ev.device}</td>
                  <td className="py-3 text-slate-600">{ev.location}</td>
                  <td className="py-3 font-mono text-xs text-slate-500">
                    {ev.ipPlaceholder}
                  </td>
                  <td className="py-3 text-right">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        ev.status === 'Success'
                          ? 'bg-emerald-50 text-forge-bright'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {ev.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
