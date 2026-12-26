import { OWN_PRESET, PRESETS, type Preset } from '../../landingContent'
import { colorsFor, type Appearance } from '../../theme'
import { Tokens } from './CodeView'

const SAMPLE = ['ΔΙΑΒΑΣΕ x', 'ΑΝ x > 10 ΤΟΤΕ', "  ΓΡΑΨΕ 'ναι'", 'ΑΛΛΙΩΣ', "  ΓΡΑΨΕ 'όχι'", 'ΤΕΛΟΣ_ΑΝ']

const ownOf = ({ edit, go }: Preset): Appearance['own'] => ({ ...(edit && { edit }), ...(go && { go }) })
const sameColors = (a: Appearance, b: Pick<Appearance, 'base' | 'own'>) =>
  a.base === b.base && a.own.edit === b.own.edit && a.own.go === b.own.go

/** Κάθε λωρίδα είναι ο ίδιος κώδικας με άλλα χρώματα. Η επιλογή βάφει όλη τη σελίδα. */
export function ColorStrips({ appearance, onChange }: { appearance: Appearance; onChange: (appearance: Appearance) => void }) {
  const isPreset = PRESETS.some(preset => sameColors(appearance, { base: preset.base, own: ownOf(preset) }))
  const own = !isPreset && appearance.own.edit ? appearance.own.edit : OWN_PRESET
  return (
    <div role="group" aria-label="Χρώματα" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:flex lg:h-[340px]">
      {PRESETS.map(preset => {
        const look = { base: preset.base, own: ownOf(preset) }
        const chosen = sameColors(appearance, look)
        return (
          <button key={preset.name} type="button" aria-pressed={chosen} onClick={() => onChange({ ...appearance, ...look })}
            className={`strip ${chosen ? 'strip-chosen' : ''}`} style={variables(look)}>
            <Sample name={preset.name} chosen={chosen} />
          </button>
        )
      })}
      <label className={`strip relative cursor-pointer ${isPreset ? '' : 'strip-chosen'}`} style={variables({ base: 'dark', own: { edit: own } })}>
        <Sample name="Δικό σου" chosen={!isPreset} />
        <input type="color" value={own} aria-label="Διάλεξε δικό σου χρώμα" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          onChange={e => onChange({ ...appearance, base: 'dark', own: { edit: e.target.value } })} />
      </label>
    </div>
  )
}

const variables = (look: Pick<Appearance, 'base' | 'own'>) =>
  Object.fromEntries(Object.entries(colorsFor(look).colors).map(([name, value]) => [`--${name}`, value]))

const Sample = ({ name, chosen }: { name: string; chosen: boolean }) => (
  <>
    <span className="block whitespace-pre font-mono text-[13px] leading-[1.9]" aria-hidden="true">
      {SAMPLE.map(line => <span key={line} className="block"><Tokens text={line} /></span>)}
    </span>
    <span className="flex items-end justify-between gap-2">
      <span className="display text-xl font-bold leading-none">{name}</span>
      <span aria-hidden="true" className={`h-5 w-5 shrink-0 rounded-full bg-go ${chosen ? 'ring-2 ring-ink ring-offset-2 ring-offset-edit' : ''}`} />
    </span>
  </>
)
