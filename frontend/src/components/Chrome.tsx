import { IS_DESKTOP } from '../config'
import type { ReactNode } from 'react'
import { isActive, type RunState } from '../runState'
import { isGuest, type Profile } from '../profiles'
import type { InfoPage } from './FooterModal'
import { Icon, Logo } from './icons'
import { MOD } from './ui'

/* ── Κουμπιά εκτέλεσης ──────────────────────────────────────────────────── */
export interface RunActions { onRun: () => void; onStep: () => void; onStop: () => void }

export function RunButtons({ run, onRun, onStep, onStop, compact }: RunActions & { run: RunState; compact: boolean }) {
  const paused = run.status === 'paused', busy = isActive(run) && !paused
  const plainButton = 'flex min-h-[40px] items-center gap-2 rounded-[5px] px-3 font-semibold enabled:hover:bg-hover disabled:opacity-50'
  const shortcut = (key: string) => !compact && <kbd className="font-mono text-[13px] font-semibold">{key}</kbd>
  return (
    <div role="group" aria-label="Εκτέλεση" className="flex shrink-0 gap-1.5 whitespace-nowrap">
      {!compact && (   // στη στενή οθόνη η εκτέλεση είναι στην κάτω πλοήγηση
        <button type="button" onClick={onRun} disabled={busy}
          className="flex min-h-[40px] items-center gap-2 rounded-[5px] bg-go px-4 font-bold text-on-go disabled:opacity-50">
          {Icon.run}{paused ? 'Συνέχεια' : 'Εκτέλεση'}{shortcut('F5')}
        </button>
      )}
      <button type="button" onClick={onStep} disabled={busy} className={plainButton}>
        {Icon.step}Επόμενη εντολή{shortcut('F10')}
      </button>
      <button type="button" onClick={onStop} disabled={!isActive(run)} className={plainButton}>{Icon.stop}Διακοπή</button>
    </div>
  )
}

/* ── Πάνω μπάρα ─────────────────────────────────────────────────────────── */
interface TopBarProps { profile: Profile; onProfile: () => void; onSearch: () => void; children?: ReactNode }

export const TopBar = ({ profile, onProfile, onSearch, children }: TopBarProps) => (
  <header className="flex h-[52px] shrink-0 items-center gap-3.5 border-b border-rule bg-bar px-3">
    <Logo />
    <strong className="hidden shrink-0 text-base sm:block lg:w-[150px]">pseudocode.gr</strong>
    <button type="button" onClick={onSearch} aria-label="Βρες αρχείο ή εντολή"
      className="flex min-h-[38px] min-w-0 max-w-[380px] flex-1 items-center justify-between gap-3 overflow-hidden whitespace-nowrap rounded-[5px] border border-rule bg-edit px-3 text-mute hover:bg-hover">
      <span className="truncate">Βρες αρχείο ή εντολή</span>
      <kbd className="hidden font-mono text-[13px] font-semibold lg:block">{MOD}K</kbd>
    </button>
    <div className="ml-auto flex items-center gap-2">
      {children}
      <button type="button" onClick={onProfile} aria-haspopup="dialog" title="Προφίλ"
        className="max-w-[130px] truncate rounded-[5px] border border-rule px-3 min-h-[40px] font-semibold hover:bg-hover">
        {isGuest(profile) ? 'Προφίλ' : profile.name}
      </button>
    </div>
  </header>
)

/* ── Προβολές ───────────────────────────────────────────────────────────── */
export type View = 'files' | 'search' | 'steps' | 'help' | 'colors'

const VIEWS: [View, string][] = [
  ['files', 'Αρχεία'], ['search', 'Αναζήτηση'], ['steps', 'Βήματα'], ['help', 'Βοήθεια'], ['colors', 'Χρώματα'],
]

export const ViewRail = ({ view, onView, horizontal = false }: { view: View | null; onView: (view: View) => void; horizontal?: boolean }) => (
  <nav aria-label="Προβολές" className={`flex shrink-0 bg-bar ${horizontal ? 'border-b border-rule' : 'w-[76px] flex-col border-r border-rule'}`}>
    {VIEWS.map(([id, name]) => (
      <button key={id} type="button" onClick={() => onView(id)} aria-pressed={view === id}
        className={`flex min-h-[64px] flex-col items-center justify-center gap-1 px-0.5 py-2 text-xs font-medium hover:bg-hover
          ${horizontal ? 'min-w-0 flex-1' : id === 'colors' ? 'mt-auto' : ''} ${view === id ? 'bg-side text-ink' : 'text-mute'}`}>
        {Icon[id]}{name}
      </button>
    ))}
  </nav>
)

