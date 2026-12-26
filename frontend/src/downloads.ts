export type SystemId = 'mac' | 'windows'
export interface System { id: SystemId; name: string; detail: string; url?: string }

/** Τα πακέτα της εφαρμογής. Όποιο δεν έχει διεύθυνση στο build εμφανίζεται ως «Ετοιμάζεται». */
const env: Partial<ImportMetaEnv> = import.meta.env ?? {}
export const DOWNLOADS: System[] = [
  { id: 'mac',     name: 'Mac',     detail: 'Με επεξεργαστή Apple (M1 και μετά)', url: env.VITE_DOWNLOAD_MAC },
  { id: 'windows', name: 'Windows', detail: '64-bit', url: env.VITE_DOWNLOAD_WINDOWS },
]

/** Το iPad δηλώνει Mac, αλλά έχει οθόνη αφής. */
export function systemOf(userAgent: string, touchPoints: number): SystemId | null {
  if (/Android|iPhone|iPad|CrOS/.test(userAgent)) return null
  if (/Macintosh/.test(userAgent)) return touchPoints > 1 ? null : 'mac'
  return /Windows/.test(userAgent) ? 'windows' : null
}
export const visitorSystem = () => systemOf(navigator.userAgent, navigator.maxTouchPoints)
