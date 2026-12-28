import { useState } from 'react'
import { Check, FolderOpen, Pencil, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePlaygroundStore } from '@/features/playground/store/usePlaygroundStore'

interface SessionManagerProps {
  open: boolean
  onClose: () => void
}

export function SessionManager({ open, onClose }: SessionManagerProps) {
  const savedSessions = usePlaygroundStore((s) => s.savedSessions)
  const saveCurrentSession = usePlaygroundStore((s) => s.saveCurrentSession)
  const loadSession = usePlaygroundStore((s) => s.loadSession)
  const renameSession = usePlaygroundStore((s) => s.renameSession)
  const deleteSession = usePlaygroundStore((s) => s.deleteSession)

  const [newSessionName, setNewSessionName] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingText, setEditingText] = useState('')

  if (!open) return null

  const handleSaveNew = () => {
    saveCurrentSession(newSessionName)
    setNewSessionName('')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Playground Sessions"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-forge" />
            <h3 className="font-display text-base font-bold text-ink">
              Saved Playground Sessions
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session manager"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Save Current */}
        <div className="mt-4 flex gap-2">
          <input
            type="text"
            value={newSessionName}
            onChange={(e) => setNewSessionName(e.target.value)}
            placeholder="Session name (optional)..."
            className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-forge"
          />
          <Button size="sm" onClick={handleSaveNew} className="h-9 text-xs">
            Save Current
          </Button>
        </div>

        {/* Saved List */}
        <div className="mt-4 max-h-64 space-y-2 overflow-y-auto">
          {savedSessions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
              No saved sessions yet. Click “Save Current” to store this
              conversation locally.
            </p>
          ) : (
            savedSessions.map((sess) => {
              const isEditing = editingId === sess.id
              return (
                <div
                  key={sess.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                >
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="h-7 min-w-0 flex-1 rounded-lg border border-emerald-300 bg-white px-2 text-xs outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            renameSession(sess.id, editingText)
                            setEditingId(null)
                          }}
                          aria-label="Confirm rename"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-forge-bright text-on-primary cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="truncate font-display text-xs font-semibold text-ink">
                          {sess.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {sess.modelName} · {sess.messages.length} messages ·{' '}
                          {sess.updatedAt}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        loadSession(sess.id)
                        onClose()
                      }}
                      className="h-7 px-2.5 text-xs"
                    >
                      Load
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(sess.id)
                        setEditingText(sess.name)
                      }}
                      aria-label={`Rename ${sess.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-forge cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSession(sess.id)}
                      aria-label={`Delete ${sess.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
