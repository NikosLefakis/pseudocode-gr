import { useState } from 'react'
import { accountApi, type Account, type AccountState } from '../../account'
import { backupName, exportProfile, importProfile } from '../../backup'
import { download } from '../../files'
import { isAccount, isGuest } from '../../profiles'
import { ActionForm } from '../ActionForm'
import { Field } from '../Field'
import { OpenFile } from '../OpenFile'
import type { ProfileDialogProps } from '../ProfileDialog'
import { PANEL_BUTTON, PanelButton } from '../ui'
import { EditRow, Group, Row } from './parts'

export function DataTab({ profile, files, me, account, onChange, onDelete }: ProfileDialogProps & { me: Account | null }) {
  const count = files.filter(f => f.kind === 'own').length
  const confirmDelete = () => {
    if (window.confirm(`Να διαγραφεί το προφίλ «${profile.name}» μαζί με όλα τα προγράμματά του; Δεν γίνεται επαναφορά.`)) onDelete()
  }
  return (
    <>
      <Group title="Αντίγραφο">
        <Row title="Κατέβασμα" value={`${count === 1 ? '1 πρόγραμμα' : `${count} προγράμματα`}, οι λύσεις, η πρόοδος και τα χρώματά σου σε ένα αρχείο.`}>
          <PanelButton onClick={() => download(backupName(profile), exportProfile(profile))}>Κατέβασμα</PanelButton>
        </Row>
        {!isAccount(profile) && (
          <Row title="Επαναφορά" value="Φτιάχνει νέο προφίλ από αντίγραφο.">
            <OpenFile className={PANEL_BUTTON} onFile={bytes => onChange(importProfile(bytes))}>Άνοιγμα</OpenFile>
          </Row>
        )}
      </Group>
      {me && (
        <Group title="Διαγραφή" note="Δεν γίνεται επαναφορά.">
          <EditRow title="Διαγραφή λογαριασμού" action="Διαγραφή" danger value="Σβήνονται οριστικά το email, τα προγράμματα και η πρόοδός σου.">
            {() => <DeleteAccount me={me} onDeleted={account.onDeleted} />}
          </EditRow>
        </Group>
      )}
      {!isAccount(profile) && !isGuest(profile) && (
        <Group title="Διαγραφή">
          <Row title="Διαγραφή προφίλ" value="Σβήνονται όλα τα προγράμματα και η πρόοδος από αυτή τη συσκευή.">
            <PanelButton className="!border-bad text-bad" onClick={confirmDelete}>Διαγραφή</PanelButton>
          </Row>
        </Group>
      )}
    </>
  )
}

function DeleteAccount({ me, onDeleted }: { me: Account; onDeleted: (state: AccountState) => void }) {
  const [password, setPassword] = useState('')
  return (
    <ActionForm inline action="Οριστική διαγραφή" danger disabled={!password} onSubmit={async () => onDeleted(await accountApi(me.id).remove(password))}>
      <Field label="Γράψε τον κωδικό σου για επιβεβαίωση" type="password" autoComplete="current-password" autoFocus value={password} onChange={setPassword} />
    </ActionForm>
  )
}
