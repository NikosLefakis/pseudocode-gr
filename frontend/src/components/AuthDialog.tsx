import { useState } from 'react'
import { askReset, logIn, MIN_PASSWORD, resetPassword, signUp, type AccountState } from '../account'
import { hasWork } from '../merge'
import { isGuest, MAX_NAME, type Profile } from '../profiles'
import { loadWorkspace } from '../workspace'
import { ActionForm } from './ActionForm'
import { Dialog } from './Dialog'
import { Field } from './Field'

export type AuthMode = 'login' | 'signup' | 'forgot'
type Done = (state: AccountState, from: Profile | null) => Promise<void>

const TITLES: Record<AuthMode, string> = { login: 'Σύνδεση', signup: 'Δημιουργία λογαριασμού', forgot: 'Νέος κωδικός' }
const LINK = 'font-semibold text-kw underline-offset-4 hover:underline'
const EMAIL = /^\s*[^\s@]+@[^\s@]+\.[^\s@]{2,}\s*$/

/** Σύνδεση, εγγραφή και αίτημα για νέο κωδικό. Το `local` είναι το προφίλ με δουλειά που μπορεί να μπει στον λογαριασμό. */
export function AuthDialog({ initial, canReset, local, addByDefault, onDone, onClose }: {
  initial: AuthMode; canReset: boolean; local: Profile | null; addByDefault: boolean; onDone: Done; onClose: () => void
}) {
  const [mode, setMode]   = useState(initial)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const show = (next: AuthMode) => { setMode(next); setSentTo('') }
  return (
    <Dialog title={TITLES[mode]} onClose={onClose}>
      {mode === 'forgot' ? (
        sentTo
          ? <p role="status">Αν υπάρχει λογαριασμός με το <strong className="break-all">{sentTo}</strong>, θα λάβεις σύνδεσμο για νέο κωδικό. Ισχύει για μία ώρα. Αν δεν τον βλέπεις, κοίτα και στα ανεπιθύμητα.</p>
          : <ForgotForm email={email} onEmail={setEmail} onSent={() => setSentTo(email.trim())} />
      ) : (
        <CredentialsForm key={mode} isNew={mode === 'signup'} email={email} onEmail={setEmail} local={local} addByDefault={addByDefault} onDone={onDone} />
      )}
      <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-rule pt-4 text-mute">
        {mode === 'login'
          ? <p>Δεν έχεις λογαριασμό; <button type="button" onClick={() => show('signup')} className={LINK}>Εγγραφή</button></p>
          : <p>Έχεις ήδη λογαριασμό; <button type="button" onClick={() => show('login')} className={LINK}>Σύνδεση</button></p>}
        {mode === 'login' && canReset && <button type="button" onClick={() => show('forgot')} className={LINK}>Ξέχασα τον κωδικό</button>}
      </div>
    </Dialog>
  )
}

