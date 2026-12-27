import { CONNECTION_ERROR } from './api.ts'
import { isSame, mergeWork, parseWork, showWork, workOf, type Work } from './merge.ts'
import { isAccount, removeData, type Profile } from './profiles.ts'
import { isRecord, profileKey, readStored, removeStored, writeStored } from './storage.ts'
import { loadAppearance, saveAppearance, type Appearance } from './theme.ts'
import { loadWorkspace, saveWorkspace } from './workspace.ts'

/** Ο προαιρετικός λογαριασμός: ό,τι ζητά το site από το backend/accounts/api.py. */
export interface Account { id: string; email: string; name: string; created: number }
export interface AccountState { enabled: boolean; canReset: boolean; account: Account | null }
export interface Session { device: string; used: number; current: boolean }

export const NO_ACCOUNTS: AccountState = { enabled: false, canReset: false, account: null }
export const MIN_PASSWORD = 8

/** Το μήνυμα είναι για τον μαθητή. Το status λέει στον κώδικα τι έγινε· 0 όταν δεν απάντησε κανείς. */
export class AccountError extends Error {
  status: number
  data: unknown
  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.status = status
    this.data = data
  }
}

// Πάντα στη διεύθυνση της σελίδας, όχι στο API: αλλιώς το cookie είναι «τρίτου» και το μπλοκάρει ο Safari.
// Στο Vercel την προωθεί στο backend το vercel.json.
const ADDRESS = '/api/account'

async function ask(path: string, method: 'GET' | 'POST' | 'PUT' = 'GET', body?: object, accountId?: string): Promise<Record<string, unknown>> {
  let res: Response
  try {
    res = await fetch(ADDRESS + path, {
      method, body: body && JSON.stringify(body), credentials: 'same-origin',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(accountId && { 'X-Account': accountId }) },
    })
  } catch { throw new AccountError(CONNECTION_ERROR, 0) }
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) throw new AccountError(isRecord(data) && typeof data.detail === 'string' ? data.detail : 'Κάτι πήγε στραβά. Δοκίμασε ξανά σε λίγο.', res.status, data)
  if (!isRecord(data)) throw new AccountError(CONNECTION_ERROR, 0)   // π.χ. σελίδα HTML από ενδιάμεσο διακομιστή
  return data
}

const stateOf = (data: Record<string, unknown>): AccountState =>
  ({ enabled: data.enabled === true, canReset: data.can_reset === true, account: data.account as Account | null })

export interface Credentials { email: string; password: string; remember: boolean }
export const fetchAccount   = async () => stateOf(await ask(''))
export const signUp         = async (body: Credentials & { name: string }) => stateOf(await ask('/signup', 'POST', body))
export const logIn          = async (body: Credentials) => stateOf(await ask('/login', 'POST', body))
export const logOut         = async () => stateOf(await ask('/logout', 'POST'))
export const askReset       = (email: string) => ask('/forgot', 'POST', { email })
export const resetPassword  = async (token: string, password: string) => stateOf(await ask('/reset', 'POST', { token, password }))

/** Οι ενέργειες ενός συνδεδεμένου λογαριασμού. */
export const accountApi = (id: string) => ({
  rename:         async (name: string) => stateOf(await ask('/name', 'POST', { name }, id)),
  changeEmail:    async (email: string, password: string) => stateOf(await ask('/email', 'POST', { email, password }, id)),
  changePassword: (current: string, password: string) => ask('/password', 'POST', { current, password }, id),
  sessions:       async () => (await ask('/sessions', 'GET', undefined, id)).sessions as Session[],
  logOutOthers:   () => ask('/logout-others', 'POST', undefined, id),
  remove:         async (password: string) => stateOf(await ask('/delete', 'POST', { password }, id)),
})

/* ── Η δουλειά του μαθητή ─────────────────────────────────────────────────── */
/** Ό,τι είχαν κοινό αυτή η συσκευή και ο λογαριασμός την τελευταία φορά. */
export interface Synced { version: number; work: Work | null }

const SYNCED_KEY  = 'glossa-synced'
const accountId   = ({ id }: Profile) => id.slice(1)
const parseSaved  = (data: unknown): Synced =>
  isRecord(data) && typeof data.version === 'number' ? { version: data.version, work: parseWork(data.data) } : { version: 0, work: null }

