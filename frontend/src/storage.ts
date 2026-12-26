// Ο browser μπορεί να μην επιτρέπει αποθήκευση (ιδιωτική περιήγηση, γεμάτος χώρος):
// τότε η εφαρμογή δουλεύει κανονικά, απλώς δεν θυμάται.
export function readStored(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null }
}

export function writeStored(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* βλ. παραπάνω */ }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
