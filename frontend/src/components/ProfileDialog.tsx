import { useEffect, useRef } from 'react'
import { STORAGE_PLACE } from '../config'
import { groupByCategory, type GlossaFile } from '../library'
import { isGuest, type Profile } from '../profiles'
import { Icon } from './icons'
import { IconButton, PanelButton } from './ui'

interface ProfileDialogProps {
  profile: Profile
  files: GlossaFile[]
  solved: string[]
  onClose: () => void
  onLeave: () => void
  onDelete: () => void
}

export function ProfileDialog({ profile, files, solved, onClose, onLeave, onDelete }: ProfileDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const guest = isGuest(profile)

  const confirmDelete = () => {
    if (window.confirm(`Να διαγραφεί το προφίλ «${profile.name}» μαζί με όλο τον κώδικά του; Δεν γίνεται επαναφορά.`)) onDelete()
  }
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="profile-title"
      onClick={e => { if (e.target === dialog.current) dialog.current.close() }}
      className="w-[min(440px,calc(100%-24px))] rounded-md border border-mute bg-side p-0 text-ink backdrop:bg-black/50">
      <div className="space-y-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id="profile-title" className="min-w-0 break-words text-xl font-bold">{guest ? 'Χωρίς προφίλ' : profile.name}</h2>
          <IconButton label="Κλείσιμο" onClick={() => dialog.current?.close()}>{Icon.close}</IconButton>
        </div>
        <Progress exercises={files.filter(f => f.kind === 'exercise')} solved={solved} />
        <p className="text-mute">
          {guest
            ? 'Με προφίλ έχεις δικά σου αρχεία και χρώματα, χωριστά από όσους χρησιμοποιούν τον ίδιο υπολογιστή. Ο κώδικας που έγραψες εδώ μένει στο «Χωρίς προφίλ».'
            : `Αποθηκεύεται μόνο σε αυτόν τον ${STORAGE_PLACE} και δεν έχει κωδικό.`}
        </p>
        <div className="flex flex-wrap gap-2">
          <PanelButton onClick={onLeave}>{guest ? 'Φτιάξε προφίλ' : 'Αλλαγή προφίλ'}</PanelButton>
          {!guest && <button type="button" onClick={confirmDelete} className="min-h-[40px] rounded-[5px] px-3 font-semibold text-bad hover:bg-hover">Διαγραφή προφίλ</button>}
        </div>
      </div>
    </dialog>
  )
}

function Progress({ exercises, solved }: { exercises: GlossaFile[]; solved: string[] }) {
  if (!exercises.length) return null
  const countSolved = (files: GlossaFile[]) => files.filter(f => solved.includes(f.id)).length
  return (
    <section>
      <h3 className="pb-1 font-bold">Έλυσες {countSolved(exercises)} από {exercises.length} ασκήσεις</h3>
      <dl>
        {groupByCategory(exercises).map(({ name, files }) => (
          <div key={name} className="flex justify-between border-b border-rule py-1.5">
            <dt>{name}</dt><dd className="font-mono">{countSolved(files)}/{files.length}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
