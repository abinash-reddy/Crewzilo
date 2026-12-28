import { Globe } from 'lucide-react'
import { TOP_USAGE_LOCATIONS } from '@/features/analytics/data/mockAnalyticsData'

export function UsageLocations() {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/85 bg-white p-5 shadow-card">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-display text-base font-bold text-ink">
            <Globe className="h-4 w-4 text-forge" />
            Top Usage Locations
          </span>
          <span className="text-xs font-medium text-slate-400">
            Demo only
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {TOP_USAGE_LOCATIONS.map((loc) => (
            <div key={loc.country} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  {loc.country}
                </span>
                <span className="font-semibold text-ink">
                  {loc.percentage}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${loc.percentage}%`,
                    backgroundColor: loc.color,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-400">
        Illustrative geographic distribution, not verified user geolocation.
      </p>
    </div>
  )
}
