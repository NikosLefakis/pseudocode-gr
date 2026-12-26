/** Κοινοί κανόνες για τα ονόματα που γράφει ο μαθητής: προφίλ και προγράμματα. */
// NFC: το macOS δίνει στα ονόματα αρχείων τον τόνο ως χωριστό χαρακτήρα
export const cleanName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ')

const same = (a: string, b: string) => a.toLocaleLowerCase('el') === b.toLocaleLowerCase('el')
const isTaken = (name: string, taken: string[]) => taken.some(other => same(other, name))

/** Γιατί δεν μπορεί να χρησιμοποιηθεί το όνομα, ή null αν μπορεί. */
export function nameProblem(name: string, taken: string[], max: number): string | null {
  const wanted = cleanName(name)
  if (!wanted) return 'Γράψε ένα όνομα.'
  if (wanted.length > max) return `Το όνομα χωράει έως ${max} χαρακτήρες.`
  return isTaken(wanted, taken) ? 'Υπάρχει ήδη αυτό το όνομα. Διάλεξε άλλο.' : null
}

/** Το ίδιο το όνομα αν είναι ελεύθερο, αλλιώς «όνομα 2», «όνομα 3»… χωρίς να ξεπερνά το όριο. */
export function freeName(wanted: string, taken: string[], max: number): string {
  const name = cleanName(wanted).slice(0, max).trim()
  if (!isTaken(name, taken)) return name
  for (let n = 2; ; n++) {
    const numbered = `${name.slice(0, max - String(n).length - 1).trim()} ${n}`
    if (!isTaken(numbered, taken)) return numbered
  }
}
