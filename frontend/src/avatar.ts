import { isRecord } from './storage.ts'

/** Πώς φαίνεται ο μαθητής: χρώμα και σήμα από έτοιμη λίστα. Χωρίς φωτογραφίες: δεν ζητάμε εικόνες από μαθητές. */
export interface AvatarLook { color: string; mark: string }

/** Κενό χρώμα: το χρώμα των κουμπιών. Κενό σήμα: το αρχικό του ονόματος. */
export const PLAIN_AVATAR: AvatarLook = { color: '', mark: '' }

// Σκούρα χρώματα, ώστε τα λευκά γράμματα να διαβάζονται σε όλα (το ελέγχει το tests/profiles.test.ts)
export const AVATAR_COLORS = [
  { color: '', name: 'Χρώμα κουμπιών' }, { color: '#7c3aed', name: 'Μοβ' }, { color: '#be185d', name: 'Φούξια' },
  { color: '#c2410c', name: 'Πορτοκαλί' }, { color: '#15803d', name: 'Πράσινο' }, { color: '#0f766e', name: 'Πετρόλ' }, { color: '#475569', name: 'Γκρι' },
]
export const AVATAR_MARKS = [
  { mark: '', name: 'Αρχικό γράμμα' }, { mark: 'Ψ', name: 'Ψ' }, { mark: 'π', name: 'π' }, { mark: 'λ', name: 'λ' },
  { mark: 'Σ', name: 'Σ' }, { mark: '∞', name: 'Άπειρο' }, { mark: '√', name: 'Ρίζα' }, { mark: '←', name: 'Εκχώρηση' },
]

/** Μόνο ό,τι υπάρχει στις λίστες· αν δεν διάλεξε τίποτα, undefined. */
export function parseAvatar(saved: unknown): AvatarLook | undefined {
  if (!isRecord(saved)) return undefined
  const color = AVATAR_COLORS.find(option => option.color === saved.color)?.color ?? ''
  const mark  = AVATAR_MARKS.find(option => option.mark === saved.mark)?.mark ?? ''
  return color || mark ? { color, mark } : undefined
}
