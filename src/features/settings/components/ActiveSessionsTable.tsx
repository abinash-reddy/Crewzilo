import { useState } from 'react'
import { Laptop, LogOut, Smartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { DemoSession } from '@/features/settings/types/settingsTypes'

interface ActiveSessionsTableProps {
  sessions: DemoSession[]
  onTerminate: (id: string) => void
  onFeedback: (msg: string) => void
}

export function ActiveSessionsTable({
  sessions,
  onTerminate,
  onFeedback,
}: ActiveSessionsTableProps) {
  const [confirmSession, setConfirmSession] = useState<DemoSession | null>(null)

  return (
    <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-bold text-ink">
            Active Sessions (Fictional Demo)
          </h3>
          <p className="text-xs text-slate-500">
            Simulated browser sessions. Terminating removes the row from local demo state.
          </p>
        </div>
        <span className="rounded-full bg-bg px-2.5 py-1 text-xs font-semibold text-slate-600">
          {sessions.length} Active
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[540px] text-left text-xs">
          <thead>
            <tr className="border-b border-line text-slate-500">
              <th className="pb-2.5 font-semibold">Device</th>
              <th className="pb-2.5 font-semibold">Browser</th>
              <th className="pb-2.5 font-semibold">Approx. Location</th>
              <th className="pb-2.5 font-semibold">Last Active</th>
              <th className="pb-2.5 text-right font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {sessions.map((session) => (
              <tr key={session.id} className="hover:bg-bg">
                <td className="py-3 font-semibold text-ink">
                  <span className="inline-flex items-center gap-2">
                    {session.device.includes('Pixel') ? (
                      <Smartphone className="h-3.5 w-3.5 text-forge" />
                    ) : (
                      <Laptop className="h-3.5 w-3.5 text-forge" />
                    )}
                    {session.device}
                    {session.isCurrent && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-forge-bright">
                        Current Session
                      </span>
                    )}
                  </span>
                </td>
                <td className="py-3 text-slate-600">{session.browser}</td>
                <td className="py-3 text-slate-600">{session.location}</td>
                <td className="py-3 text-slate-500">{session.lastActive}</td>
                <td className="py-3 text-right">
                  {session.isCurrent ? (
                    <span className="text-xs text-slate-400">Active</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSession(session)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-100"
                    >
                      <LogOut className="h-3 w-3" />
                      Terminate
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {confirmSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-xl">
            <h4 className="font-display text-base font-bold text-ink">
              Terminate Simulated Session?
            </h4>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Remove <span className="font-semibold">{confirmSession.device}</span> (
              {confirmSession.browser}) from your demo active sessions list?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmSession(null)}
                className="h-9 rounded-xl border-line text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={() => {
                  onTerminate(confirmSession.id)
                  onFeedback(`Terminated simulated session on ${confirmSession.device}.`)
                  setConfirmSession(null)
                }}
                className="h-9 rounded-xl bg-red-600 text-xs text-white hover:bg-red-700"
              >
                Terminate Session
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
