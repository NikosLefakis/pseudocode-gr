/** Οι σελίδες πληροφοριών και οι διευθύνσεις τους. */
export type InfoPage = 'terms' | 'privacy' | 'cookies' | 'about' | 'contact'
export interface PageLink { id: InfoPage; name: string; path: string }

export const PAGES: PageLink[] = [
  { id: 'terms',   name: 'Όροι χρήσης', path: '/oroi' },
  { id: 'privacy', name: 'Απόρρητο',    path: '/aporrito' },
  { id: 'cookies', name: 'Cookies',     path: '/cookies' },
  { id: 'about',   name: 'Σχετικά',     path: '/sxetika' },
  { id: 'contact', name: 'Επικοινωνία', path: '/epikoinonia' },
]
// Οι όροι, τα cookies και η φόρμα αφορούν το site· η εφαρμογή υπολογιστή δεν μιλά με διακομιστή
export const DESKTOP_PAGES = PAGES.filter(({ id }) => id === 'privacy' || id === 'about')

/** Η σελίδα μιας διεύθυνσης. Ό,τι δεν υπάρχει πάει στην αρχική. */
export const pageAt = (path: string): InfoPage | null =>
  PAGES.find(page => page.path === path.toLowerCase().replace(/\/+$/, ''))?.id ?? null
