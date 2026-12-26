import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createProfile, deleteProfile, GUEST, loadActiveProfile, loadProfiles, nameProblem, saveActiveProfile,
} from '../src/profiles.ts'
import { editFile, loadWorkspace, markSolved, saveWorkspace } from '../src/workspace.ts'
import { INITIAL_APPEARANCE, loadAppearance, saveAppearance } from '../src/theme.ts'
import { DEMO_CODE, DEMO_END, demoAt } from '../src/demo.ts'
import { explainLine } from '../src/explain.ts'

function memory(): Map<string, string> & Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const map = new Map<string, string>()
  return Object.assign(map, {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
  })
}
const use = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true })
let local: ReturnType<typeof memory>
beforeEach(() => { local = memory(); use('localStorage', local); use('sessionStorage', memory()) })
afterEach(() => { for (const name of ['localStorage', 'sessionStorage']) Reflect.deleteProperty(globalThis, name) })

test('each profile has its own code, solved exercises and colours', () => {
  const [anna, nikos] = [createProfile('Άννα'), createProfile('  Νίκος   Κ. ')]
  assert.notEqual(anna.id, nikos.id)
  assert.equal(nikos.name, 'Νίκος Κ.')
  saveWorkspace(markSolved(editFile(loadWorkspace(anna.id), 'own', 'της Άννας'), 'exercise/a'), anna.id)
  saveAppearance({ ...INITIAL_APPEARANCE, base: 'light' }, anna.id)
  for (const other of [nikos, GUEST]) {
    assert.deepEqual(loadWorkspace(other.id).codes, {})
    assert.deepEqual(loadWorkspace(other.id).solved, [])
    assert.equal(loadAppearance(other.id).base, 'dark')
  }
  assert.equal(loadWorkspace(anna.id).codes.own, 'της Άννας')
  assert.equal(loadAppearance(anna.id).base, 'light')
})

test('deleting a profile removes only its own data', () => {
  const [anna, nikos] = [createProfile('Άννα'), createProfile('Νίκος')]
  for (const p of [anna, nikos, GUEST]) saveWorkspace(editFile(loadWorkspace(p.id), 'own', p.name || 'guest'), p.id)
  deleteProfile(anna)
  assert.deepEqual(loadProfiles(), [nikos])
  assert.equal([...local.keys()].some(key => key.includes(anna.id)), false)
  assert.equal(loadWorkspace(nikos.id).codes.own, 'Νίκος')
  assert.equal(loadWorkspace().codes.own, 'guest')
})

test('names are checked', () => {
  const profiles = [{ id: '1', name: 'Άννα' }]
  assert.match(nameProblem('   ', profiles)!, /Γράψε/)
  assert.match(nameProblem('ά'.repeat(31), profiles)!, /30/)
  assert.match(nameProblem(' άννα ', profiles)!, /Υπάρχει/)
  assert.equal(nameProblem('Άννα Μ.', profiles), null)
})

test('the active profile survives a reload but not its deletion', () => {
  assert.equal(loadActiveProfile(), null)
  saveActiveProfile(GUEST)
  assert.deepEqual(loadActiveProfile(), GUEST)
  const anna = createProfile('Άννα')
  saveActiveProfile(anna)
  assert.deepEqual(loadActiveProfile(), anna)
  deleteProfile(anna)
  assert.equal(loadActiveProfile(), null)
})

test('damaged or blocked storage does not stop anyone from entering', () => {
  local.set('glossa-profiles', '[{"id":"","name":"x"},{"id":"1"},5,{"id":"2","name":"Άννα","x":1}]')
  assert.deepEqual(loadProfiles(), [{ id: '2', name: 'Άννα' }])
  const blocked = () => { throw new Error('SecurityError') }
  const storage = { getItem: blocked, setItem: blocked, removeItem: blocked }
  use('localStorage', storage); use('sessionStorage', storage)
  assert.equal(createProfile('Άννα').name, 'Άννα')
  assert.doesNotThrow(() => saveActiveProfile(GUEST))
  assert.equal(loadActiveProfile(), null)
})

test('the demo of the landing page explains the real values', () => {
  const explain = (step: number) => {
    const { line, variables } = demoAt(step)
    return explainLine(DEMO_CODE.split('\n')[line - 1], null, variables)
  }
  assert.equal(explain(2), 'Ισχύει 0 < 100;')
  assert.equal(explain(3), 'ποσό ← 0 + 40')
  assert.equal(explain(DEMO_END - 1), 'ΓΡΑΨΕ 3')
  assert.equal(demoAt(DEMO_END).status, 'done')
})
