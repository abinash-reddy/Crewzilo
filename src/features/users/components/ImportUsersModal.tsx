import { useState } from 'react'
import { Upload, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useUserManagementStore } from '@/features/users/store/useUserManagementStore'
import type { UserAccountType } from '@/features/users/types/userManagementTypes'

interface ImportUsersModalProps {
  open: boolean
  onClose: () => void
  onImported: (msg: string) => void
}

interface ParsedCsvRow {
  name: string
  email: string
  accountType: UserAccountType
  role: string
  valid: boolean
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ImportUsersModal({
  open,
  onClose,
  onImported,
}: ImportUsersModalProps) {
  const importUsers = useUserManagementStore((s) => s.importUsers)
  const [parsedRows, setParsedRows] = useState<ParsedCsvRow[]>([])

  if (!open) return null

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result ?? '')
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
      const dataLines = lines[0]?.toLowerCase().includes('email')
        ? lines.slice(1)
        : lines

      const rows: ParsedCsvRow[] = dataLines.map((line) => {
        const [rawName = '', rawEmail = '', rawType = 'Free', rawRole = 'Viewer'] =
          line.split(',').map((s) => s.trim().replace(/^"|"$/g, ''))
        const valid = Boolean(rawName) && EMAIL_RE.test(rawEmail)
        const accountType: UserAccountType =
          rawType === 'Paid' || rawType === 'Team' || rawType === 'Enterprise'
            ? rawType
            : 'Free'
        return {
          name: rawName,
          email: rawEmail,
          accountType,
          role: rawRole || 'Viewer',
          valid,
        }
      })
      setParsedRows(rows)
    }
    reader.readAsText(file)
  }

  const validRows = parsedRows.filter((r) => r.valid)
  const invalidCount = parsedRows.length - validRows.length

  const handleConfirm = () => {
    if (validRows.length === 0) return
    importUsers(validRows)
    onImported(
      `Imported ${validRows.length} demo user(s) locally (${invalidCount} invalid skipped).`
    )
    setParsedRows([])
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Import Demo Users CSV"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-forge">
              <Upload className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-ink">
                Import Users (Browser-Side CSV Demo)
              </h3>
              <p className="text-xs text-slate-500">
                Format: Name, Email, AccountType, Role (no server upload)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFile}
            aria-label="Upload CSV file"
            className="block w-full rounded-xl border border-slate-200 p-2 text-xs"
          />

          {parsedRows.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200/80 p-3">
              <p className="mb-2 font-semibold text-ink">
                Preview: {validRows.length} valid, {invalidCount} invalid
              </p>
              <div className="space-y-1.5">
                {parsedRows.map((r, i) => (
                  <div
                    key={i}
                    className={`flex justify-between rounded-lg px-2.5 py-1.5 ${
                      r.valid
                        ? 'bg-emerald-50 text-forge'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    <span>
                      {r.name || '(Missing name)'} ·{' '}
                      {r.email || '(Missing email)'}
                    </span>
                    <span className="font-semibold">
                      {r.valid ? 'Valid' : 'Invalid'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-9 rounded-xl text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={validRows.length === 0}
              onClick={handleConfirm}
              className="h-9 rounded-xl bg-forge px-4 text-xs font-semibold text-on-primary disabled:opacity-50 cursor-pointer"
            >
              Confirm Demo Import
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
