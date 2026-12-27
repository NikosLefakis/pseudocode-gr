import { useState } from 'react'
import { accountApi, type Account } from '../../account'
import { AVATAR_COLORS, AVATAR_MARKS, PLAIN_AVATAR, type AvatarLook } from '../../avatar'
import type { Sync } from '../../accountHooks'
import { STORAGE_PLACE } from '../../config'
import { cleanName } from '../../names'
import { isAccount, isGuest, loadProfiles, MAX_NAME, profileFromGuest, renameProfile, type Profile } from '../../profiles'
import { ActionForm } from '../ActionForm'
import type { AuthMode } from '../AuthDialog'
import { Avatar } from '../Avatar'
import { Field } from '../Field'
import { NameForm } from '../NameForm'
import type { AccountActions, ProfileDialogProps } from '../ProfileDialog'
import { PanelButton } from '../ui'
import { EditRow, Group, Ring, Row } from './parts'

const SYNC_TEXT: Record<Sync['status'], string> = {
  saved: 'Όλα είναι αποθηκευμένα', saving: 'Αποθηκεύεται…',
  offline: 'Χωρίς σύνδεση. Οι αλλαγές θα σταλούν μόλις γίνει.',
  'signed-out': 'Η σύνδεσή σου έληξε. Οι αλλαγές μένουν σε αυτή τη συσκευή.', refused: 'Δεν αποθηκεύτηκε',
}
const SINCE = new Intl.DateTimeFormat('el', { month: 'short', year: 'numeric' })

export function ProfileTab(props: ProfileDialogProps & { me: Account | null; auth: (mode: AuthMode) => void }) {
  const { profile, avatar, me, auth, account, sync, files, solved, onAvatar, onLeave } = props
  const exercises = files.filter(f => f.kind === 'exercise'), done = exercises.filter(f => solved.includes(f.id)).length
  const guest = isGuest(profile)
  return (
    <>
      <div className="me">
        <Ring share={exercises.length ? done / exercises.length : 0}><Avatar name={profile.name} look={avatar} large /></Ring>
        <div className="min-w-0">
          <p className="me-name">{profile.name || 'Χωρίς προφίλ'}</p>
          {sync ? <p className={`me-sync is-${sync.status}`}>{sync.status === 'refused' && sync.problem ? sync.problem : SYNC_TEXT[sync.status]}</p>
            : <p className="text-mute">{guest ? 'Τα προγράμματα τα βλέπει όποιος μπει χωρίς προφίλ σε αυτή τη συσκευή.' : `Μένει μόνο σε αυτόν τον ${STORAGE_PLACE}, χωρίς κωδικό.`}</p>}
        </div>
      </div>
      <dl className="me-facts">
        <Fact name={done === 1 ? 'λυμένη άσκηση' : 'λυμένες ασκήσεις'} value={done} />
        <Fact name={count(files) === 1 ? 'πρόγραμμα' : 'προγράμματα'} value={count(files)} />
        {me && <Fact name="μέλος από" value={SINCE.format(me.created * 1000)} />}
      </dl>

      {!guest && <Look name={profile.name} look={avatar ?? PLAIN_AVATAR} onChange={onAvatar} />}
      {me && (
        <Group title="Στοιχεία">
          <AccountName me={me} account={account} />
          <AccountEmail me={me} account={account} />
        </Group>
      )}
      {!isAccount(profile) && <LocalName {...props} />}
      {!me && account.state.enabled && <AccountOffer expired={isAccount(profile)} onAuth={auth} />}
      <Leave me={me} profile={profile} onLogOut={account.onLogOut} onLeave={onLeave} />
    </>
  )
}

const count = (files: ProfileDialogProps['files']) => files.filter(f => f.kind === 'own').length
const Fact = ({ name, value }: { name: string; value: number | string }) => <div><dt>{name}</dt><dd>{value}</dd></div>

/** Χρώμα και σήμα. Αλλάζουν αμέσως και ταξιδεύουν μαζί με τα χρώματα στον λογαριασμό. */
const Look = ({ name, look, onChange }: { name: string; look: AvatarLook; onChange: (look: AvatarLook) => void }) => (
  <Group title="Εικόνα προφίλ">
    <div className="look">
      <div role="group" aria-label="Χρώμα">
        {AVATAR_COLORS.map(option => (
          <button key={option.color} type="button" data-dense aria-label={option.name} title={option.name} aria-pressed={look.color === option.color}
            onClick={() => onChange({ ...look, color: option.color })} className="look-color" style={{ background: option.color || 'var(--go)' }} />
        ))}
      </div>
      <div role="group" aria-label="Σήμα">
        {AVATAR_MARKS.map(option => (
          <button key={option.mark} type="button" data-dense aria-label={option.name} title={option.name} aria-pressed={look.mark === option.mark}
            onClick={() => onChange({ ...look, mark: option.mark })} className="look-mark">{option.mark || Array.from(name)[0]?.toLocaleUpperCase('el')}</button>
        ))}
      </div>
    </div>
  </Group>
)

