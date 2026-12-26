// Ο browser μπορεί να μην επιτρέπει αποθήκευση (ιδιωτική περιήγηση, γεμάτος χώρος):
// τότε η εφαρμογή δουλεύει κανονικά, απλώς δεν θυμάται.
export function readStored(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

export function writeStored(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* βλ. παραπάνω */ }
}

export function removeStored(key: string): void {
  try { localStorage.removeItem(key) } catch { /* βλ. παραπάνω */ }
}

/** Κάθε προφίλ έχει δικό του κλειδί· χωρίς προφίλ μένει το σκέτο. */
export const profileKey = (key: string, profileId: string) => (profileId ? `${key}:${profileId}` : key)

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
