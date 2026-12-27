export interface System { id: 'mac' | 'windows'; name: string; detail: string; url?: string }

/** Τα πακέτα της εφαρμογής. Όποιο δεν έχει διεύθυνση στο build εμφανίζεται ως «Ετοιμάζεται». */
const env: Partial<ImportMetaEnv> = import.meta.env ?? {}
export const DOWNLOADS: System[] = [
  { id: 'mac',     name: 'Mac',     detail: 'M1 και νεότερα', url: env.VITE_DOWNLOAD_MAC },
  { id: 'windows', name: 'Windows', detail: '64-bit', url: env.VITE_DOWNLOAD_WINDOWS },
]
