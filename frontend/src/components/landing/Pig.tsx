const TOP = 42, BOTTOM = 172                // τα όρια της κοιλιάς μέσα στο σχέδιο

/** Ο κουμπαράς ως απλό σχέδιο, για όπου δεν υπάρχουν τρισδιάστατα γραφικά. */
export function Pig({ amount, goal, happy }: { amount: number; goal: number; happy: boolean }) {
  const level = BOTTOM - (BOTTOM - TOP) * Math.min(1, amount / goal)
  return (
    <svg viewBox="0 -20 246 216" aria-hidden="true" className="pig" fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <defs><clipPath id="pig-belly"><ellipse cx="124" cy="107" rx="94" ry="66" /></clipPath></defs>
      <path d="M32 100c-20-4-26 12-14 18s18-12 4-14M74 160v32h24v-20M150 172v20h24v-34" />
      <g clipPath="url(#pig-belly)"><rect x="26" y="0" width="200" height="180" fill="var(--pig)" stroke="none" className="pig-fill" style={{ transform: `translateY(${level}px)` }} /></g>
      <ellipse cx="124" cy="107" rx="94" ry="66" />
      <path d="M160 52c2-20 16-28 32-28 0 18-2 32-14 44" fill="var(--pig)" />
      <path d="M106 42h36" strokeWidth="8" />
      <rect x="203" y="88" width="34" height="42" rx="15" fill="var(--pig)" />
      <path d={happy ? 'M172 88q9-11 18 0' : 'M181 84v4'} strokeWidth={happy ? 5 : 9} />
    </svg>
  )
}
