import { useRef, useState } from 'react'
import type { Library } from '../../hooks'
import { groupByCategory, type GlossaFile } from '../../library'
import type { Profile } from '../../profiles'
import { PanelButton } from '../ui'
import { Entry } from './Entry'

const FIRST_CHOICE = 'Χαρακτηρισμός Βαθμού'

/** Διαλέγεις άσκηση, διαβάζεις τι ζητά και μπαίνεις κατευθείαν σε αυτήν. */
export function Exercises({ library, onEnter }: {
  library: Library; onEnter: (profile: Profile, isNew: boolean, fileId?: string) => void
}) {
  const exercises = library.files.filter(f => f.kind === 'exercise')
  const [chosenId, setChosenId] = useState<string | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const chosen = exercises.find(f => f.id === chosenId) ?? exercises.find(f => f.title === FIRST_CHOICE) ?? exercises[0]
  const choose = (file: GlossaFile) => {
    setChosenId(file.id)
    panel.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
      <div className="self-start">
        {library.status === 'loading' && <p className="text-lg text-mute">Φόρτωση ασκήσεων…</p>}
        {library.status === 'error' && (
          <div className="space-y-3"><p role="alert" className="text-lg">Οι ασκήσεις δεν φορτώθηκαν.</p><PanelButton onClick={library.load}>Δοκίμασε ξανά</PanelButton></div>
        )}
        {groupByCategory(exercises).map(({ name, files }) => (
          <section key={name} className="grid gap-x-6 gap-y-2 border-t border-rule py-3 last:border-b sm:grid-cols-[132px_minmax(0,1fr)]">
            <h3 className="pt-2 font-bold">{name}</h3>
            <div className="flex flex-wrap gap-2">
              {files.map(file => (
                <button key={file.id} type="button" onClick={() => choose(file)} aria-pressed={file.id === chosen?.id}
                  className={`min-h-[44px] rounded-[5px] border px-3 text-left leading-tight transition-colors
                    ${file.id === chosen?.id ? 'border-go bg-go font-semibold text-on-go' : 'border-rule hover:border-mute hover:bg-hover'}`}>
                  {file.title}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div ref={panel} className="self-start rounded-lg border border-rule bg-side p-6 lg:min-h-[500px]">
        {chosen && (
          <section aria-live="polite" className="mb-6 border-b border-rule pb-6 lg:min-h-[230px]">
            <h3 className="display text-2xl font-bold leading-tight">{chosen.title}</h3>
            <p className="pb-3 pt-1 text-mute">{chosen.difficulty}, {chosen.testCount} τεστ</p>
            <p className="whitespace-pre-line leading-snug">{chosen.text}</p>
          </section>
        )}
        <Entry onEnter={(profile, isNew) => onEnter(profile, isNew, chosen?.id)} />
      </div>
    </div>
  )
}
