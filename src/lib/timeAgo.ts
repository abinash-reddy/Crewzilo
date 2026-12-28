const FORMAT = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

/** "3 hours ago"; a plain date once it is more than a month old. */
export function timeAgo(iso: string, now = Date.now()): string {
  const then = Date.parse(iso)
  if (Number.isNaN(then)) return '—'
  const diff = then - now
  if (diff < -30 * 86_400_000) return new Date(then).toLocaleDateString(undefined, { dateStyle: 'medium' })
  for (const [unit, ms] of UNITS) if (Math.abs(diff) >= ms) return FORMAT.format(Math.round(diff / ms), unit)
  return 'just now'
}
