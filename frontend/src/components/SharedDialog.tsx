import { useState } from 'react'
import { GUEST, loadProfiles, type Profile } from '../profiles'
import type { Shared } from '../share'
import { CodeText } from './CodeText'
import { Dialog } from './Dialog'
import { PanelButton } from './ui'

/** Το πρόγραμμα που έφερε ένας σύνδεσμος. Μπαίνει στα προγράμματα του μαθητή μόνο αν το ζητήσει. */
export function SharedDialog({ shared, profile, onKeep, onClose }: {
  shared: Shared | 'broken'; profile: Profile | null; onKeep: (owner: Profile, shared: Shared) => boolean; onClose: () => void
}) {
  const [owner, setOwner]   = useState(profile ?? GUEST)
  const [failed, setFailed] = useState(false)
  if (shared === 'broken') return (
    <Dialog title="Ο σύνδεσμος δεν ανοίγει" onClose={onClose}>
      <p>Μάλλον κόπηκε στην αντιγραφή ή ο browser σου είναι παλιός. Ζήτησε να σου τον στείλουν ξανά ολόκληρο ή δοκίμασε σε άλλον browser.</p>
    </Dialog>
  )
  const owners = profile ? [] : loadProfiles()
  return (
    <Dialog title={shared.title || 'Πρόγραμμα από σύνδεσμο'} onClose={onClose}>
      <p>Κάποιος μοιράστηκε αυτό το πρόγραμμα μαζί σου.</p>
      <pre tabIndex={0} aria-label="Κώδικας" className="max-h-[45vh] select-text overflow-auto rounded border border-rule bg-edit p-3 font-mono text-[14px] leading-relaxed">
        {shared.code.split('\n').map((line, i) => <div key={i} className="min-h-[1lh]"><CodeText text={line} /></div>)}
      </pre>
      {owners.length > 0 && (
        <label className="block space-y-1">
          <span className="block font-semibold">Σε ποιο προφίλ να μπει;</span>
          <select value={owner.id} onChange={e => setOwner(owners.find(p => p.id === e.target.value) ?? GUEST)}
            className="h-10 w-full rounded border border-mute bg-edit px-2 text-base">
            {[GUEST, ...owners].map(({ id, name }) => <option key={id} value={id}>{name || 'Χωρίς προφίλ'}</option>)}
          </select>
        </label>
      )}
      {failed && <p role="alert" className="text-bad">Δεν αποθηκεύτηκε. Η συσκευή δεν έχει χώρο ή δεν επιτρέπει αποθήκευση.</p>}
      <PanelButton className="w-full" onClick={() => setFailed(!onKeep(owner, shared))}>Άνοιγμα αντιγράφου</PanelButton>
    </Dialog>
  )
}
