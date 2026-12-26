import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { closeFile, editFile, FIRST_PROGRAM, loadWorkspace, parseWorkspace, markSolved, openFile, resetFile, saveWorkspace } from '../src/workspace.ts'
import { INITIAL_APPEARANCE, loadAppearance, saveAppearance } from '../src/theme.ts'

const useStorage = (storage: unknown) =>
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
const useMemory = () => {
  const saved = new Map<string, string>()
  useStorage({ getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => saved.set(k, v) })
  return saved
}
afterEach(() => { Reflect.deleteProperty(globalThis, 'localStorage') })

test('code, open files and solved exercises survive a reload', () => {
  useMemory()
  const workspace = markSolved(editFile(openFile(loadWorkspace(), 'exercise/a'), 'exercise/a', 'ΓΡΑΨΕ 1'), 'exercise/a')
  saveWorkspace(workspace)
  assert.deepEqual(loadWorkspace(), workspace)
})

test('opening another file does not touch the code of the first', () => {
  useMemory()
  const workspace = openFile(editFile(loadWorkspace(), 'own', 'δικό μου'), 'exercise/a')
  assert.equal(workspace.codes.own, 'δικό μου')
  assert.deepEqual(workspace.open, ['own', 'exercise/a'])
})

test('closing the active file shows a neighbour, and the last one leaves the own file', () => {
  const workspace = { ...parseWorkspace(null), open: ['a', 'b', 'c'], active: 'b' }
  assert.equal(closeFile(workspace, 'b').active, 'c')
  assert.equal(closeFile(workspace, 'a').active, 'b')
  assert.deepEqual(closeFile({ ...workspace, open: ['a'], active: 'a' }, 'a').open, ['own'])
})

test('reset forgets only the changes of that file', () => {
  const workspace = { ...parseWorkspace(null), codes: { a: '1', b: '2' } }
  assert.deepEqual(resetFile(workspace, 'a').codes, { b: '2' })
})

test('damaged or blocked storage falls back to the defaults', () => {
  const saved = useMemory()
  for (const broken of ['{', '[]', '5', '{"open":"x","codes":[1],"active":7}']) {
    saved.set('glossa-workspace', broken)
    assert.deepEqual(loadWorkspace(), { programs: [FIRST_PROGRAM], codes: {}, open: ['own'], active: 'own', solved: [] })
  }
  const blocked = () => { throw new Error('SecurityError') }
  useStorage({ getItem: blocked, setItem: blocked })
  assert.equal(loadWorkspace().active, 'own')
  assert.doesNotThrow(() => saveWorkspace(loadWorkspace()))
})

test('saved appearance is validated', () => {
  const saved = useMemory()
  saveAppearance({ base: 'light', own: { edit: '#123456' }, fontSize: 18 })
  assert.deepEqual(loadAppearance(), { base: 'light', own: { edit: '#123456' }, fontSize: 18 })
  saved.set('glossa-appearance', '{"base":"x","own":{"edit":"red;}","evil":"#000000"},"fontSize":900}')
  assert.deepEqual(loadAppearance(), { ...INITIAL_APPEARANCE, fontSize: 26 })
})
