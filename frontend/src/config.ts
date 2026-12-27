export const API = import.meta.env.VITE_API_URL || ''
export const IS_DESKTOP = import.meta.env.MODE === 'desktop'

/** Η διεύθυνση που μπαίνει στους συνδέσμους κοινοποίησης. */
export const SITE = IS_DESKTOP ? 'https://pseudocode-gr.vercel.app' : window.location.origin

/** Πού μένουν τα προφίλ, για κείμενα όπως «σε αυτόν τον …». */
export const STORAGE_PLACE = IS_DESKTOP ? 'υπολογιστή' : 'browser'

// Στο site από CDN, ώστε ο Monaco να μένει έξω από το bundle· στην εφαρμογή μέσα στο πακέτο, για χρήση χωρίς ίντερνετ
export const MONACO_URL = IS_DESKTOP ? '/vs' : 'https://cdn.jsdelivr.net/npm/monaco-editor@0.50.0/min/vs'

export function executeSocketUrl(): string {
  const base = API || window.location.origin
  return `${base.replace(/^http/, 'ws')}/ws/execute`
}
