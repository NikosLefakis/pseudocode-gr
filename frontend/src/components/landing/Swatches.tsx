import { PRESETS, type Preset } from '../../landingContent'
import type { Appearance } from '../../theme'
import { spreadFrom } from './motion'
import type { Colors } from './Site'

const ownOf = ({ edit, go }: Preset): Appearance['own'] => ({ ...(edit && { edit }), ...(go && { go }) })

/** Τα έτοιμα χρώματα, στην κορυφή κάθε σελίδας του site. */
export function Swatches({ appearance, onAppearance }: Colors) {
  return (
    <div role="group" aria-label="Χρώμα" className="dots">
      {PRESETS.map(preset => {
        const own = ownOf(preset)
        const chosen = appearance.base === preset.base && appearance.own.edit === own.edit && appearance.own.go === own.go
        return (
          <button key={preset.name} type="button" data-dense aria-label={preset.name} title={preset.name} aria-pressed={chosen} className="dot"
            onClick={event => spreadFrom(event.currentTarget, () => onAppearance({ ...appearance, base: preset.base, own }))}>
            <span style={{ background: `linear-gradient(90deg, ${preset.swatch[0]} 50%, ${preset.swatch[1]} 50%)` }} />
          </button>
        )
      })}
    </div>
  )
}
