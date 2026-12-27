import { IS_DESKTOP } from '../config'
import type { ReactNode } from 'react'
import { isActive, type RunState } from '../runState'
import type { AvatarLook } from '../avatar'
import { isGuest, type Profile } from '../profiles'
import { DESKTOP_PAGES, PAGES, type InfoPage } from '../pages'
import type { Sync } from '../accountHooks'
import { Avatar } from './Avatar'
import { Icon, Logo } from './icons'
import { MOD } from './ui'

/* ── Κουμπιά εκτέλεσης ──────────────────────────────────────────────────── */
export interface RunActions { onRun: () => void; onStep: () => void; onStop: () => void }

export function RunButtons({ run, onRun, onStep, onStop, compact }: RunActions & { run: RunState; compact: boolean }) {
  const paused = run.status === 'paused', busy = isActive(run) && !paused
  const plainButton = 'flex min-h-[40px] items-center gap-2 rounded-lg px-3 font-medium enabled:hover:bg-hover disabled:opacity-50'
  const shortcut = (key: string) => !compact && <kbd className="key">{key}</kbd>
  return (
    <div role="group" aria-label="Εκτέλεση" className="flex shrink-0 gap-1.5 whitespace-nowrap">
      {!compact && (   // στη στενή οθόνη η εκτέλεση είναι στην κάτω πλοήγηση
        <button type="button" onClick={onRun} disabled={busy}
          className="flex min-h-[40px] items-center gap-2 rounded-lg bg-go px-4 font-semibold text-on-go transition hover:brightness-110 active:scale-[.98] disabled:opacity-50">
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
interface TopBarProps { profile: Profile; avatar?: AvatarLook; onProfile: () => void; onSearch: () => void; children?: ReactNode }

export const TopBar = ({ profile, avatar, onProfile, onSearch, children }: TopBarProps) => (
  <header className="flex h-[52px] shrink-0 items-center gap-3.5 border-b border-rule bg-bar px-3">
    <Logo />
    <strong className="hidden shrink-0 text-base sm:block lg:w-[150px]">PseudocodeGR</strong>
    <button type="button" onClick={onSearch} aria-label="Βρες αρχείο ή εντολή"
      className="flex min-h-[38px] min-w-0 max-w-[380px] flex-1 items-center justify-between gap-3 overflow-hidden whitespace-nowrap rounded-lg border border-rule bg-edit pl-3 pr-2 text-mute hover:bg-hover">
      <span className="truncate">Βρες αρχείο ή εντολή</span>
      <kbd className="key hidden lg:block">{MOD}K</kbd>
    </button>
    <div className="ml-auto flex items-center gap-2">
      {children}
      <button type="button" onClick={onProfile} aria-haspopup="dialog" title="Ρυθμίσεις προφίλ"
        className="flex min-h-[40px] max-w-[170px] items-center gap-2 rounded-full py-1 pl-1 pr-3 font-semibold hover:bg-hover">
        <Avatar name={profile.name} look={avatar} /><span className="truncate">{isGuest(profile) ? 'Προφίλ' : profile.name}</span>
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
        className={`flex min-h-[64px] flex-col items-center justify-center gap-1 px-0.5 py-1.5 text-xs font-medium hover:text-ink
          ${horizontal ? 'min-w-0 flex-1' : id === 'colors' ? 'mt-auto' : ''} ${view === id ? 'text-ink' : 'text-mute'}`}>
        <span className={`grid h-8 w-11 place-items-center rounded-lg ${view === id ? 'bg-go text-on-go' : ''}`}>{Icon[id]}</span>{name}
      </button>
    ))}
  </nav>
)

/* ── Κάτω μπάρα ─────────────────────────────────────────────────────────── */
const INFO_LINK = 'min-h-[27px] px-2 hover:text-ink hover:underline'
/** Στο site ανοίγουν σε νέα καρτέλα, για να μη χαθεί το πρόγραμμα που τρέχει. Στην εφαρμογή ανοίγουν από πάνω. */
export const InfoLinks = ({ onOpen, className = '' }: { onOpen: (page: InfoPage) => void; className?: string }) => (
  <div role="contentinfo" className={`flex text-[13px] text-mute ${className}`}>
    {IS_DESKTOP
      ? DESKTOP_PAGES.map(({ id, name }) => <button key={id} type="button" data-dense onClick={() => onOpen(id)} className={INFO_LINK}>{name}</button>)
      : PAGES.map(({ id, name, path }) => <a key={id} href={path} target="_blank" rel="noopener" className={INFO_LINK}>{name}</a>)}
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

const SYNC_NAMES: Record<Sync['status'], string> = {
  saved: 'Στον λογαριασμό', saving: 'Αποθηκεύεται…', offline: 'Χωρίς σύνδεση', 'signed-out': 'Αποσυνδέθηκες', refused: 'Δεν αποθηκεύτηκε',
}

export const StatusBar = ({ run, sync, hasProblem, position, onProblems, onInfo }: {
  run: RunState; sync: Sync | null; hasProblem: boolean; position: string; onProblems: () => void; onInfo: (page: InfoPage) => void
}) => (
  <div className="flex h-7 shrink-0 items-stretch gap-3 overflow-hidden whitespace-nowrap border-t border-rule bg-bar pr-3 text-[13px] leading-[27px]">
    <span role="status" className={`px-4 font-semibold ${isActive(run) ? 'bg-go text-on-go' : ''}`}>{statusText(run)}</span>
    <button type="button" onClick={onProblems} className={`px-2 hover:bg-hover ${hasProblem ? 'text-bad' : 'text-mute'}`}>
      {hasProblem ? '1 πρόβλημα' : 'Κανένα πρόβλημα'}
    </button>
    <span className="text-mute">{position}</span>
    {sync && <span className="text-mute">{SYNC_NAMES[sync.status]}</span>}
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
