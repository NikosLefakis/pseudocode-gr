type Cells = (string | null | Cells)[]

export interface Variable {
  name: string
  type: string | null           // null για σταθερά
  value?: string | null         // null όταν δεν έχει πάρει τιμή
  dims?: number[]
  cells?: Cells | null          // null όταν ο πίνακας έχει πάνω από 2 διαστάσεις
}

export type TermLine = { kind: 'out' | 'echo' | 'info'; text: string }

export interface RunState {
  status: 'idle' | 'running' | 'input' | 'paused' | 'done' | 'failed'
  fileId: string
  lines: TermLine[]
  variables: Variable[]
  previous: Variable[]          // στην προηγούμενη παύση, για να φαίνεται τι άλλαξε
  scope: string                 // υποπρόγραμμα, κενό στο κύριο πρόγραμμα
  line: number                  // η εντολή που θα εκτελεστεί, 0 όταν δεν είναι σε παύση
  check: string | null
  error: { message: string; line: number } | null
}

export type ServerEvent =
  | { type: 'output'; text: string }
  | { type: 'input_request'; line: number }
  | { type: 'paused'; line: number; check: string | null; scope: string; variables: Variable[] }
  | { type: 'done'; success: boolean; error?: string; error_line?: number; scope?: string; variables?: Variable[] }

export type RunAction = ServerEvent
  | { type: 'started'; fileId: string }
  | { type: 'waking'; note: string }
  | { type: 'connected' }
  | { type: 'unreachable'; note: string }
  | { type: 'input_sent'; value: string }
  | { type: 'resumed'; stepping: boolean }
  | { type: 'stopped' }
  | { type: 'cleared' }

export const IDLE: RunState = {
  status: 'idle', fileId: '', lines: [], variables: [], previous: [], scope: '', line: 0, check: null, error: null,
}

export const isActive = ({ status }: RunState) => status === 'running' || status === 'input' || status === 'paused'

function append(lines: TermLine[], kind: TermLine['kind'], text: string): TermLine[] {
  const last = lines[lines.length - 1] as TermLine | undefined
  // Το ΓΡΑΨΕ_ δεν αλλάζει γραμμή, άρα η έξοδος συνεχίζεται εκεί που σταμάτησε
  return kind === 'out' && last?.kind === 'out'
    ? [...lines.slice(0, -1), { kind, text: last.text + text }]
    : [...lines, { kind, text }]
}

const snapshot = (state: RunState, scope = '', variables: Variable[] = []) =>
  ({ scope, variables, previous: scope === state.scope ? state.variables : [] })

export function runReducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case 'started':       return { ...IDLE, status: 'running', fileId: action.fileId }
    case 'waking':        return { ...state, lines: [{ kind: 'info', text: action.note }] }
    case 'connected':     return { ...state, lines: [] }
    case 'unreachable':
      return { ...state, status: 'idle', line: 0, check: null, lines: append(state.lines, 'info', action.note) }
    case 'output':        return { ...state, lines: append(state.lines, 'out', action.text) }
    case 'input_request': return { ...state, status: 'input' }
    case 'input_sent':    return { ...state, status: 'running', lines: append(state.lines, 'echo', action.value) }
    case 'paused':
      return { ...state, status: 'paused', line: action.line, check: action.check, ...snapshot(state, action.scope, action.variables) }
    case 'resumed':       return { ...state, status: 'running', line: action.stepping ? state.line : 0 }
    case 'done':
      return {
        ...state, status: action.success ? 'done' : 'failed', line: 0, check: null,
        ...snapshot(state, action.scope, action.variables),
        error: action.success ? null : { message: action.error ?? 'Κάτι πήγε στραβά. Δοκίμασε ξανά.', line: action.error_line ?? 0 },
      }
    case 'stopped':
      return { ...state, status: 'idle', line: 0, check: null, lines: append(state.lines, 'info', 'Η εκτέλεση διακόπηκε.') }
    case 'cleared':       return IDLE
  }
}

/** Άλλαξε η τιμή από την προηγούμενη παύση; Η πρώτη παύση δεν έχει με τι να συγκριθεί. */
export function hasChanged(variable: Variable, previous: Variable[]): boolean {
  const before = previous.find(p => p.name === variable.name)
  return Boolean(before) && JSON.stringify(before) !== JSON.stringify(variable)
}
