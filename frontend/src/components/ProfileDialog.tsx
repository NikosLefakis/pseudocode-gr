import { useEffect, useState, type ReactNode } from 'react'
import { accountApi, type Account, type AccountState, type Session } from '../account'
import type { Sync } from '../accountHooks'
import { backupName, exportProfile, importProfile } from '../backup'
import { STORAGE_PLACE } from '../config'
import { download } from '../files'
import { groupByCategory, type GlossaFile } from '../library'
import { isAccount, isGuest, loadProfiles, MAX_NAME, profileFromGuest, renameProfile, type Profile } from '../profiles'
import { ActionForm } from './ActionForm'
import type { AuthMode } from './AuthDialog'
import { Avatar } from './Avatar'
import { Dialog } from './Dialog'
import { Field } from './Field'
import { NameForm } from './NameForm'
import { OpenFile } from './OpenFile'
import { PANEL_BUTTON, PanelButton } from './ui'

/** Όσα χρειάζονται οι οθόνες για τον λογαριασμό. */
export interface AccountActions {
  state: AccountState
  onState: (state: AccountState) => void       // άλλαξε το όνομα ή το email
  onAuth: (mode: AuthMode) => void
  onLogOut: () => Promise<void>
  onDeleted: (state: AccountState) => void
}

interface ProfileDialogProps {
  profile: Profile
  files: GlossaFile[]
  solved: string[]
  sync: Sync | null
  account: AccountActions
  onClose: () => void
  onChange: (profile: Profile) => void   // νέο όνομα, νέο προφίλ από το «Χωρίς προφίλ» ή προφίλ από αντίγραφο
  onLeave: () => void
  onDelete: () => void
}

type Tab = 'profile' | 'progress' | 'security' | 'data'
const TABS: [Tab, string][] = [['profile', 'Προφίλ'], ['progress', 'Πρόοδος'], ['security', 'Ασφάλεια'], ['data', 'Δεδομένα']]

export function ProfileDialog(props: ProfileDialogProps) {
  const { profile, files, solved, sync, account, onClose, onLeave } = props
  const [tab, setTab] = useState<Tab>('profile')
  // Μια σύνδεση που έληξε αφήνει το προφίλ ανοιχτό, αλλά δεν έχει πια λογαριασμό για να τον ρυθμίσει
  const me = isAccount(profile) && sync?.status !== 'signed-out' ? account.state.account : null
  const auth = (mode: AuthMode) => { onClose(); account.onAuth(mode) }
  return (
    <Dialog title="Ρυθμίσεις" size="settings" onClose={onClose}>
      <div className="settings">
        <nav aria-label="Ρυθμίσεις" className="settings-nav">
          {TABS.filter(([id]) => id !== 'security' || me).map(([id, name]) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>{name}</button>
          ))}
        </nav>
        <div className="min-w-0 space-y-6">
          {tab === 'profile' && <>
            <Identity profile={profile} me={me} sync={sync} />
            {me ? <AccountName me={me} account={account} /> : !isAccount(profile) && <LocalName {...props} />}
            {me && <AccountEmail me={me} account={account} />}
            {!me && account.state.enabled && <AccountOffer expired={isAccount(profile)} onAuth={auth} />}
            <Leave me={me} profile={profile} onLogOut={account.onLogOut} onLeave={onLeave} />
          </>}
          {tab === 'progress' && <Progress exercises={files.filter(f => f.kind === 'exercise')} solved={solved} />}
          {tab === 'security' && me && <><Password me={me} /><Sessions me={me} /></>}
          {tab === 'data' && <Data {...props} me={me} />}
        </div>
      </div>
    </Dialog>
  )
}

const Part = ({ title, note, children }: { title: string; note?: string; children?: ReactNode }) => (
  <section className="space-y-3 border-t border-rule pt-5 first:border-t-0 first:pt-0">
    <div>
      <h3 className="text-base font-bold">{title}</h3>
      {note && <p className="pt-0.5 text-mute">{note}</p>}
    </div>
    {children}
  </section>
)