function CredentialsForm({ isNew, email, onEmail, local, addByDefault, onDone }: {
  isNew: boolean; email: string; onEmail: (email: string) => void; local: Profile | null; addByDefault: boolean; onDone: Done
}) {
  const [name, setName]         = useState(local?.name ?? '')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [allowed, setAllowed]   = useState(false)
  const [tried, setTried]       = useState(false)
  const [source] = useState(() => (local && hasWork(loadWorkspace(local.id)) ? local : null))
  const [adding, setAdding] = useState(addByDefault)

  const problems = {
    name: isNew && !name.trim() ? 'Γράψε ένα όνομα.' : '',
    email: EMAIL.test(email) ? '' : 'Γράψε ένα έγκυρο email.',
    password: !password ? 'Γράψε τον κωδικό σου.' : isNew && password.length < MIN_PASSWORD ? `Θέλει τουλάχιστον ${MIN_PASSWORD} χαρακτήρες.` : '',
    allowed: isNew && !allowed ? 'Χρειάζεται για να φτιάξεις λογαριασμό.' : '',
  }
  const shown = (field: keyof typeof problems) => (tried ? problems[field] : '')
  const submit = async () => {
    setTried(true)
    if (Object.values(problems).some(Boolean)) return
    const state = isNew ? await signUp({ email, name, password, remember }) : await logIn({ email, password, remember })
    await onDone(state, adding ? source : null)
  }
  return (
    <ActionForm action={isNew ? 'Δημιουργία λογαριασμού' : 'Σύνδεση'} onSubmit={submit}>
      {isNew && <p className="text-mute">Θα βρίσκεις τα προγράμματα και την πρόοδό σου σε κάθε συσκευή. Είναι δωρεάν.</p>}
      {isNew && <Field label="Όνομα ή ψευδώνυμο" autoComplete="nickname" maxLength={MAX_NAME} value={name} onChange={setName} problem={shown('name')} autoFocus />}
      <Field label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={onEmail} problem={shown('email')} autoFocus={!isNew} />
      <Field label="Κωδικός" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} value={password} onChange={setPassword}
        problem={shown('password')} note={isNew ? `Τουλάχιστον ${MIN_PASSWORD} χαρακτήρες. Τρεις άσχετες λέξεις είναι καλή ιδέα.` : undefined} />
      <div className="space-y-2.5">
        <Check checked={remember} onChange={setRemember} note="Όχι σε κοινόχρηστο υπολογιστή.">Να με θυμάσαι σε αυτή τη συσκευή</Check>
        {source && (
          <Check checked={adding} onChange={setAdding}>
            {isGuest(source) ? 'Βάλε στον λογαριασμό και όσα γράφτηκαν εδώ χωρίς προφίλ' : `Βάλε στον λογαριασμό και τη δουλειά του προφίλ «${source.name}»`}
          </Check>
        )}
        {isNew && (
          <Check checked={allowed} onChange={setAllowed} problem={shown('allowed')}>
            Είμαι τουλάχιστον 15 ή έχω την άδεια γονέα ή κηδεμόνα, και δέχομαι τους <a href="/oroi" target="_blank" rel="noopener" className={LINK}>όρους</a> και το <a href="/aporrito" target="_blank" rel="noopener" className={LINK}>απόρρητο</a>
          </Check>
        )}
      </div>
    </ActionForm>
  )
}

const Check = ({ checked, onChange, note, problem, children }: {
  checked: boolean; onChange: (checked: boolean) => void; note?: string; problem?: string; children: React.ReactNode
}) => (
  <label className="flex cursor-pointer items-start gap-3">
    <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} aria-invalid={Boolean(problem)}
      className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer accent-go" />
    <span>{children}{note && <span className="text-mute"> {note}</span>}{problem && <span role="alert" className="block text-sm text-bad">{problem}</span>}</span>
  </label>
)

function ForgotForm({ email, onEmail, onSent }: { email: string; onEmail: (email: string) => void; onSent: () => void }) {
  return (
    <ActionForm action="Στείλε μου σύνδεσμο" onSubmit={async () => { await askReset(email); onSent() }}>
      <p className="text-mute">Γράψε το email του λογαριασμού σου και θα σου στείλουμε έναν σύνδεσμο για να βάλεις νέο κωδικό.</p>
      <Field label="Email" type="email" inputMode="email" autoComplete="username" value={email} onChange={onEmail} autoFocus />
    </ActionForm>
  )
}

/** Ανοίγει από τον σύνδεσμο που ήρθε με email. */
export function ResetDialog({ token, onDone, onClose }: { token: string; onDone: Done; onClose: () => void }) {
  const [password, setPassword] = useState('')
  return (
    <Dialog title="Νέος κωδικός" onClose={onClose}>
      <ActionForm action="Αλλαγή και σύνδεση" onSubmit={async () => onDone(await resetPassword(token, password), null)}>
        <p className="text-mute">Με τον νέο κωδικό αποσυνδέονται όλες οι άλλες συσκευές.</p>
        <Field label="Νέος κωδικός" type="password" autoComplete="new-password" value={password} onChange={setPassword}
          note={`Τουλάχιστον ${MIN_PASSWORD} χαρακτήρες.`} autoFocus />
      </ActionForm>
    </Dialog>
  )
}
