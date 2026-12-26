export function CricketAnimation() {
  return (
    <div
      aria-hidden="true"
      className="hidden sm:flex items-center select-none pointer-events-none shrink-0"
      title="Live cricket broadcast visual"
    >
      <svg
        width="138"
        height="46"
        viewBox="0 0 138 46"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="overflow-visible"
      >
        {/* Subtle stadium arc & pitch strip */}
        <path
          d="M6 38 Q69 4 132 38"
          stroke="var(--border)"
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.7"
        />
        <rect x="10" y="37" width="84" height="4" rx="2" fill="var(--primary)" opacity="0.28" />
        <line x1="16" y1="36" x2="16" y2="28" stroke="var(--muted)" strokeWidth="1.2" />
        <line x1="86" y1="36" x2="86" y2="27" stroke="var(--muted)" strokeWidth="1.2" />
        <line x1="88" y1="36" x2="88" y2="27" stroke="var(--muted)" strokeWidth="1.2" />

        {/* Stylized bowler */}
        <circle cx="18" cy="18" r="3" fill="var(--muted)" />
        <path d="M18 21 L18 32 M18 32 L14 38 M18 32 L22 38" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
        <g className="kb-arm-anim">
          <line x1="18" y1="24" x2="23" y2="16" stroke="var(--primary)" strokeWidth="1.8" strokeLinecap="round" />
        </g>

        {/* Stylized batsman */}
        <circle cx="77" cy="17" r="3.2" fill="var(--text)" />
        <path d="M77 20.5 L77 31.5 M77 31.5 L72 38 M77 31.5 L82 38" stroke="var(--text)" strokeWidth="2" strokeLinecap="round" />
        <g className="kb-bat-anim">
          <line x1="76" y1="24" x2="76" y2="31" stroke="var(--gold)" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="74.4" y="30" width="3.2" height="9" rx="1" fill="var(--gold)" />
        </g>

        {/* Contact burst */}
        <circle className="kb-spark-anim" cx="78" cy="34" r="5" fill="none" stroke="var(--gold)" strokeWidth="1.4" />

        {/* Animated cricket ball */}
        <g className="kb-ball-anim">
          <circle cx="19" cy="24" r="2.7" fill="var(--live)" />
          <path d="M17.2 23.2 Q19 24.5 20.8 23.2" stroke="#FFFFFF" strokeWidth="0.7" fill="none" />
        </g>

        {/* Boundary flag */}
        <line x1="126" y1="38" x2="126" y2="20" stroke="var(--muted)" strokeWidth="1.2" />
        <path d="M126 20 L134 23 L126 26 Z" fill="var(--primary)" />
      </svg>
    </div>
  );
}
