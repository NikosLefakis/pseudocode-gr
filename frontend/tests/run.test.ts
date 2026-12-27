import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hasChanged, IDLE, isActive, runReducer, type RunAction, type Variable } from '../src/runState.ts'
import { explainLine } from '../src/explain.ts'
import { columnsOf } from '../src/valueTable.ts'
import { shortcutFor } from '../src/shortcuts.ts'

const play = (...actions: RunAction[]) => actions.reduce(runReducer, IDLE)
const started: RunAction = { type: 'started', fileId: 'own' }
const x = (value: string | null): Variable => ({ name: 'x', type: 'INT', value })
const paused = (line: number, variables: Variable[], scope = ''): RunAction =>
  ({ type: 'paused', line, check: null, scope, variables })

test('output without a line break continues on the same line', () => {
  const { lines } = play(started, { type: 'output', text: 'α' }, { type: 'output', text: 'β\n' },
    { type: 'input_request', line: 1 }, { type: 'input_sent', value: '5' }, { type: 'output', text: 'γ\n' })
  assert.deepEqual(lines, [{ kind: 'out', text: 'αβ\n' }, { kind: 'echo', text: '5' }, { kind: 'out', text: 'γ\n' }])
})

test('a pause marks what changed since the previous one, inside the same subprogram', () => {
  const second = play(started, paused(5, [x(null)]), { type: 'resumed', stepping: true }, paused(6, [x('1')]))
  assert.equal(second.line, 6)
  assert.ok(hasChanged(second.variables[0], second.previous))
  const inside = runReducer(second, paused(20, [x('9')], 'F'))
  assert.equal(hasChanged(inside.variables[0], inside.previous), false)
})

test('an error keeps the output and the values', () => {
  const state = play(started, { type: 'output', text: '1\n' },
    { type: 'done', success: false, error: 'Διαίρεση με το 0', error_line: 7, scope: '', variables: [x('0')] })
  assert.equal(state.status, 'failed')
  assert.deepEqual(state.error, { message: 'Διαίρεση με το 0', line: 7 })
  assert.equal(state.lines.length, 1)
  assert.equal(isActive(state), false)
})

test('explanations use the current values', () => {
  const variables: Variable[] = [
    { name: 'n', type: 'INT', value: '47' }, { name: 's', type: 'INT', value: '-2' }, { name: 'k', type: 'INT', value: null },
    { name: 'όνομα', type: 'CHAR', value: 'Άννα' }, { name: 'i', type: 'INT', value: '2' },
    { name: 'A', type: 'INT', dims: [3], cells: ['5', '8', null] }, { name: 'B', type: 'INT', dims: [1, 2], cells: [['1', '6']] },
  ]
  const cases: [string, string][] = [
    ['  s <- s + n MOD 10', 's ← (-2) + 47 MOD 10'],
    ['ΟΣΟ n > 0 ΕΠΑΝΑΛΑΒΕ', 'Ισχύει 47 > 0;'],
    ['ΑΝ όνομα = \'n\' ΤΟΤΕ ! n', "Ισχύει 'Άννα' = 'n';"],
    ['ΜΕΧΡΙΣ_ΟΤΟΥ N = 1', 'Ισχύει 47 = 1;'],
    ['ΓΡΑΨΕ \'n!\', n, k', "ΓΡΑΨΕ 'n!', 47, k"],
    ['A[i] ← A[i-1] + k', 'A[2] ← A[2-1] + k'],
    ['ΑΝ A[i] > B[1,i] ΤΟΤΕ', 'Ισχύει 8 > 6;'],
    ['n <- n * F(n - 1)', 'n ← 47 * F(47 - 1)'],
    ['ΔΙΑΒΑΣΕ n', 'ΔΙΑΒΑΣΕ n'],
    ['ΚΑΛΕΣΕ P(n)', 'ΚΑΛΕΣΕ P(n)'],
  ]
  for (const [line, expected] of cases) assert.equal(explainLine(line, null, variables), expected)
  assert.equal(explainLine('ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n', '3 <= 47', variables), 'Ισχύει 3 <= 47;')
})

test('shortcuts follow the usual editors, with a Greek keyboard too', () => {
  const press = (key: string, extra = {}) =>
    shortcutFor({ key, code: '', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...extra })
  assert.equal(press('F5'), 'run')
  assert.equal(press('F5', { shiftKey: true }), 'stop')
  assert.equal(press('F5', { ctrlKey: true }), null)
  assert.equal(press('Enter', { ctrlKey: true }), 'run')
  assert.equal(press('Enter', { metaKey: true }), 'run')
  assert.equal(press('Enter'), null)
  assert.equal(press('κ', { code: 'KeyK', metaKey: true }), 'palette')
  assert.equal(press('F10'), 'step')
})

test('the value table grows with every message and starts empty in the next run', () => {
  const row = (line: number) => ({ line, scope: '', values: { x: String(line) }, output: '' })
  const state = play(started, { type: 'input_request', line: 1, table: [row(1)] }, { ...paused(3, [x('1')]), table: [row(2)] } as RunAction,
    { type: 'done', success: true, table: [row(3)], table_full: true })
  assert.deepEqual([state.table.map(r => r.line), state.tableFull], [[1, 2, 3], true])
  assert.deepEqual(runReducer(state, started).table, [])
})

test('the table has one column for each variable of each subprogram', () => {
  assert.deepEqual(columnsOf([
    { line: 1, scope: '', values: { x: '1' }, output: '' }, { line: 5, scope: 'Φ', values: { x: '2' }, output: '' },
    { line: 2, scope: '', values: { y: '3', x: '4' }, output: '' }, { line: 3, scope: '', values: {}, output: 'ω' },
  ]), [{ scope: '', name: 'x' }, { scope: '', name: 'y' }, { scope: 'Φ', name: 'x' }])
})
