/**
 * Original illustration: a request travels through an agent, which calls a
 * tool and returns a result. Pure SVG, self-hosted, no external assets.
 * The dashed connectors animate with CSS (`flow-dash`) and stop under
 * prefers-reduced-motion via the global rule in index.css.
 */
export function AgentFlowArt({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 226"
      className={className}
      role="img"
      aria-label="Diagram: a request goes to an agent, the agent calls a tool, and a result comes back"
    >
      <defs>
        <linearGradient id="afa-card" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      {/* Connectors */}
      <g fill="none" stroke="#A9B8FF" strokeWidth="2" strokeLinecap="round">
        <path className="flow-dash" d="M118 70 H168" strokeDasharray="6 6" />
        <path className="flow-dash" d="M270 96 V120 Q270 128 278 128 H338 Q346 128 346 136 V146" strokeDasharray="6 6" style={{ animationDelay: '0.4s' }} />
        <path className="flow-dash" d="M296 168 H192" strokeDasharray="6 6" style={{ animationDelay: '0.8s' }} />
      </g>

      {/* Request */}
      <g>
        <rect x="14" y="44" width="104" height="52" rx="14" fill="url(#afa-card)" stroke="#ffffff" strokeOpacity="0.22" />
        <rect x="28" y="60" width="56" height="6" rx="3" fill="#ffffff" fillOpacity="0.8" />
        <rect x="28" y="74" width="40" height="6" rx="3" fill="#ffffff" fillOpacity="0.4" />
        <text x="66" y="118" textAnchor="middle" fontSize="12" fill="#ffffff" fillOpacity="0.7" fontFamily="inherit">Request</text>
      </g>

      {/* Agent */}
      <g>
        <rect x="168" y="36" width="124" height="60" rx="16" fill="#ffffff" />
        <circle cx="196" cy="66" r="13" fill="var(--primary)" />
        <circle cx="191.5" cy="64" r="2.2" fill="#ffffff" />
        <circle cx="200.5" cy="64" r="2.2" fill="#ffffff" />
        <path d="M191 70 Q196 73.5 201 70" stroke="#ffffff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <rect x="218" y="56" width="58" height="7" rx="3.5" fill="var(--primary)" />
        <rect x="218" y="70" width="38" height="6" rx="3" fill="var(--primary)" fillOpacity="0.35" />
        <text x="230" y="22" textAnchor="middle" fontSize="12" fill="#ffffff" fillOpacity="0.7" fontFamily="inherit">Agent</text>
      </g>

      {/* Tool */}
      <g>
        <rect x="296" y="146" width="100" height="44" rx="12" fill="url(#afa-card)" stroke="#ffffff" strokeOpacity="0.22" />
        <rect x="310" y="158" width="20" height="20" rx="5" fill="#A9B8FF" />
        <path d="M315 168 H325 M320 163 V173" stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" />
        <rect x="338" y="160" width="44" height="6" rx="3" fill="#ffffff" fillOpacity="0.7" />
        <rect x="338" y="171" width="30" height="5" rx="2.5" fill="#ffffff" fillOpacity="0.35" />
        <text x="346" y="210" textAnchor="middle" fontSize="12" fill="#ffffff" fillOpacity="0.7" fontFamily="inherit">Tool</text>
      </g>

      {/* Result */}
      <g>
        <rect x="60" y="148" width="132" height="40" rx="12" fill="#A9B8FF" fillOpacity="0.18" stroke="#A9B8FF" strokeOpacity="0.6" />
        <circle cx="80" cy="168" r="8" fill="#A9B8FF" />
        <path d="M76.5 168 L79 170.5 L83.5 165.5" stroke="var(--primary)" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="96" y="162" width="64" height="6" rx="3" fill="#ffffff" fillOpacity="0.75" />
        <rect x="96" y="172" width="40" height="5" rx="2.5" fill="#ffffff" fillOpacity="0.35" />
        <text x="126" y="210" textAnchor="middle" fontSize="12" fill="#ffffff" fillOpacity="0.7" fontFamily="inherit">Result</text>
      </g>
    </svg>
  )
}
