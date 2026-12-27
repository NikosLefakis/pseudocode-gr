import { useState } from 'react'
import { useColors } from '../../hooks'
import type { InfoPage } from '../../pages'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE, loadAppearance, type Appearance } from '../../theme'
import { InfoScreen } from '../info/InfoScreen'
import { Landing } from './Landing'
import { Swatches } from './Swatches'

// Το site ανοίγει φωτεινό· όποιος θέλει άλλο χρώμα το αλλάζει από πάνω δεξιά
const LIGHT: Appearance = { ...INITIAL_APPEARANCE, base: 'light' }

export interface Colors { appearance: Appearance; onAppearance: (appearance: Appearance) => void }

/** Το δημόσιο site: αρχική και σελίδες πληροφοριών, με κοινά χρώματα. */
export function Site({ page, go, profile, onEnter }: {
  page: InfoPage | null; go: (page: InfoPage | null) => void; profile: Profile | null; onEnter: (profile: Profile) => void
}) {
  const [appearance, onAppearance] = useState(() => (profile ? loadAppearance(profile.id) : LIGHT))
  useColors(appearance)
  const colors = { appearance, onAppearance }
  return page
    ? <InfoScreen page={page} go={go} tools={<Swatches {...colors} />} />
    : <Landing go={go} onEnter={onEnter} {...colors} />
}
