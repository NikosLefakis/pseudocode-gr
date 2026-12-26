import { useId, useState, type FormEvent } from 'react'
import { STORAGE_PLACE } from '../../config'
import { createProfile, GUEST, loadProfiles, MAX_NAME, nameProblem, type Profile } from '../../profiles'
import { loadWorkspace } from '../../workspace'
import { Icon } from '../icons'

/** Επιλογή υπάρχοντος προφίλ, νέο προφίλ ή είσοδος χωρίς προφίλ. */
export function Entry({ onEnter }: { onEnter: (profile: Profile, isNew: boolean) => void }) {
  const id = useId()
  const [profiles] = useState(loadProfiles)
  const [name, setName]       = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = nameProblem(name, loadProfiles())
    if (found) setProblem(found)
    else onEnter(createProfile(name), true)
  }
  return (
    <div className="space-y-4">
      {profiles.length > 0 && (
        <section aria-labelledby={`${id}-who`}>
          <h2 id={`${id}-who`} className="pb-2 font-bold">Διάλεξε το προφίλ σου</h2>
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
      <form onSubmit={submit} noValidate>
        <label htmlFor={`${id}-name`} className="block pb-2 font-bold">{profiles.length ? 'Νέο προφίλ' : 'Πώς σε λένε;'}</label>
        <div className="flex gap-2">
          <input id={`${id}-name`} value={name} maxLength={MAX_NAME} autoComplete="off" placeholder="Όνομα ή ψευδώνυμο"
            onChange={e => { setName(e.target.value); setProblem(null) }}
            aria-invalid={Boolean(problem)} aria-describedby={`${id}-help`}
            className="h-12 min-w-0 flex-1 rounded-[5px] border border-mute bg-term px-3 placeholder:text-mute" />
          <button type="submit" className="cta min-h-[48px] shrink-0 px-5 sm:px-7">Ξεκίνα</button>
        </div>
        <p id={`${id}-help`} role={problem ? 'alert' : undefined} className={`pt-2 text-sm ${problem ? 'text-bad' : 'text-mute'}`}>
          {problem ?? `Μένει μόνο σε αυτόν τον ${STORAGE_PLACE} και δεν έχει κωδικό: το ανοίγει όποιος χρησιμοποιεί τον ίδιο υπολογιστή.`}
        </p>
      </form>
      <button type="button" onClick={() => onEnter(GUEST, false)} className="min-h-[44px] font-semibold text-kw underline decoration-1 underline-offset-4 hover:decoration-2">
        Μπες χωρίς προφίλ
      </button>
    </div>
  )
}

const solvedText = (count: number) => (count === 0 ? 'Καμία λυμένη' : count === 1 ? '1 λυμένη' : `${count} λυμένες`)
