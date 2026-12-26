import { useId, useState } from 'react'
import { STORAGE_PLACE } from '../../config'
import { createProfile, GUEST, loadProfiles, MAX_NAME, type Profile } from '../../profiles'
import { loadWorkspace } from '../../workspace'
import { Icon } from '../icons'
import { NameForm } from '../NameForm'

/** Δημιουργία προφίλ ή είσοδος χωρίς προφίλ. Όποιος έχει ήδη προφίλ σε αυτή τη συσκευή το βλέπει πρώτο. */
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
      <NameForm label="Δημιουργία προφίλ" action="Δημιουργία" max={MAX_NAME} placeholder="Όνομα ή ψευδώνυμο"
        taken={() => loadProfiles().map(p => p.name)} onSubmit={name => onEnter(createProfile(name), true)}
        help={`Δεν έχει κωδικό και μένει μόνο σε αυτόν τον ${STORAGE_PLACE}.`} />
      <p aria-hidden="true" className="flex items-center gap-3 text-mute before:h-px before:flex-1 before:bg-rule after:h-px after:flex-1 after:bg-rule">ή</p>
      <button type="button" onClick={() => onEnter(GUEST, false)}
        className="min-h-[48px] w-full rounded-[5px] border border-mute font-bold hover:bg-hover">Σύνδεση χωρίς προφίλ</button>
    </div>
  )
}

const solvedText = (count: number) => (count === 0 ? 'Καμία λυμένη' : count === 1 ? '1 λυμένη' : `${count} λυμένες`)
