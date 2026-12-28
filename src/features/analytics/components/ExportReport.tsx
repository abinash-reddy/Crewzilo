import { useState } from 'react'
import { Download, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AGENT_PERFORMANCE_DATA,
  KPI_BY_RANGE,
} from '@/features/analytics/data/mockAnalyticsData'
import type { AnalyticsDateRange } from '@/features/analytics/types/analyticsTypes'
import { buildAnalyticsCsvReport } from '@/features/analytics/utils/analyticsUtils'
import { downloadCsvFile } from '@/features/revenue/utils/revenueCalculations'

interface ExportReportProps {
  open: boolean
  dateRange: AnalyticsDateRange
  onClose: () => void
  onExported: () => void
}

export function ExportReport({
  open,
  dateRange,
  onClose,
  onExported,
}: ExportReportProps) {
  const [sections, setSections] = useState({
    summary: true,
    agents: true,
    modelUsage: true,
    costRevenue: true,
  })

  if (!open) return null

  const kpi = KPI_BY_RANGE[dateRange]

  const handleDownload = () => {
    const csv = buildAnalyticsCsvReport({
      dateRange,
      totalExecutionsK: kpi.totalExecutionsK,
      activeUsersK: kpi.activeUsersK,
      successRatePct: kpi.successRatePct,
      totalCostAda: kpi.totalCostAda,
      avgResponseSec: kpi.avgResponseSec,
      agents: AGENT_PERFORMANCE_DATA,
      includeSections: sections,
    })
    downloadCsvFile(`agentforge-analytics-demo-${dateRange}.csv`, csv)
    onExported()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Export Analytics Report"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="font-display text-base font-bold text-ink">
            Export Analytics Report (Demo CSV)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-600">
          Select demonstration sections to include in your CSV export:
        </p>

        <div className="mt-3 space-y-2 text-xs">
          {[
            { key: 'summary' as const, label: 'Summary KPI Metrics' },
            { key: 'agents' as const, label: 'Agent Performance Table' },
            { key: 'modelUsage' as const, label: 'Model & Token Usage' },
            { key: 'costRevenue' as const, label: 'Cost & Revenue Analysis' },
          ].map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200/80 px-3 py-2 hover:bg-slate-50"
            >
              <input
                type="checkbox"
                checked={sections[item.key]}
                onChange={() =>
                  setSections((prev) => ({
                    ...prev,
                    [item.key]: !prev[item.key],
                  }))
                }
                className="h-4 w-4 accent-forge"
              />
              <span className="font-medium text-ink">{item.label}</span>
            </label>
          ))}
        </div>

        <p className="mt-3 text-xs text-slate-400">
          Demonstration data only — not a live financial or production report.
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleDownload}
            className="bg-gradient-to-r from-forge to-forge-deep"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </Button>
        </div>
      </div>
    </div>
  )
}
