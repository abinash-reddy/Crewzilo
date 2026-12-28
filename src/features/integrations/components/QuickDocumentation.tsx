import { useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  ChevronRight,
  FileText,
  Gauge,
  Shield,
  Webhook,
  X,
  Zap,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { QUICK_DOCS_TOPICS } from '@/features/integrations/data/mockAPIData'

const DOC_ICONS = [FileText, Shield, Gauge, AlertTriangle, Zap, Webhook]

export function QuickDocumentation() {
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null)
  const activeTopic = QUICK_DOCS_TOPICS.find((t) => t.id === selectedDocId)

  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center gap-2 pb-3">
          <BookOpen className="h-4 w-4 text-forge" />
          <h2 className="font-display text-sm font-bold text-ink">
            Quick Documentation
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {QUICK_DOCS_TOPICS.map((topic, idx) => {
            const Icon = DOC_ICONS[idx] ?? FileText
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => setSelectedDocId(topic.id)}
                className="flex w-full items-center justify-between gap-2 py-2.5 text-left text-xs font-medium text-ink transition-colors hover:text-forge cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="h-3.5 w-3.5 text-forge" />
                  {topic.title}
                </span>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              </button>
            )
          })}
        </div>
      </div>

      <Button
        type="button"
        onClick={() => setSelectedDocId('overview')}
        className="mt-4 w-full bg-gradient-to-r from-forge to-forge-deep text-xs font-semibold"
      >
        View Full Docs
      </Button>

      {/* In-App Documentation Modal */}
      {activeTopic && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activeTopic.title}
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-bold text-ink">
                {activeTopic.title} (Preview Spec)
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDocId(null)}
                aria-label="Close documentation"
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              {activeTopic.summary}
            </p>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-200">
              <code>{activeTopic.example}</code>
            </pre>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedDocId(null)}
              className="mt-4 w-full"
            >
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
