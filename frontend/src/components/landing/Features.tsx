import { useState, type ReactNode } from 'react'
import { MISTAKE, PRESETS, type Preset } from '../../landingContent'
import type { Appearance } from '../../theme'
import { Icon } from '../icons'
import { Tokens } from './CodeView'
import { useSeen } from './motion'

const TESTS = 6
const ownOf = ({ edit, go }: Preset): Appearance['own'] => ({ ...(edit && { edit }), ...(go && { go }) })

/** Τα τρία που αξίζει να ξέρεις πριν το δοκιμάσεις. Κάθε σκηνή παίζει όταν φανεί και ξανά όταν την πατήσεις. */
export function Features({ exercises, appearance, onAppearance }: {
  exercises: number; appearance: Appearance; onAppearance: (appearance: Appearance) => void
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2">
      <Feature className="lg:col-span-2 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-12" title="Σου λέει τι έκανες λάθος, στα ελληνικά"
        text="Βλέπεις τη γραμμή και τον λόγο.">
        <Scene label="Δες ξανά το λάθος">
          <span className="block whitespace-nowrap rounded-2xl bg-term px-4 py-5 font-mono text-[15px] sm:px-6 sm:text-[22px]">
            <span className="pr-4 text-mute">{MISTAKE.line}</span>
            <span className="squiggle"><Tokens text={MISTAKE.code} /></span>
          </span>
          <span className="speech speech-up pop-late mt-4 inline-block text-[17px] sm:text-xl"><strong className="text-bad">Γραμμή {MISTAKE.line}.</strong> {MISTAKE.message}</span>
        </Scene>
      </Feature>
      <Feature title={`${exercises ? `${exercises} ασκήσεις` : 'Ασκήσεις'} που διορθώνονται αμέσως`} text="Λύνεις, πατάς έλεγχο και βλέπεις ποια τεστ πέρασες.">
        <Scene label="Δες ξανά τον έλεγχο">
          <span className="grid grid-cols-6 gap-2 sm:gap-3">
            {Array.from({ length: TESTS }, (_, i) => (
              <span key={i} className="tick flex aspect-square items-center justify-center rounded-full bg-ok text-edit" style={{ animationDelay: `${200 + i * 160}ms` }}>{Icon.check}</span>
            ))}
          </span>
        </Scene>
      </Feature>
      <Feature title="Παίρνει το χρώμα που θέλεις" text="Πάτα ένα και θα αλλάξει όλη η σελίδα.">
        <div role="group" aria-label="Χρώματα" className="grid grid-cols-6 gap-2 sm:gap-3">
          {PRESETS.map(preset => {
            const own = ownOf(preset)
            const chosen = appearance.base === preset.base && appearance.own.edit === own.edit && appearance.own.go === own.go
            return (
              <button key={preset.name} type="button" aria-label={preset.name} title={preset.name} aria-pressed={chosen}
                onClick={() => onAppearance({ ...appearance, base: preset.base, own })}
                className={`swatch aspect-square rounded-full border-2 ${chosen ? 'border-ink' : 'border-rule'}`}
                style={{ background: `linear-gradient(135deg, ${preset.swatch[0]} 50%, ${preset.swatch[1]} 50%)` }} />
            )
          })}
        </div>
      </Feature>
    </div>
  )
}

const Feature = ({ title, text, className = '', children }: { title: string; text: string; className?: string; children: ReactNode }) => (
  <section className={`flex flex-col justify-between gap-7 rounded-[28px] bg-side p-6 sm:p-9 ${className}`}>
    <div>
      <h2 className="display text-balance text-[clamp(30px,3.6vw,46px)] font-bold leading-[1.02]">{title}</h2>
      <p className="pt-3 text-lg text-mute">{text}</p>
    </div>
    {children}
  </section>
)

function Scene({ label, children }: { label: string; children: ReactNode }) {
  const [ref, seen] = useSeen<HTMLButtonElement>(0.6)
  const [plays, setPlays] = useState(0)
  return (
    <button ref={ref} type="button" aria-label={label} onClick={() => setPlays(plays + 1)} className="block w-full min-w-0 text-left">
      <span key={plays} className={`block ${seen ? 'scene-on' : 'scene-off'}`}>{children}</span>
    </button>
  )
}
