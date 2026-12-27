import type { GradeResponse } from './grade.ts'
import type { GlossaFile } from './library.ts'
import { programFile } from './programs.ts'
import { IDLE, runReducer, type RunAction, type RunState, type Variable } from './runState.ts'

/** Μια στιγμή της παρουσίασης: η κατάσταση του περιβάλλοντος και πόσο μένει στην οθόνη. */
export interface Moment {
  ms: number
  code: string
  run: RunState
  caret?: { line: number; column: number }              // όπου γράφεται τώρα κώδικας
  problem?: { line: number; message: string }
  grading?: { busy: boolean; result?: GradeResponse }
}
export interface Scene { id: string; name: string; file: GlossaFile; moments: Moment[] }

// Ό,τι ακολουθεί είναι οι απαντήσεις που έδωσε ο διερμηνευτής για αυτά τα προγράμματα.
const KEY_MS = 110

/** Οι στιγμές όπου το `text` γράφεται γράμμα γράμμα στη θέση του σημαδιού «|». */
function typed(template: string, text: string, run: RunState): Moment[] {
  const before = template.slice(0, template.indexOf('|')).split('\n')
  const line = before.length, start = before[line - 1].length
  return [...text].map((_, i) => ({
    ms: KEY_MS, code: template.replace('|', text.slice(0, i + 1)), run, caret: { line, column: start + i + 1 },
  }))
}
const after = (state: RunState, ...actions: RunAction[]) => actions.reduce(runReducer, state)

/* ── Ένα λάθος και η διόρθωσή του ───────────────────────────────────────── */
const SHOP = `ΠΡΟΓΡΑΜΜΑ Ταμείο
ΜΕΤΑΒΛΗΤΕΣ
  ΠΡΑΓΜΑΤΙΚΕΣ: τιμή|
ΑΡΧΗ
  ΔΙΑΒΑΣΕ τιμή
  τελική <- τιμή * 1.24
  ΓΡΑΨΕ τελική
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`
const SHOP_FIX = ', τελική'
const SHOP_ERROR = { line: 6, message: "Η μεταβλητή 'τελική' δεν έχει δηλωθεί. Γράψε τη στις ΜΕΤΑΒΛΗΤΕΣ" }

function mistake(): Scene {
  const broken = SHOP.replace('|', ''), fixed = SHOP.replace('|', SHOP_FIX)
  const file = programFile({ id: 'demo/shop', title: 'Ταμείο', changed: 0 })
  const started = after(IDLE, { type: 'started', fileId: file.id })
  const failed = after(started, { type: 'done', success: false, error: SHOP_ERROR.message, error_line: SHOP_ERROR.line, variables: [] })
  const asks = after(started, { type: 'input_request', line: 5 })
  const variables: Variable[] = [{ name: 'τιμή', type: 'REAL', value: '50' }, { name: 'τελική', type: 'REAL', value: '62' }]
  const done = after(asks, { type: 'input_sent', value: '50' }, { type: 'output', text: '62\n' }, { type: 'done', success: true, variables })
  return {
    id: 'mistake', name: 'Λάθη', file,
    moments: [
      { ms: 1300, code: broken, run: IDLE },
      { ms: 4200, code: broken, run: failed, problem: SHOP_ERROR },
      ...typed(SHOP, SHOP_FIX, failed),
      { ms: 900, code: fixed, run: failed },
      { ms: 1700, code: fixed, run: asks },
      { ms: 4500, code: fixed, run: done },
    ],
  }
}

/* ── Εκτέλεση βήμα βήμα ─────────────────────────────────────────────────── */
const SAVINGS = `ΠΡΟΓΡΑΜΜΑ Κουμπαράς
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: ποσό, μήνες
ΑΡΧΗ
  ποσό <- 0
  μήνες <- 0
  ΟΣΟ ποσό < 100 ΕΠΑΝΑΛΑΒΕ
    ποσό <- ποσό + 40
    μήνες <- μήνες + 1
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΓΡΑΨΕ μήνες
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`
// γραμμή, ποσό, μήνες
const PAUSES: [number, string | null, string | null][] = [
  [5, null, null], [6, '0', null], [7, '0', '0'], [8, '0', '0'],
  [9, '40', '0'], [7, '40', '1'], [8, '40', '1'], [9, '80', '1'],
  [7, '80', '2'], [8, '80', '2'], [9, '120', '2'], [7, '120', '3'],
  [11, '120', '3'],
]

