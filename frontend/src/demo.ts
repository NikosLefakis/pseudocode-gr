import { IDLE, runReducer, type RunState, type Variable } from './runState.ts'

/** Το πρόγραμμα της αρχικής σελίδας. Δεν είναι λύση κάποιας άσκησης. */
export const DEMO_CODE = `ΠΡΟΓΡΑΜΜΑ Κουμπαράς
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

// Οι παύσεις όπως τις έστειλε ο διερμηνευτής: γραμμή, ποσό, μήνες
const PAUSES: [number, string | null, string | null][] = [
  [5, null, null], [6, '0', null], [7, '0', '0'], [8, '0', '0'],
  [9, '40', '0'], [7, '40', '1'], [8, '40', '1'], [9, '80', '1'],
  [7, '80', '2'], [8, '80', '2'], [9, '120', '2'], [7, '120', '3'],
  [11, '120', '3'],
]
const OUTPUT = '3\n'

export const DEMO_END = PAUSES.length      // το πρόγραμμα τελείωσε

const CHECK_LINE = 7, LOOP_LINE = 8

export interface TraceRow { line: number; check: string; amount: string; months: string; output: string }

/** Τι έκανε κάθε εντολή. Μια τιμή γράφεται μόνο στη σειρά όπου άλλαξε. */
export const TRACE: TraceRow[] = PAUSES.map(([line, amount, months], i) => {
  const next = PAUSES[i + 1]
  const changed = (before: string | null, after?: string | null) => (after && after !== before ? after : '')
  return {
    line, check: line !== CHECK_LINE ? '' : next?.[0] === LOOP_LINE ? 'Αληθής' : 'Ψευδής',
    amount: changed(amount, next?.[1]), months: changed(months, next?.[2]), output: next ? '' : OUTPUT.trim(),
  }
})

const variables = ([, amount, months]: (typeof PAUSES)[number]): Variable[] => [
  { name: 'ποσό', type: 'INT', value: amount }, { name: 'μήνες', type: 'INT', value: months },
]

export function demoAt(step: number): RunState {
  const paused = PAUSES.slice(0, step + 1).reduce<RunState>((state, pause) =>
    runReducer(state, { type: 'paused', line: pause[0], check: null, scope: '', variables: variables(pause) }), IDLE)
  if (step < DEMO_END) return paused
  return runReducer(runReducer(paused, { type: 'output', text: OUTPUT }),
    { type: 'done', success: true, scope: '', variables: variables(PAUSES[PAUSES.length - 1]) })
}