/* ── Κάτω μπάρα ─────────────────────────────────────────────────────────── */
const ALL_PAGES: [InfoPage, string][] = [
  ['terms', 'Όροι χρήσης'], ['privacy', 'Απόρρητο'], ['cookies', 'Cookies'], ['credits', 'Αναφορά'], ['contact', 'Επικοινωνία'],
]
// Οι όροι, τα cookies και η φόρμα επικοινωνίας αφορούν το site· η εφαρμογή δεν μιλά με διακομιστή
const INFO_PAGES = IS_DESKTOP ? ALL_PAGES.filter(([id]) => id === 'privacy' || id === 'credits') : ALL_PAGES

export const InfoLinks = ({ onOpen, className = '' }: { onOpen: (page: InfoPage) => void; className?: string }) => (
  <div role="contentinfo" className={`flex text-[13px] text-mute ${className}`}>
    {INFO_PAGES.map(([id, name]) => (
      <button key={id} type="button" data-dense onClick={() => onOpen(id)} className="min-h-[27px] px-2 hover:text-ink hover:underline">{name}</button>
    ))}
  </div>
)

export function statusText({ status, line }: RunState): string {
  switch (status) {
    case 'idle':    return 'Έτοιμο'
    case 'running': return 'Εκτελείται'
    case 'input':   return 'Περιμένει τιμή'
    case 'paused':  return `Σε παύση στη γραμμή ${line}`
    case 'done':    return 'Ολοκληρώθηκε'
    case 'failed':  return 'Σταμάτησε με λάθος'
  }
}

export const StatusBar = ({ run, hasProblem, position, onProblems, onInfo }: {
  run: RunState; hasProblem: boolean; position: string; onProblems: () => void; onInfo: (page: InfoPage) => void
}) => (
  <div className="flex h-7 shrink-0 items-stretch gap-3 overflow-hidden whitespace-nowrap border-t border-rule bg-bar pr-3 text-[13px] leading-[27px]">
    <span role="status" className={`px-4 font-semibold ${isActive(run) ? 'bg-go text-on-go' : ''}`}>{statusText(run)}</span>
    <button type="button" onClick={onProblems} className={`px-2 hover:bg-hover ${hasProblem ? 'text-bad' : 'text-mute'}`}>
      {hasProblem ? '1 πρόβλημα' : 'Κανένα πρόβλημα'}
    </button>
    <span className="text-mute">{position}</span>
    <InfoLinks onOpen={onInfo} className="ml-auto" />
  </div>
)

/* ── Πλοήγηση στο κινητό ────────────────────────────────────────────────── */
export type PhoneTab = 'menu' | 'code' | 'output' | 'task'

export function PhoneNav({ tab, onTab, run, onRun, onStop }: {
  tab: PhoneTab; onTab: (tab: PhoneTab) => void; run: RunState; onRun: () => void; onStop: () => void
}) {
  const busy = isActive(run) && run.status !== 'paused'
  const item = 'flex min-h-[56px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium'
  const tabButton = (id: PhoneTab, name: string, icon: ReactNode) => (
    <button type="button" onClick={() => onTab(id)} aria-pressed={tab === id}
      className={`${item} ${tab === id ? 'text-ink shadow-[inset_0_2px_0_var(--kw)]' : 'text-mute'}`}>{icon}{name}</button>
  )
  return (
    <nav aria-label="Κύρια πλοήγηση" className="mobile-safe-bottom flex shrink-0 border-t border-rule bg-bar">
      {tabButton('menu', 'Μενού', Icon.files)}
      {tabButton('code', 'Κώδικας', Icon.code)}
      <button type="button" onClick={busy ? onStop : onRun} className={`${item} bg-go !font-bold text-on-go`}>
        {busy ? <span className="flex h-[22px] items-center">{Icon.stop}</span> : Icon.runBig}
        {busy ? 'Διακοπή' : run.status === 'paused' ? 'Συνέχεια' : 'Εκτέλεση'}
      </button>
      {tabButton('output', 'Τερματικό', Icon.output)}
      {tabButton('task', 'Άσκηση', Icon.task)}
    </nav>
  )
}
