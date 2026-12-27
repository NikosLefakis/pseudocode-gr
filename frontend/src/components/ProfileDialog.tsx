import { useState } from 'react'
import type { AccountState } from '../account'
import type { Sync } from '../accountHooks'
import type { AvatarLook } from '../avatar'
import type { GlossaFile } from '../library'
import { isAccount, type Profile } from '../profiles'
import type { AuthMode } from './AuthDialog'
import { Dialog } from './Dialog'
import { Icon } from './icons'
import { DataTab } from './settings/DataTab'
import { ProfileTab } from './settings/ProfileTab'
import { ProgressTab } from './settings/ProgressTab'
import { SecurityTab } from './settings/SecurityTab'

/** Όσα χρειάζονται οι οθόνες για τον λογαριασμό. */
export interface AccountActions {
  state: AccountState
  onState: (state: AccountState) => void       // άλλαξε το όνομα ή το email
  onAuth: (mode: AuthMode) => void
  onLogOut: () => Promise<void>
  onDeleted: (state: AccountState) => void
}

export interface ProfileDialogProps {
  profile: Profile
  avatar?: AvatarLook
  files: GlossaFile[]
  solved: string[]
  sync: Sync | null
  account: AccountActions
  onClose: () => void
  onOpen: (fileId: string) => void
  onAvatar: (look: AvatarLook) => void
  onChange: (profile: Profile) => void   // νέο όνομα, νέο προφίλ από το «Χωρίς προφίλ» ή προφίλ από αντίγραφο
  onLeave: () => void
  onDelete: () => void
}

type Tab = 'profile' | 'progress' | 'security' | 'data'
const TABS: [Tab, string, JSX.Element][] = [
  ['profile', 'Προφίλ', Icon.person], ['progress', 'Πρόοδος', Icon.progress], ['security', 'Ασφάλεια', Icon.lock], ['data', 'Δεδομένα', Icon.data],
]

export function ProfileDialog(props: ProfileDialogProps) {
  const { profile, files, solved, sync, account, onClose, onOpen } = props
  const [tab, setTab] = useState<Tab>('profile')
  // Μια σύνδεση που έληξε αφήνει το προφίλ ανοιχτό, αλλά δεν έχει πια λογαριασμό για να τον ρυθμίσει
  const me = isAccount(profile) && sync?.status !== 'signed-out' ? account.state.account : null
  const auth = (mode: AuthMode) => { onClose(); account.onAuth(mode) }
  return (
    <Dialog title="Ρυθμίσεις" size="settings" onClose={onClose}>
      <div className="settings">
        <nav aria-label="Ρυθμίσεις" className="settings-nav">
          {TABS.filter(([id]) => id !== 'security' || me).map(([id, name, icon]) => (
            <button key={id} type="button" onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}>{icon}{name}</button>
          ))}
        </nav>
        <div key={tab} className="settings-body">
          {tab === 'profile' && <ProfileTab {...props} me={me} auth={auth} />}
          {tab === 'progress' && <ProgressTab exercises={files.filter(f => f.kind === 'exercise')} solved={solved} onOpen={id => { onClose(); onOpen(id) }} />}
          {tab === 'security' && me && <SecurityTab me={me} />}
          {tab === 'data' && <DataTab {...props} me={me} />}
        </div>
      </div>
    </Dialog>
  )
}
