/** Τα παραδείγματα της αρχικής σελίδας. Τα μηνύματα είναι αυτά που δίνει ο διερμηνευτής. */
export interface Mistake { title: string; code: string; line: number; message: string }

export const MISTAKES: Mistake[] = [
  {
    title: 'Ξέχασες τη δήλωση',
    code: `ΠΡΟΓΡΑΜΜΑ Τιμή
ΜΕΤΑΒΛΗΤΕΣ
  ΠΡΑΓΜΑΤΙΚΕΣ: τιμή
ΑΡΧΗ
  τιμή <- 50
  τελική <- τιμή * 1.24
  ΓΡΑΨΕ τελική
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`,
    line: 6, message: "Μη δηλωμένη μεταβλητή: 'τελική'",
  },
  {
    title: 'Ξέχασες την αρχική τιμή',
    code: `ΠΡΟΓΡΑΜΜΑ Μετρητής
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: i, πλήθος
ΑΡΧΗ
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 5
    πλήθος <- πλήθος + 1
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`,
    line: 6, message: "Η μεταβλητή 'πλήθος' χρησιμοποιείται πριν πάρει τιμή",
  },
  {
    title: 'Βγήκες από τον πίνακα',
    code: `ΠΡΟΓΡΑΜΜΑ Εβδομάδα
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: Θ[7], i
ΑΡΧΗ
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 8
    Θ[i] <- 0
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`,
    line: 6, message: "Εκτός ορίων πίνακα 'Θ': Θ[8]",
  },
  {
    title: 'Έβαλες δεκαδικό σε ακέραια',
    code: `ΠΡΟΓΡΑΜΜΑ Μέσος
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: α, β, μέσος
ΑΡΧΗ
  α <- 7
  β <- 10
  μέσος <- (α + β) / 2
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`,
    line: 7, message: "Η μεταβλητή 'μέσος' είναι ΑΚΕΡΑΙΑ και δεν δέχεται τιμή τύπου ΠΡΑΓΜΑΤΙΚΗ. Χρησιμοποίησε DIV ή Α_Μ.",
  },
]

/** Άθροισμα κάθε γραμμής ενός πίνακα 3×4. */
export const GRADES = [[15, 18, 12, 17], [9, 14, 16, 11], [19, 20, 17, 18]]
export const SUMS_CODE = `ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 3
  Σ[i] <- 0
  ΓΙΑ j ΑΠΟ 1 ΜΕΧΡΙ 4
    Σ[i] <- Σ[i] + Β[i,j]
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ`
export const SUMS_LINE = 4
export const SUMS_STEPS = GRADES.length * GRADES[0].length

/** Τι έχει ο πίνακας Σ αφού προστεθούν τα πρώτα `added` κελιά· null όπου δεν έφτασε ακόμα. */
export function rowSums(added: number): (number | null)[] {
  const columns = GRADES[0].length
  return GRADES.map((row, i) => {
    const cells = Math.min(columns, added - i * columns)
    return cells <= 0 ? null : row.slice(0, cells).reduce((sum, grade) => sum + grade, 0)
  })
}

export interface Preset { name: string; base: 'dark' | 'light'; edit?: string; go?: string }
export const PRESETS: Preset[] = [
  { name: 'Σκούρο', base: 'dark' },
  { name: 'Φωτεινό', base: 'light' },
  { name: 'Μαύρο', base: 'dark', edit: '#000000', go: '#ffd400' },
  { name: 'Χαρτί', base: 'light', edit: '#f6edda', go: '#8a3b12' },
  { name: 'Θάλασσα', base: 'dark', edit: '#063742', go: '#2dd4bf' },
  { name: 'Ροζ', base: 'light', edit: '#ffe3ec', go: '#be123c' },
]
export const OWN_PRESET = '#7c2d12'          // από πού ξεκινά το «Δικό σου»