/* ── Προφίλ ─────────────────────────────────────────────────────────────── */
const SYNC_TEXT: Record<Sync['status'], string> = {
  saved: 'Όλα είναι αποθηκευμένα στον λογαριασμό σου.', saving: 'Αποθηκεύεται στον λογαριασμό σου…',
  offline: 'Χωρίς σύνδεση. Οι αλλαγές μένουν εδώ και θα σταλούν μόλις γίνει.',
  'signed-out': 'Η σύνδεσή σου έληξε. Οι αλλαγές μένουν σε αυτή τη συσκευή.', refused: '',
}
const Identity = ({ profile, me, sync }: { profile: Profile; me: Account | null; sync: Sync | null }) => (
  <div className="flex items-center gap-4">
    <Avatar name={profile.name} large />
    <div className="min-w-0">
      <p className="truncate text-lg font-bold">{profile.name || 'Χωρίς προφίλ'}</p>
      {me && <p className="truncate text-mute">{me.email}</p>}
      <p className={sync?.status === 'refused' ? 'text-bad' : 'text-mute'}>
        {sync ? sync.problem && sync.status === 'refused' ? sync.problem : SYNC_TEXT[sync.status]
          : isGuest(profile) ? 'Τα προγράμματα τα βλέπει όποιος μπει χωρίς προφίλ σε αυτή τη συσκευή.'
          : `Μένει μόνο σε αυτόν τον ${STORAGE_PLACE}, χωρίς κωδικό.`}
      </p>
    </div>
  </div>
)

function LocalName({ profile, onChange }: ProfileDialogProps) {
  const [done, setDone] = useState(0)
  const guest = isGuest(profile)
  return (
    <Part title={guest ? 'Προφίλ σε αυτή τη συσκευή' : 'Όνομα'} note={guest ? 'Ό,τι έγραψες ως τώρα πηγαίνει στο προφίλ σου και φεύγει από εδώ.' : undefined}>
      <NameForm key={done} label={guest ? 'Όνομα ή ψευδώνυμο' : 'Όνομα προφίλ'} action={guest ? 'Φτιάξε' : 'Αλλαγή'} max={MAX_NAME} initial={profile.name}
        taken={() => loadProfiles().filter(p => p.id !== profile.id).map(p => p.name)}
        onSubmit={name => { onChange(guest ? profileFromGuest(name) : renameProfile(profile, name)); setDone(done + 1) }} />
      {done > 0 && !guest && <Done>Το όνομα άλλαξε.</Done>}
    </Part>
  )
}

function AccountName({ me, account }: { me: Account; account: AccountActions }) {
  const [name, setName] = useState(me.name)
  const [done, setDone] = useState(false)
  return (
    <Part title="Όνομα">
      <ActionForm inline action="Αλλαγή ονόματος" onSubmit={async () => { setDone(false); account.onState(await accountApi(me.id).rename(name)); setDone(true) }}>
        <Field label="Όνομα ή ψευδώνυμο" autoComplete="nickname" maxLength={MAX_NAME} value={name} onChange={setName} />
        {done && <Done>Το όνομα άλλαξε.</Done>}
      </ActionForm>
    </Part>
  )
}

function AccountEmail({ me, account }: { me: Account; account: AccountActions }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const submit = async () => {
    setDone(false)
    account.onState(await accountApi(me.id).changeEmail(email, password))
    setEmail(''); setPassword(''); setDone(true)
  }
  return (
    <Part title="Email" note={`Συνδέεσαι με το ${me.email}.`}>
      <Disclosure label="Αλλαγή email">
        <ActionForm inline action="Αλλαγή email" onSubmit={submit}>
          <Field label="Νέο email" type="email" inputMode="email" autoComplete="email" value={email} onChange={setEmail} />
          <Field label="Ο κωδικός σου" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
          {done && <Done>Το email άλλαξε.</Done>}
        </ActionForm>
      </Disclosure>
    </Part>
  )
}

