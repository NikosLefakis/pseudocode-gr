/** Αρχεία από και προς τον υπολογιστή του μαθητή. */
export const MAX_CODE = 50_000   // όσο δέχεται και ο διακομιστής (backend/main.py)

/** Παλιά ελληνικά αρχεία των Windows δεν είναι UTF-8. */
export function decodeText(bytes: ArrayBuffer): string {
  let text: string
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  catch { text = new TextDecoder('windows-1253').decode(bytes) }
  return text.normalize('NFC').replace(/\r\n?/g, '\n')
}

/** Ο κώδικας του αρχείου· σηκώνει Error με μήνυμα για τον μαθητή. */
export function readProgram(bytes: ArrayBuffer): string {
  const code = decodeText(bytes)
  if (code.includes('\0')) throw new Error('Αυτό το αρχείο δεν είναι κείμενο. Διάλεξε ένα αρχείο .gls ή .txt.')
  if (code.length > MAX_CODE) throw new Error('Το αρχείο είναι πολύ μεγάλο για πρόγραμμα.')
  return code
}

export const titleFromFile = (fileName: string) => fileName.replace(/\.[^.]*$/, '')

/** Χωρίς τους χαρακτήρες που απαγορεύουν τα λειτουργικά στα ονόματα αρχείων. */
export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|\p{Cc}]+/gu, '-').replace(/^\.+/, '')

export function download(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: safeFileName(fileName) })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)   // το παράθυρο αποθήκευσης μπορεί να μείνει ανοιχτό
}
