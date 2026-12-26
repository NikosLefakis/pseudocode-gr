const GOAL = 100
const TOP = 42, BOTTOM = 172                // τα όρια της κοιλιάς μέσα στο σχέδιο

/** Ο κουμπαράς του προγράμματος: γεμίζει όσο μεγαλώνει το ποσό και πέφτει κέρμα σε κάθε πρόσθεση. */
export function Pig({ amount, coin, happy, className = '' }: { amount: number; coin?: number; happy?: boolean; className?: string }) {
  const level = BOTTOM - (BOTTOM - TOP) * Math.min(1, amount / GOAL)
  return (
    <svg viewBox="0 -70 260 270" aria-hidden="true" className={`pig ${happy ? 'pig-happy' : ''} ${className}`}>
      <defs><clipPath id="pig-belly"><ellipse cx="124" cy="107" rx="94" ry="66" /></clipPath></defs>
      {coin !== undefined && (
        <g key={coin} className="pig-coin">
          <circle cx="124" cy="0" r="21" fill="var(--str)" /><circle cx="124" cy="0" r="15" fill="none" stroke="var(--edit)" strokeWidth="2" />
          <text x="124" y="6" textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--edit)">40</text>
        </g>
      )}
      <g key={`body${coin}`} className={coin === undefined ? '' : 'pig-body'} strokeLinecap="round" strokeLinejoin="round">
        <path d="M32 100c-20-4-26 12-14 18s18-12 4-14" fill="none" stroke="var(--op)" strokeWidth="5" />
        <path d="M74 160v32h24v-20M150 172v20h24v-34" fill="var(--pig)" stroke="var(--op)" strokeWidth="5" />
        <ellipse cx="124" cy="107" rx="94" ry="66" fill="var(--pig)" />
        <g clipPath="url(#pig-belly)"><rect x="26" y="0" width="200" height="180" fill="var(--op)" className="pig-fill" style={{ transform: `translateY(${level}px)` }} /></g>
        <ellipse cx="124" cy="107" rx="94" ry="66" fill="none" stroke="var(--op)" strokeWidth="5" />
        <path d="M160 52c2-20 16-28 32-28 0 18-2 32-14 44" fill="var(--pig)" stroke="var(--op)" strokeWidth="5" />
        <path d="M104 41h40" stroke="var(--edit)" strokeWidth="8" />
        <rect x="203" y="88" width="34" height="42" rx="15" fill="var(--pig)" stroke="var(--op)" strokeWidth="5" />
        <path d="M216 104v9M226 104v9" stroke="var(--op)" strokeWidth="5" />
        {happy
          ? <path d="M172 88q9-11 18 0" fill="none" stroke="var(--edit)" strokeWidth="6" />
          : <circle cx="181" cy="86" r="6.500" fill="var(--ink)" stroke="var(--edit)" strokeWidth="3" className="pig-eye" />}
      </g>
    </svg>
  )
}
