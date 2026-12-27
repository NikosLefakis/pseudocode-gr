import { useEffect, useState } from 'react'
import { accountApi, MIN_PASSWORD, type Account, type Session } from '../../account'
import { ActionForm } from '../ActionForm'
import { Field } from '../Field'
import { PanelButton } from '../ui'
import { EditRow, Group, Row } from './parts'

export const SecurityTab = ({ me }: { me: Account }) => (
  <>
    <Group title="Σύνδεση" note="Όταν αλλάξεις κωδικό, αποσυνδέονται οι άλλες συσκευές.">
      <EditRow title="Κωδικός" value="••••••••" done="Ο κωδικός άλλαξε.">{close => <PasswordChange me={me} close={close} />}</EditRow>
    </Group>
    <Sessions me={me} />
  </>
)

function PasswordChange({ me, close }: { me: Account; close: () => void }) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  return (
    <ActionForm inline action="Αλλαγή κωδικού" disabled={!current || !password} onSubmit={async () => { await accountApi(me.id).changePassword(current, password); close() }}>
      {/* Για τον διαχειριστή κωδικών, ώστε να ξέρει ποιου λογαριασμού είναι ο νέος κωδικός */}
      <input type="text" name="username" autoComplete="username" value={me.email} readOnly hidden />
      <Field label="Σημερινός κωδικός" type="password" autoComplete="current-password" autoFocus value={current} onChange={setCurrent} />
      <Field label="Νέος κωδικός" type="password" autoComplete="new-password" note={`Τουλάχιστον ${MIN_PASSWORD} χαρακτήρες.`} value={password} onChange={setPassword} />
    </ActionForm>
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
    <Group title="Συσκευές">
      {!sessions && !problem && <p className="p-4 text-mute">Φορτώνει…</p>}
      {sessions?.map((session, i) => (
        <Row key={i} title={session.device} value={session.current ? undefined : `Τελευταία χρήση: ${WHEN.format(session.used * 1000)}`}>
          {session.current && <span className="text-ok">Αυτή η συσκευή</span>}
        </Row>
      ))}
      {problem && <p role="alert" className="notice notice-bad m-4">{problem}</p>}
      {sessions && sessions.length > 1 && <Row title="Άλλες συσκευές"><PanelButton onClick={closeOthers}>Αποσύνδεση από όλες</PanelButton></Row>}
    </Group>
  )
}