function steps(): Scene {
  const file = programFile({ id: 'demo/savings', title: 'Κουμπαράς', changed: 0 })
  const variables = (amount: string | null, months: string | null): Variable[] =>
    [{ name: 'ποσό', type: 'INT', value: amount }, { name: 'μήνες', type: 'INT', value: months }]
  let run = after(IDLE, { type: 'started', fileId: file.id })
  const moments = PAUSES.map(([line, amount, months], i): Moment => {
    run = after(run, { type: 'paused', line, check: null, scope: '', variables: variables(amount, months) })
    return { ms: i < 4 ? 1700 : 1150, code: SAVINGS, run }   // οι πρώτες εντολές πιο αργά, για να διαβαστούν
  })
  const [, amount, months] = PAUSES[PAUSES.length - 1]
  const done = after(run, { type: 'output', text: '3\n' }, { type: 'done', success: true, variables: variables(amount, months) })
  return { id: 'steps', name: 'Βήμα βήμα', file, moments: [...moments, { ms: 4500, code: SAVINGS, run: done }] }
}

/* ── Άσκηση με τεστ (ex_grade στο backend/exercises.py) ──────────────────── */
const GRADE = `ΠΡΟΓΡΑΜΜΑ Vathmos
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: v
ΑΡΧΗ
  ΔΙΑΒΑΣΕ v
  ΑΝ v >| 18 ΤΟΤΕ
    ΓΡΑΨΕ 'ΑΡΙΣΤΑ'
  ΑΛΛΙΩΣ_ΑΝ v >= 15 ΤΟΤΕ
    ΓΡΑΨΕ 'ΠΟΛΥ ΚΑΛΑ'
  ΑΛΛΙΩΣ_ΑΝ v >= 12 ΤΟΤΕ
    ΓΡΑΨΕ 'ΚΑΛΑ'
  ΑΛΛΙΩΣ_ΑΝ v >= 10 ΤΟΤΕ
    ΓΡΑΨΕ 'ΜΕΤΡΙΑ'
  ΑΛΛΙΩΣ
    ΓΡΑΨΕ 'ΑΠΟΤΥΧΙΑ'
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`
const EXPECTED = ['ΑΡΙΣΤΑ', 'ΑΡΙΣΤΑ', 'ΠΟΛΥ ΚΑΛΑ', 'ΚΑΛΑ', 'ΜΕΤΡΙΑ', 'ΑΠΟΤΥΧΙΑ']
const FIRST_TRY = ['ΑΡΙΣΤΑ', 'ΠΟΛΥ ΚΑΛΑ', 'ΠΟΛΥ ΚΑΛΑ', 'ΚΑΛΑ', 'ΜΕΤΡΙΑ', 'ΑΠΟΤΥΧΙΑ']   // το 18 δεν πιάνεται από το v > 18

function graded(outputs: string[]): GradeResponse {
  const results = outputs.map((output, index) => ({ index, output, expected: EXPECTED[index], passed: output === EXPECTED[index] }))
  return { results, total: results.length, passed: results.filter(test => test.passed).length }
}

function exercise(): Scene {
  const wrong = GRADE.replace('|', ''), right = GRADE.replace('|', '=')
  const file: GlossaFile = {
    id: 'demo/grade', kind: 'exercise', exerciseId: 'ex_grade', title: 'Χαρακτηρισμός Βαθμού', category: 'Αποφάσεις', difficulty: 'Βασικό',
    text: 'Διάβασε έναν ακέραιο βαθμό (0–20).\nΕκτύπωσε:\n  ΑΡΙΣΤΑ αν ≥ 18\n  ΠΟΛΥ ΚΑΛΑ αν 15–17\n  ΚΑΛΑ αν 12–14\n  ΜΕΤΡΙΑ αν 10–11\n  ΑΠΟΤΥΧΙΑ αν < 10',
    starter: '', fileName: 'Vathmos.gls', testCount: EXPECTED.length,
  }
  return {
    id: 'exercise', name: 'Ασκήσεις', file,
    moments: [
      { ms: 1500, code: wrong, run: IDLE, grading: { busy: false } },
      { ms: 700, code: wrong, run: IDLE, grading: { busy: true } },
      { ms: 4800, code: wrong, run: IDLE, grading: { busy: false, result: graded(FIRST_TRY) } },
      ...typed(GRADE, '=', IDLE).map(moment => ({ ...moment, ms: 1300, grading: { busy: false } })),
      { ms: 700, code: right, run: IDLE, grading: { busy: true } },
      { ms: 5000, code: right, run: IDLE, grading: { busy: false, result: graded(EXPECTED) } },
    ],
  }
}

export const SCENES: Scene[] = [mistake(), steps(), exercise()]
