import { isRecord, profileKey, readStored, removeStored, writeStored } from './storage.ts'
import { APPEARANCE_KEY } from './theme.ts'
import { WORKSPACE_KEY } from './workspace.ts'

/** Ένα παιδί σε αυτόν τον browser. Δεν είναι λογαριασμός: δεν έχει κωδικό και δεν φτάνει στον διακομιστή. */
export interface Profile { id: string; name: string }

export const GUEST: Profile = { id: '', name: '' }
export const isGuest = ({ id }: Profile) => id === GUEST.id

export const MAX_NAME = 30
const PROFILES_KEY = 'glossa-profiles'
const SESSION_KEY  = 'glossa-active-profile'

const isProfile = (value: unknown): value is Profile =>
  isRecord(value) && typeof value.id === 'string' && value.id !== '' && typeof value.name === 'string' && value.name !== ''

export function loadProfiles(): Profile[] {
  const saved = readStored(PROFILES_KEY)
  return Array.isArray(saved) ? saved.filter(isProfile).map(({ id, name }) => ({ id, name })) : []
}

const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** Γιατί δεν μπορεί να χρησιμοποιηθεί το όνομα, ή null αν μπορεί. */
export function nameProblem(name: string, profiles: Profile[]): string | null {
  const wanted = cleanName(name)
  if (!wanted) return 'Γράψε ένα όνομα.'
  if (wanted.length > MAX_NAME) return `Το όνομα χωράει έως ${MAX_NAME} χαρακτήρες.`
  const taken = profiles.some(p => p.name.toLocaleLowerCase('el') === wanted.toLocaleLowerCase('el'))
  return taken ? 'Υπάρχει ήδη προφίλ με αυτό το όνομα. Διάλεξε άλλο.' : null
}

export function createProfile(name: string): Profile {
  const profiles = loadProfiles()
  let id = Date.now()
  while (profiles.some(p => p.id === String(id))) id++
  const profile = { id: String(id), name: cleanName(name) }
  writeStored(PROFILES_KEY, [...profiles, profile])
  return profile
}

export function deleteProfile({ id }: Profile): void {
  writeStored(PROFILES_KEY, loadProfiles().filter(p => p.id !== id))
  for (const key of [WORKSPACE_KEY, APPEARANCE_KEY]) removeStored(profileKey(key, id))
}

// Στο sessionStorage: μένει στην ανανέωση, αλλά όταν κλείσει η καρτέλα
// το επόμενο παιδί στον ίδιο υπολογιστή ξεκινά από την αρχική σελίδα.
export function loadActiveProfile(): Profile | null {
  let id: string | null = null
  try { id = sessionStorage.getItem(SESSION_KEY) } catch { /* χωρίς αποθήκευση ξεκινά από την αρχική */ }
  if (id === null) return null
  return id === GUEST.id ? GUEST : loadProfiles().find(p => p.id === id) ?? null
}

export function saveActiveProfile(profile: Profile | null): void {
  try {
    if (profile) sessionStorage.setItem(SESSION_KEY, profile.id)
    else sessionStorage.removeItem(SESSION_KEY)
  } catch { /* βλ. παραπάνω */ }
}
