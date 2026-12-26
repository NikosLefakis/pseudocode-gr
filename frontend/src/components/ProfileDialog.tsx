import { useState } from 'react'
import { backupName, exportProfile, importProfile } from '../backup'
import { STORAGE_PLACE } from '../config'
import { download } from '../files'
import { groupByCategory, type GlossaFile } from '../library'
import { isGuest, loadProfiles, MAX_NAME, profileFromGuest, renameProfile, type Profile } from '../profiles'
import { Dialog } from './Dialog'
import { NameForm } from './NameForm'
import { OpenFile } from './OpenFile'
import { PANEL_BUTTON, PanelButton } from './ui'

interface ProfileDialogProps {
  profile: Profile
  files: GlossaFile[]
  solved: string[]
  onClose: () => void
  onChange: (profile: Profile) => void   // νέο όνομα, νέο προφίλ από το «Χωρίς προφίλ» ή προφίλ από αντίγραφο
  onLeave: () => void
  onDelete: () => void
}

export function ProfileDialog({ profile, files, solved, onClose, onChange, onLeave, onDelete }: ProfileDialogProps) {
  const [renaming, setRenaming] = useState(false)
  const guest = isGuest(profile)
  const programCount = files.filter(f => f.kind === 'own').length
  const otherNames = () => loadProfiles().filter(p => p.id !== profile.id).map(p => p.name)

  const confirmDelete = () => {
    if (window.confirm(`Να διαγραφεί το προφίλ «${profile.name}» μαζί με όλα τα προγράμματά του; Δεν γίνεται επαναφορά.`)) onDelete()
  }
  return (
    <Dialog title={guest ? 'Χωρίς προφίλ' : profile.name} onClose={onClose}>
      {guest && (
        <NameForm label="Φτιάξε προφίλ" action="Φτιάξε" max={MAX_NAME} taken={otherNames} placeholder="Όνομα ή ψευδώνυμο"
          help="Ό,τι έγραψες ως τώρα πηγαίνει στο προφίλ σου και φεύγει από εδώ."
          onSubmit={name => onChange(profileFromGuest(name))} />
      )}
      {renaming && (
        <NameForm label="Νέο όνομα" action="Αλλαγή" max={MAX_NAME} taken={otherNames} initial={profile.name} focused
          onSubmit={name => { onChange(renameProfile(profile, name)); setRenaming(false) }} />
      )}
      <Progress exercises={files.filter(f => f.kind === 'exercise')} solved={solved} />
      <p className="text-mute">
        {programCount === 1 ? '1 πρόγραμμα. ' : `${programCount} προγράμματα. `}
        {guest
          ? 'Τα βλέπει όποιος μπει χωρίς προφίλ σε αυτή τη συσκευή.'
          : `Μένουν μόνο σε αυτόν τον ${STORAGE_PLACE}, χωρίς κωδικό. Κράτα αντίγραφο για να μη χαθούν ή για να τα ανοίξεις αλλού.`}
      </p>
      <div className="flex flex-wrap gap-2">
        {!guest && !renaming && <PanelButton onClick={() => setRenaming(true)}>Μετονομασία</PanelButton>}
        <PanelButton onClick={() => download(backupName(profile), exportProfile(profile))}>Κατέβασμα αντιγράφου</PanelButton>
        <OpenFile className={PANEL_BUTTON} onFile={bytes => onChange(importProfile(bytes))}>Άνοιγμα αντιγράφου</OpenFile>
        <PanelButton onClick={onLeave}>{guest ? 'Έξοδος' : 'Αλλαγή προφίλ'}</PanelButton>
        {!guest && <PanelButton className="!border-transparent text-bad" onClick={confirmDelete}>Διαγραφή προφίλ</PanelButton>}
      </div>
    </Dialog>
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