export function loadSynced(profile: Profile): Synced {
  const saved = readStored(profileKey(SYNCED_KEY, profile.id))
  return isRecord(saved) ? parseSaved({ version: saved.version, data: saved.work }) : { version: 0, work: null }
}
export const saveSynced = (profile: Profile, synced: Synced) => writeStored(profileKey(SYNCED_KEY, profile.id), synced)

export const pullWork = async (profile: Profile): Promise<Synced> => parseSaved(await ask('/data', 'GET', undefined, accountId(profile)))

/** Στέλνει τη δουλειά. Αν στο μεταξύ έστειλε άλλη συσκευή, δεν γράφεται τίποτα και επιστρέφει εκείνη ως `newer`. */
export async function pushWork(profile: Profile, version: number, work: Work): Promise<{ synced: Synced } | { newer: Synced }> {
  try {
    const { version: next } = await ask('/data', 'PUT', { version, data: work }, accountId(profile))
    return { synced: { version: next as number, work } }
  } catch (e) {
    if (e instanceof AccountError && e.status === 409) return { newer: parseSaved(e.data) }
    throw e
  }
}

const localWork = (id: string) => workOf(loadWorkspace(id), loadAppearance(id))

/**
 * Φέρνει τον λογαριασμό σε αυτή τη συσκευή πριν ανοίξει. Αν δοθεί `from`, μπαίνει μέσα και η δουλειά εκείνου του προφίλ.
 * Ό,τι δεν έχει φτάσει ακόμη στον λογαριασμό το στέλνει ο συγχρονισμός, μόλις ανοίξει το περιβάλλον.
 */
export async function bringAccount(profile: Profile, appearance: Appearance, from: Profile | null): Promise<void> {
  const [before, theirs] = [loadSynced(profile), await pullWork(profile)]
  // Χωρίς κοινή αρχή δεν υπάρχει εδώ τίποτα του λογαριασμού. Αλλιώς μπορεί να έμειναν αλλαγές από σύνδεση που έληξε.
  const here = before.work && mergeWork(before.work, localWork(profile.id), theirs.work ?? before.work)
  let work = here ?? theirs.work ?? { ...localWork(''), programs: [], codes: {}, solved: [], appearance }
  if (from) work = { ...mergeWork(null, work, localWork(from.id)), appearance: work.appearance }
  const { appearance: colors, ...rest } = work
  const stored = saveWorkspace({ ...loadWorkspace(profile.id), ...rest }, profile.id) && saveAppearance(colors, profile.id) && saveSynced(profile, theirs)
  if (!stored) throw new AccountError('Αυτός ο browser δεν επιτρέπει αποθήκευση ή δεν έχει χώρο.', 0)
}

/** Σβήνει τον λογαριασμό από αυτή τη συσκευή: το επόμενο παιδί στον ίδιο υπολογιστή δεν βρίσκει τίποτα. */
export function forgetAccount(profile: Profile): void {
  if (!isAccount(profile)) return
  removeData(profile.id)
  removeStored(profileKey(SYNCED_KEY, profile.id))
}

/** Στέλνει ό,τι δεν έχει φτάσει ακόμη στον λογαριασμό, πριν σβηστεί από εδώ. Σηκώνει AccountError αν δεν γίνεται. */
export async function flushWork(profile: Profile): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const [before, mine] = [loadSynced(profile), localWork(profile.id)]
    if (isSame(before.work, mine)) return
    const result = await pushWork(profile, before.version, mine)
    if ('synced' in result) { saveSynced(profile, result.synced); return }
    const { newer } = result
    const merged = newer.work ? mergeWork(before.work, mine, newer.work) : mine
    saveWorkspace(showWork(loadWorkspace(profile.id), merged), profile.id)
    saveAppearance(merged.appearance, profile.id)
    saveSynced(profile, newer)
  }
  throw new AccountError('Άλλη συσκευή αλλάζει τα προγράμματά σου αυτή τη στιγμή. Δοκίμασε ξανά σε λίγο.', 409)
}