function LocalName({ profile, onChange }: ProfileDialogProps) {
  const taken = () => loadProfiles().filter(p => p.id !== profile.id).map(p => p.name)
  if (isGuest(profile)) return (
    <Group title="Προφίλ σε αυτή τη συσκευή" note="Ό,τι έγραψες ως τώρα πηγαίνει στο προφίλ σου και φεύγει από εδώ.">
      <div className="p-4"><NameForm label="Όνομα ή ψευδώνυμο" action="Φτιάξε" max={MAX_NAME} taken={taken} onSubmit={name => onChange(profileFromGuest(name))} /></div>
    </Group>
  )
  return (
    <Group title="Στοιχεία">
      <EditRow title="Όνομα" value={profile.name} done="Το όνομα άλλαξε.">
        {close => <NameForm focused label="Νέο όνομα" action="Αποθήκευση" max={MAX_NAME} initial={profile.name} taken={taken}
          onSubmit={name => { onChange(renameProfile(profile, name)); close() }} />}
      </EditRow>
    </Group>
  )
}

const AccountName = ({ me, account }: { me: Account; account: AccountActions }) => (
  <EditRow title="Όνομα" value={me.name} done="Το όνομα άλλαξε.">{close => <NameChange me={me} account={account} close={close} />}</EditRow>
)
function NameChange({ me, account, close }: { me: Account; account: AccountActions; close: () => void }) {
  const [name, setName] = useState(me.name)
  return (
    <ActionForm inline action="Αποθήκευση" disabled={!cleanName(name) || cleanName(name) === me.name}
      onSubmit={async () => { account.onState(await accountApi(me.id).rename(name)); close() }}>
      <Field label="Όνομα ή ψευδώνυμο" autoComplete="nickname" autoFocus maxLength={MAX_NAME} value={name} onChange={setName} />
    </ActionForm>
  )
}

const AccountEmail = ({ me, account }: { me: Account; account: AccountActions }) => (
  <EditRow title="Email" value={me.email} done="Το email άλλαξε.">{close => <EmailChange me={me} account={account} close={close} />}</EditRow>
)
function EmailChange({ me, account, close }: { me: Account; account: AccountActions; close: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  return (
    <ActionForm inline action="Αλλαγή email" disabled={!email.trim() || !password}
      onSubmit={async () => { account.onState(await accountApi(me.id).changeEmail(email, password)); close() }}>
      <Field label="Νέο email" type="email" inputMode="email" autoComplete="email" autoFocus value={email} onChange={setEmail} />
      <Field label="Ο κωδικός σου" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
    </ActionForm>
  )
}

const AccountOffer = ({ expired, onAuth }: { expired: boolean; onAuth: (mode: AuthMode) => void }) => (
  <Group title={expired ? 'Συνδέσου ξανά' : 'Λογαριασμός'}>
    <div className="space-y-3 p-4">
      <p>{expired ? 'Μόλις συνδεθείς, οι αλλαγές σου θα σταλούν στον λογαριασμό.' : 'Προαιρετικός. Κρατά τα προγράμματα και την πρόοδό σου σε κάθε συσκευή.'}</p>
      <div className="flex flex-wrap gap-2">
        {!expired && <button type="button" onClick={() => onAuth('signup')} className="cta min-h-[40px] px-4">Δημιουργία λογαριασμού</button>}
        <PanelButton onClick={() => onAuth('login')}>Σύνδεση</PanelButton>
      </div>
    </div>
  </Group>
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
    <Group>
      {me ? <Row title="Αποσύνδεση" value="Η δουλειά σου μένει στον λογαριασμό και σβήνει από αυτή τη συσκευή.">
              <PanelButton disabled={busy} onClick={logOut}>{busy ? 'Αποσυνδέεται…' : 'Αποσύνδεση'}</PanelButton>
            </Row>
          : <Row title={isGuest(profile) || isAccount(profile) ? 'Έξοδος στην αρχική' : 'Αλλαγή προφίλ'} value="Ό,τι έγραψες μένει σε αυτή τη συσκευή.">
              <PanelButton onClick={onLeave}>Έξοδος</PanelButton>
            </Row>}
      {problem && <p role="alert" className="notice notice-bad mx-4 mb-4">Δεν έγινε αποσύνδεση. {problem}</p>}
    </Group>
  )
}
