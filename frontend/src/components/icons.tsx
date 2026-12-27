const outline = {
  viewBox: '0 0 22 22', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
} as const
const solid = { viewBox: '0 0 14 14', fill: 'currentColor', 'aria-hidden': true } as const

export const Icon = {
  files:   <svg {...outline} className="h-[22px] w-[22px]"><path d="M3 5.500h6l2 2.500h8v9.500H3z"/></svg>,
  search:  <svg {...outline} className="h-[22px] w-[22px]"><circle cx="9.500" cy="9.500" r="5.500"/><path d="M13.800 13.800L19 19"/></svg>,
  steps:   <svg {...outline} className="h-[22px] w-[22px]"><path d="M4 4.500h7M4 11h4M4 17.500h7M13 7.500l5.500 3.500-5.500 3.500z"/></svg>,
  help:    <svg {...outline} className="h-[22px] w-[22px]"><path d="M11 5.500C9 4 6 3.800 3 4.300v12.500c3-.5 6-.3 8 1.200 2-1.500 5-1.700 8-1.200V4.300c-3-.5-6-.3-8 1.200zM11 5.500V18"/></svg>,
  colors:  <svg {...outline} className="h-[22px] w-[22px]"><path d="M11 3c3.400 3.800 5.200 6.600 5.200 9.200a5.200 5.200 0 0 1-10.400 0C5.800 9.600 7.600 6.800 11 3z"/><path d="M8.600 12.700a2.500 2.500 0 0 0 2.200 2.400"/></svg>,
  code:    <svg {...outline} className="h-[22px] w-[22px]"><path d="M7.500 6L3 11l4.500 5M14.500 6L19 11l-4.500 5"/></svg>,
  output:  <svg {...outline} className="h-[22px] w-[22px]"><path d="M4 6l5 5-5 5M11 16.500h7"/></svg>,
  task:    <svg {...outline} className="h-[22px] w-[22px]"><path d="M5 3.500h12v15H5zM8.500 8h5M8.500 11.500h5"/></svg>,
  person:  <svg {...outline} className="h-[18px] w-[18px]"><circle cx="11" cy="7.500" r="4"/><path d="M3.500 19a7.500 7.500 0 0 1 15 0"/></svg>,
  progress: <svg {...outline} className="h-[18px] w-[18px]"><path d="M4 18.500v-6M11 18.500v-15M18 18.500v-10"/></svg>,
  lock:    <svg {...outline} className="h-[18px] w-[18px]"><path d="M4.500 10h13v8.500h-13zM7.500 10V7a3.500 3.500 0 0 1 7 0v3"/></svg>,
  data:    <svg {...outline} className="h-[18px] w-[18px]"><ellipse cx="11" cy="5.500" rx="7" ry="2.500"/><path d="M4 5.500v11c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500v-11M4 11c0 1.400 3.100 2.500 7 2.500s7-1.100 7-2.500"/></svg>,
  copy:    <svg {...outline} className="h-4 w-4"><path d="M8 8h10v10H8zM14 8V4H4v10h4"/></svg>,
  reset:   <svg {...outline} className="h-4 w-4"><path d="M4 11a7 7 0 1 0 2.300-5.200M4 3.500v4h4"/></svg>,
  indent:  <svg {...outline} className="h-4 w-4"><path d="M3 4h16M9 9h10M9 13h10M3 18h16M3 8.500l3 2.500-3 2.500"/></svg>,
  upper:   <svg {...outline} className="h-4 w-4"><path d="M3 18L9.500 4 16 18M5.300 13h8.400M19 18V9M16.500 11.500L19 9l2.500 2.500"/></svg>,
  close:   <svg {...outline} viewBox="0 0 10 10" className="h-2.5 w-2.5"><path d="M1.500 1.500l7 7M8.500 1.500l-7 7"/></svg>,
  chevron: <svg {...outline} viewBox="0 0 10 10" strokeWidth={1.8} className="h-2.5 w-2.5 shrink-0"><path d="M3 1l4 4-4 4"/></svg>,
  run:     <svg {...solid} className="h-3.5 w-3.5"><path d="M2.500 1.200v11.600L12 7z"/></svg>,
  runBig:  <svg {...solid} className="h-[22px] w-[22px]"><path d="M2.500 1.200v11.600L12 7z"/></svg>,
  stop:    <svg {...solid} className="h-3 w-3"><path d="M1 1h12v12H1z"/></svg>,
  pause:    <svg {...solid} className="h-3.5 w-3.5"><path d="M2.500 1.500h3v11h-3zM8.500 1.500h3v11h-3z"/></svg>,
  check:    <svg {...outline} viewBox="0 0 16 16" strokeWidth={2.4} className="h-1/2 w-1/2"><path d="M3 8.500l3.500 3.500L13 4.500"/></svg>,
  download: <svg {...outline} strokeWidth={2.2} className="h-6 w-6 shrink-0"><path d="M11 3v11M6 9.500l5 5 5-5M4 18.500h14"/></svg>,
  step:    <svg {...outline} viewBox="0 0 16 16" strokeWidth={1.8} className="h-4 w-4"><path d="M2 8a6 5 0 0 1 11.500-1.500M13.800 2.500v4.200H9.600"/><circle cx="8" cy="13" r="1.400" fill="currentColor" stroke="none"/></svg>,
}

export const Logo = () => (
  <span className="block h-8 w-8 shrink-0 rounded-lg" style={{ background: 'linear-gradient(135deg, #1d4ed8, #4f46e5)' }} aria-hidden="true">
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-8 w-8">
              <defs>
                <linearGradient id="psi-fg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff"/>
                  <stop offset="100%" stopColor="#bfdbfe"/>
                </linearGradient>
              </defs>
              {/* Ψ stem */}
              <rect x="16" y="20" width="4" height="10" rx="1.5" fill="url(#psi-fg)"/>
              {/* Left arm */}
              <path d="M8 10 Q8 22 15 23" stroke="url(#psi-fg)" strokeWidth="3.5" strokeLinecap="round" fill="none"/>
              {/* Right arm */}
              <path d="M28 10 Q28 22 21 23" stroke="url(#psi-fg)" strokeWidth="3.5" strokeLinecap="round" fill="none"/>
              {/* Top crossbar */}
              <rect x="6" y="8" width="24" height="3.5" rx="1.75" fill="url(#psi-fg)"/>
            </svg>
  </span>
)
