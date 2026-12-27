import { cleanName } from './names.ts'
import { isRecord, newId, profileKey, readStored, removeStored, writeStored } from './storage.ts'
import { APPEARANCE_KEY, loadAppearance, saveAppearance } from './theme.ts'
import { loadWorkspace, saveWorkspace, WORKSPACE_KEY } from './workspace.ts'

/** Ένα παιδί σε αυτόν τον browser: τοπικό προφίλ χωρίς κωδικό ή, με @ μπροστά στο id, ο λογαριασμός που συνδέθηκε. */
export interface Profile { id: string; name: string }

export const GUEST: Profile = { id: '', name: '' }
export const isGuest = ({ id }: Profile) => id === GUEST.id

const ACCOUNT_MARK = '@'
export const isAccount = ({ id }: Profile) => id.startsWith(ACCOUNT_MARK)
export const accountProfile = ({ id, name }: { id: string; name: string }): Profile => ({ id: ACCOUNT_MARK + id, name })

export const MAX_NAME = 30
export const PROFILES_KEY = 'glossa-profiles'
const SESSION_KEY  = 'glossa-active-profile'
const ACCOUNT_NAME = 'glossa-account-name'   // για να ανοίγει ο λογαριασμός και πριν απαντήσει ο διακομιστής

const isProfile = (value: unknown): value is Profile =>
  isRecord(value) && typeof value.id === 'string' && value.id !== '' && typeof value.name === 'string' && value.name !== ''

export function loadProfiles(): Profile[] {
  const saved = readStored(PROFILES_KEY)
  return Array.isArray(saved) ? saved.filter(isProfile).map(({ id, name }) => ({ id, name })) : []
}

export function createProfile(name: string): Profile {
  const profiles = loadProfiles()
  const profile = { id: newId(profiles.map(p => p.id)), name: cleanName(name) }
  writeStored(PROFILES_KEY, [...profiles, profile])
  return profile
}

export function renameProfile(profile: Profile, name: string): Profile {
  const renamed = { ...profile, name: cleanName(name) }
  writeStored(PROFILES_KEY, loadProfiles().map(p => (p.id === profile.id ? renamed : p)))
  return renamed
}

export const removeData = (id: string) => {
  for (const key of [WORKSPACE_KEY, APPEARANCE_KEY, ACCOUNT_NAME]) removeStored(profileKey(key, id))
}

/** Νέο προφίλ με ό,τι έγραψε κάποιος χωρίς προφίλ. Το «Χωρίς προφίλ» αδειάζει, μόνο αν όλα αντιγράφηκαν. */
export function profileFromGuest(name: string): Profile {
  const profile = createProfile(name)
  const moved = saveWorkspace(loadWorkspace(GUEST.id), profile.id) && saveAppearance(loadAppearance(GUEST.id), profile.id)
  if (moved) removeData(GUEST.id)
  return profile
}

export function deleteProfile({ id }: Profile): void {
  writeStored(PROFILES_KEY, loadProfiles().filter(p => p.id !== id))
  removeData(id)
}

// Στο sessionStorage: μένει στην ανανέωση, αλλά όταν κλείσει η καρτέλα
// το επόμενο παιδί στον ίδιο υπολογιστή ξεκινά από την αρχική σελίδα.
export function loadActiveProfile(): Profile | null {
  let id: string | null = null
  try { id = sessionStorage.getItem(SESSION_KEY) } catch { /* χωρίς αποθήκευση ξεκινά από την αρχική */ }
  if (id === null) return null
  if (isAccount({ id, name: '' })) return { id, name: String(readStored(profileKey(ACCOUNT_NAME, id)) ?? 'Λογαριασμός') }
  return id === GUEST.id ? GUEST : loadProfiles().find(p => p.id === id) ?? null
}

export function saveActiveProfile(profile: Profile | null): void {
  try {
    if (profile && isAccount(profile)) writeStored(profileKey(ACCOUNT_NAME, profile.id), profile.name)
    if (profile) sessionStorage.setItem(SESSION_KEY, profile.id)
    else sessionStorage.removeItem(SESSION_KEY)
  } catch { /* βλ. παραπάνω */ }
}
