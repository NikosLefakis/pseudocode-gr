// Ο browser μπορεί να μην επιτρέπει αποθήκευση (ιδιωτική περιήγηση, γεμάτος χώρος):
// τότε η εφαρμογή δουλεύει κανονικά, απλώς δεν θυμάται.
export function readStored(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

/** Επιστρέφει αν αποθηκεύτηκε, ώστε να μπορεί να το μάθει ο μαθητής. */
export function writeStored(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}

export function removeStored(key: string): void {
  try { localStorage.removeItem(key) } catch { /* βλ. παραπάνω */ }
}

/** Κάθε προφίλ έχει δικό του κλειδί· χωρίς προφίλ μένει το σκέτο. */
export const profileKey = (key: string, profileId: string) => (profileId ? `${key}:${profileId}` : key)

/** Αναγνωριστικό από την ώρα, διαφορετικό από όσα υπάρχουν. */
export function newId(taken: string[], now = Date.now()): string {
  let id = now
  while (taken.includes(String(id))) id++
  return String(id)
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
