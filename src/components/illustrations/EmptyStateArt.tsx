/**
 * Small original empty-state drawing: an open tray with a dashed outline of
 * the thing that will appear there. Decorative only.
 */
export function EmptyStateArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 84" className={className} aria-hidden focusable="false">
      <rect x="30" y="10" width="60" height="38" rx="9" fill="none" stroke="var(--primary)" strokeOpacity="0.35" strokeWidth="2" strokeDasharray="5 5" />
      <rect x="42" y="22" width="28" height="5" rx="2.5" fill="var(--primary)" fillOpacity="0.25" />
      <rect x="42" y="32" width="18" height="4" rx="2" fill="var(--primary)" fillOpacity="0.15" />
      <path d="M12 50 H36 L42 60 H78 L84 50 H108 V70 Q108 76 102 76 H18 Q12 76 12 70 Z" fill="var(--primary-soft)" stroke="var(--primary)" strokeOpacity="0.5" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
