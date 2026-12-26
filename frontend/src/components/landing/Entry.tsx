import { useId, useState } from 'react'
import { importProfile } from '../../backup'
import { STORAGE_PLACE } from '../../config'
import { createProfile, GUEST, loadProfiles, MAX_NAME, type Profile } from '../../profiles'
import { loadWorkspace } from '../../workspace'
import { Icon } from '../icons'
import { NameForm } from '../NameForm'
import { OpenFile } from '../OpenFile'

const LINK = 'min-h-[44px] font-semibold text-kw underline decoration-1 underline-offset-4 hover:decoration-2'

/** Επιλογή υπάρχοντος προφίλ, νέο προφίλ, προφίλ από αντίγραφο ή είσοδος χωρίς προφίλ. */
export function Entry({ onEnter }: { onEnter: (profile: Profile, isNew: boolean) => void }) {
  const id = useId()
  const [profiles] = useState(loadProfiles)
  return (
    <div className="space-y-4">
      {profiles.length > 0 && (
        <section aria-labelledby={id}>
          <h2 id={id} className="pb-2 font-bold">Διάλεξε το προφίλ σου</h2>
          <ul className="max-h-[159px] overflow-y-auto rounded-md border border-rule bg-side">
            {profiles.map(profile => (
              <li key={profile.id} className="border-b border-rule last:border-b-0">
                <button type="button" onClick={() => onEnter(profile, false)}
                  className="group flex min-h-[52px] w-full items-center gap-3 px-4 text-left hover:bg-hover">
                  <span className="min-w-0 flex-1 truncate font-semibold">{profile.name}</span>
                  <span className="shrink-0 text-sm text-mute">{solvedText(loadWorkspace(profile.id).solved.length)}</span>
                  <span className="transition-transform group-hover:translate-x-0.5">{Icon.chevron}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <NameForm label={profiles.length ? 'Νέο προφίλ' : 'Πώς σε λένε;'} action="Ξεκίνα" max={MAX_NAME} placeholder="Όνομα ή ψευδώνυμο"
        taken={() => loadProfiles().map(p => p.name)} onSubmit={name => onEnter(createProfile(name), true)}
        help={`Μένει μόνο σε αυτόν τον ${STORAGE_PLACE} και δεν έχει κωδικό: το ανοίγει όποιος χρησιμοποιεί τον ίδιο υπολογιστή.`} />
      <div className="flex flex-wrap gap-x-6">
        <button type="button" onClick={() => onEnter(GUEST, false)} className={LINK}>Μπες χωρίς προφίλ</button>
        <OpenFile className={LINK} onFile={bytes => onEnter(importProfile(bytes), false)}>Άνοιξε αντίγραφο προφίλ</OpenFile>
      </div>
    </div>
  )
}

const solvedText = (count: number) => (count === 0 ? 'Καμία λυμένη' : count === 1 ? '1 λυμένη' : `${count} λυμένες`)
