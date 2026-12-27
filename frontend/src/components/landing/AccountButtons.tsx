import { useState } from 'react'
import { accountProfile } from '../../profiles'
import { loadAppearance } from '../../theme'
import type { AuthMode } from '../AuthDialog'
import { Avatar } from '../Avatar'
import type { AccountEntry } from './Site'

/** Πάνω δεξιά στην αρχική: σύνδεση και εγγραφή ή, για όποιον είναι ήδη μέσα, είσοδος με ένα πάτημα. */
export function AccountButtons({ accounts: { enabled, account }, onAuth, onResume }: Omit<AccountEntry, 'onAuth'> & { onAuth: (mode: AuthMode) => void }) {
  const [status, setStatus] = useState<'idle' | 'opening' | 'failed'>('idle')
  if (!enabled) return null
  if (!account) return (
    <div className="account-buttons">
      <button type="button" data-dense onClick={() => onAuth('login')}>Σύνδεση</button>
      <button type="button" data-dense onClick={() => onAuth('signup')} className="is-main">Εγγραφή</button>
    </div>
  )
  const open = () => { setStatus('opening'); onResume().catch(() => setStatus('failed')) }
  return (
    <div className="account-buttons">
      <button type="button" data-dense onClick={open} disabled={status === 'opening'} className="is-me" aria-label={`Άνοιγμα ως ${account.name}`}>
        <Avatar name={account.name} look={loadAppearance(accountProfile(account).id).avatar} /><span>{status === 'opening' ? 'Ανοίγει…' : status === 'failed' ? 'Δοκίμασε ξανά' : account.name}</span>
      </button>
    </div>
  )
}
