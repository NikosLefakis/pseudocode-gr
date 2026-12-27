/** Έτοιμοι συνδυασμοί χρωμάτων για την αρχική σελίδα. */
export interface Preset { name: string; base: 'dark' | 'light'; edit?: string; go?: string; swatch: [string, string] }
export const PRESETS: Preset[] = [
  { name: 'Σκούρο', base: 'dark', swatch: ['#0f172a', '#2563eb'] },
  { name: 'Φωτεινό', base: 'light', swatch: ['#ffffff', '#2563eb'] },
  { name: 'Μαύρο', base: 'dark', edit: '#000000', go: '#ffd400', swatch: ['#000000', '#ffd400'] },
  { name: 'Χαρτί', base: 'light', edit: '#f6edda', go: '#8a3b12', swatch: ['#f6edda', '#8a3b12'] },
  { name: 'Θάλασσα', base: 'dark', edit: '#063742', go: '#2dd4bf', swatch: ['#063742', '#2dd4bf'] },
  { name: 'Ροζ', base: 'light', edit: '#ffe3ec', go: '#be123c', swatch: ['#ffe3ec', '#be123c'] },
]