const AccountOffer = ({ expired, onAuth }: { expired: boolean; onAuth: (mode: AuthMode) => void }) => (
  <Part title={expired ? 'Συνδέσου ξανά' : 'Λογαριασμός'}
    note={expired ? 'Μόλις συνδεθείς, οι αλλαγές σου θα σταλούν στον λογαριασμό.' : 'Προαιρετικός. Κρατά τα προγράμματα και την πρόοδό σου σε κάθε συσκευή.'}>
    <div className="flex flex-wrap gap-2">
      {!expired && <button type="button" onClick={() => onAuth('signup')} className="cta min-h-[40px] px-4">Δημιουργία λογαριασμού</button>}
      <PanelButton onClick={() => onAuth('login')}>Σύνδεση</PanelButton>
    </div>
  </Part>
)

function Leave({ me, profile, onLogOut, onLeave }: { me: Account | null; profile: Profile; onLogOut: () => Promise<void>; onLeave: () => void }) {
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const logOut = async () => {
    setBusy(true)
    setProblem('')
    try { await onLogOut() } catch (e) { setProblem(e instanceof Error ? e.message : ''); setBusy(false) }
  }
  return (
    <div className="space-y-2 border-t border-rule pt-5">
      {me ? <PanelButton disabled={busy} onClick={logOut}>{busy ? 'Αποσυνδέεται…' : 'Αποσύνδεση'}</PanelButton>
          : <PanelButton onClick={onLeave}>{isGuest(profile) || isAccount(profile) ? 'Έξοδος στην αρχική' : 'Αλλαγή προφίλ'}</PanelButton>}
      {problem && <p role="alert" className="notice notice-bad">Δεν έγινε αποσύνδεση. {problem}</p>}
    </div>
  )
}

/* ── Πρόοδος ────────────────────────────────────────────────────────────── */
function Progress({ exercises, solved }: { exercises: GlossaFile[]; solved: string[] }) {
  if (!exercises.length) return <p className="text-mute">Οι ασκήσεις δεν έχουν φορτώσει ακόμη.</p>
  const countSolved = (files: GlossaFile[]) => files.filter(f => solved.includes(f.id)).length
  return (
    <section className="space-y-5">
      <div className="space-y-2.5">
        <h3 className="text-base font-bold">Έλυσες {countSolved(exercises)} από {exercises.length} ασκήσεις</h3>
        <Bar value={countSolved(exercises)} max={exercises.length} />
      </div>
      <dl className="space-y-3.5">
        {groupByCategory(exercises).map(({ name, files }) => (
          <div key={name} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5">
            <dt className="min-w-0 truncate">{name}</dt><dd className="tabular-nums text-mute">{countSolved(files)}/{files.length}</dd>
            <div className="col-span-2"><Bar value={countSolved(files)} max={files.length} /></div>
          </div>
        ))}
      </dl>
    </section>
  )
}
const Bar = ({ value, max }: { value: number; max: number }) => (
  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-hover">
    <div className={`h-full rounded-full ${value === max ? 'bg-ok' : 'bg-go'}`} style={{ width: `${(100 * value) / max}%` }} />
  </div>
)

/* ── Ασφάλεια ───────────────────────────────────────────────────────────── */
function Password({ me }: { me: Account }) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const submit = async () => {
    setDone(false)
    await accountApi(me.id).changePassword(current, password)
    setCurrent(''); setPassword(''); setDone(true)
  }
  return (
    <Part title="Κωδικός" note="Όταν τον αλλάξεις, αποσυνδέονται οι άλλες συσκευές.">
      <ActionForm inline action="Αλλαγή κωδικού" onSubmit={submit}>
        {/* Για τον διαχειριστή κωδικών, ώστε να ξέρει ποιου λογαριασμού είναι ο νέος κωδικός */}
        <input type="text" name="username" autoComplete="username" value={me.email} readOnly hidden />
        <Field label="Σημερινός κωδικός" type="password" autoComplete="current-password" value={current} onChange={setCurrent} />
        <Field label="Νέος κωδικός" type="password" autoComplete="new-password" value={password} onChange={setPassword} />
        {done && <Done>Ο κωδικός άλλαξε.</Done>}
      </ActionForm>
    </Part>
  )
}

