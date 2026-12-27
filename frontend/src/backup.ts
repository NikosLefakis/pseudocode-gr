import { decodeText } from './files.ts'
import { cleanName, freeName } from './names.ts'
import { createProfile, deleteProfile, loadProfiles, MAX_NAME, type Profile } from './profiles.ts'
import { isRecord } from './storage.ts'
import { loadAppearance, parseAppearance, saveAppearance } from './theme.ts'
import { loadWorkspace, parseWorkspace, saveWorkspace } from './workspace.ts'

/** Ένα προφίλ ολόκληρο σε αρχείο, για άλλον υπολογιστή ή για να μη χαθεί. */
const FORMAT  = 'pseudocode.gr/profile'   // το παλιό όνομα μένει: το έχουν όσα αντίγραφα έχουν ήδη κατέβει
const VERSION = 1

export const backupName = ({ name }: Profile) => `${name || 'Χωρίς προφίλ'} - pseudocode.json`

export const exportProfile = ({ id, name }: Profile): string => JSON.stringify(
  { format: FORMAT, version: VERSION, name, workspace: loadWorkspace(id), appearance: loadAppearance(id) }, null, 1)

/** Φτιάχνει νέο προφίλ από αντίγραφο, χωρίς να πειράξει τα υπάρχοντα. Σηκώνει Error με μήνυμα για τον μαθητή. */
export function importProfile(bytes: ArrayBuffer): Profile {
  let saved: unknown
  try { saved = JSON.parse(decodeText(bytes)) } catch { /* ελέγχεται αμέσως παρακάτω */ }
  if (!isRecord(saved) || saved.format !== FORMAT) throw new Error('Αυτό το αρχείο δεν είναι αντίγραφο προφίλ.')
  if (saved.version !== VERSION) throw new Error('Το αντίγραφο είναι από νεότερη έκδοση της εφαρμογής.')
  const wanted = typeof saved.name === 'string' ? cleanName(saved.name) : ''
  const profile = createProfile(freeName(wanted || 'Μαθητής', loadProfiles().map(p => p.name), MAX_NAME))
  const stored = saveWorkspace(parseWorkspace(saved.workspace), profile.id)
    && saveAppearance(parseAppearance(saved.appearance), profile.id)
  if (stored) return profile
  deleteProfile(profile)
  throw new Error('Δεν υπάρχει χώρος αποθήκευσης για αυτό το προφίλ.')
}