const WHEN = new Intl.DateTimeFormat('el', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
function Sessions({ me }: { me: Account }) {
  const [sessions, setSessions] = useState<Session[] | null>(null)
  const [problem, setProblem] = useState('')
  const load = () => accountApi(me.id).sessions().then(setSessions)
  const failed = (e: unknown) => setProblem(e instanceof Error ? e.message : '')
  useEffect(() => { load().catch(failed) }, [me.id])
  const closeOthers = () => { setProblem(''); accountApi(me.id).logOutOthers().then(load).catch(failed) }
  return (
    <Part title="Ενεργές συνδέσεις">
      {!sessions && !problem && <p className="text-mute">Φορτώνει…</p>}
      <ul className="divide-y divide-rule">
        {sessions?.map((session, i) => (
          <li key={i} className="flex flex-wrap justify-between gap-x-4 py-2.5">
            <span className="font-semibold">{session.device}</span>
            <span className={session.current ? 'text-ok' : 'text-mute'}>{session.current ? 'Αυτή η συσκευή' : WHEN.format(session.used * 1000)}</span>
          </li>
        ))}
      </ul>
      {problem && <p role="alert" className="notice notice-bad">{problem}</p>}
      {sessions && sessions.length > 1 && <PanelButton onClick={closeOthers}>Αποσύνδεση από τις άλλες</PanelButton>}
    </Part>
  )
}

/* ── Δεδομένα ───────────────────────────────────────────────────────────── */
function Data({ profile, files, me, account, onChange, onDelete }: ProfileDialogProps & { me: Account | null }) {
  const count = files.filter(f => f.kind === 'own').length
  const confirmDelete = () => {
    if (window.confirm(`Να διαγραφεί το προφίλ «${profile.name}» μαζί με όλα τα προγράμματά του; Δεν γίνεται επαναφορά.`)) onDelete()
  }
  return (
    <>
      <Part title="Αντίγραφο" note={`${count === 1 ? '1 πρόγραμμα' : `${count} προγράμματα`}, οι λύσεις, η πρόοδος και τα χρώματά σου σε ένα αρχείο.`}>
        <div className="flex flex-wrap gap-2">
          <PanelButton onClick={() => download(backupName(profile), exportProfile(profile))}>Κατέβασμα αντιγράφου</PanelButton>
          {!isAccount(profile) && <OpenFile className={PANEL_BUTTON} onFile={bytes => onChange(importProfile(bytes))}>Άνοιγμα αντιγράφου</OpenFile>}
        </div>
      </Part>
      {me && <DeleteAccount me={me} onDeleted={account.onDeleted} />}
      {!isAccount(profile) && !isGuest(profile) && (
        <Part title="Διαγραφή προφίλ" note="Σβήνονται όλα τα προγράμματα και η πρόοδος από αυτή τη συσκευή.">
          <PanelButton className="!border-bad text-bad" onClick={confirmDelete}>Διαγραφή προφίλ</PanelButton>
        </Part>
      )}
    </>
  )
}

function DeleteAccount({ me, onDeleted }: { me: Account; onDeleted: (state: AccountState) => void }) {
  const [password, setPassword] = useState('')
  return (
    <Part title="Διαγραφή λογαριασμού" note="Σβήνονται οριστικά το email, τα προγράμματα και η πρόοδός σου. Δεν γίνεται επαναφορά.">
      <Disclosure label="Διαγραφή λογαριασμού" danger>
        <ActionForm inline action="Οριστική διαγραφή" danger onSubmit={async () => onDeleted(await accountApi(me.id).remove(password))}>
          <Field label="Γράψε τον κωδικό σου για επιβεβαίωση" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        </ActionForm>
      </Disclosure>
    </Part>
  )
}

/** Κουμπί που δίνει τη θέση του στη φόρμα του. */
function Disclosure({ label, danger, children }: { label: string; danger?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return open ? <>{children}</> : <PanelButton className={danger ? '!border-bad text-bad' : ''} onClick={() => setOpen(true)}>{label}</PanelButton>
}

const Done = ({ children }: { children: ReactNode }) => <p role="status" className="notice notice-ok">{children}</p>
