import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createProfile, deleteProfile, GUEST, loadActiveProfile, loadProfiles, MAX_NAME, profileFromGuest, renameProfile, saveActiveProfile,
} from '../src/profiles.ts'
import { exportProfile, importProfile } from '../src/backup.ts'
import { freeName, nameProblem } from '../src/names.ts'
import { addProgram } from '../src/programs.ts'
import { editFile, loadWorkspace, markSolved, parseWorkspace, saveWorkspace } from '../src/workspace.ts'
import { contrast, INITIAL_APPEARANCE, loadAppearance, parseAppearance, saveAppearance } from '../src/theme.ts'
import { AVATAR_COLORS } from '../src/avatar.ts'
import { nextExercise, type GlossaFile } from '../src/library.ts'
import { isSame, mergeWork, parseWork, workOf } from '../src/merge.ts'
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
  const taken = ['Άννα']
  assert.match(nameProblem('   ', taken, MAX_NAME)!, /Γράψε/)
  assert.match(nameProblem('ά'.repeat(31), taken, MAX_NAME)!, /30/)
  assert.match(nameProblem(' άννα ', taken, MAX_NAME)!, /Υπάρχει/)
  assert.equal(nameProblem('Άννα Μ.', taken, MAX_NAME), null)
  assert.equal(freeName('Άννα', ['άννα', 'Άννα 2'], MAX_NAME), 'Άννα 3')
  assert.equal(freeName('ά'.repeat(40), ['ά'.repeat(30)], MAX_NAME).length, 30)
})

test('renaming a profile keeps its work', () => {
  const [anna, nikos] = [createProfile('Άννα'), createProfile('Νίκος')]
  saveWorkspace(editFile(loadWorkspace(anna.id), 'own', 'α'), anna.id)
  const renamed = renameProfile(anna, ' Άννα  Μ. ')
  assert.deepEqual(loadProfiles(), [{ id: anna.id, name: 'Άννα Μ.' }, nikos])
  assert.equal(loadWorkspace(renamed.id).codes.own, 'α')
})

test('work without a profile moves to a new profile, and stays if there is no room', () => {
  saveWorkspace(addProgram(loadWorkspace(), 'Δικό μου', 'ΓΡΑΨΕ 1'))
  saveAppearance({ ...INITIAL_APPEARANCE, base: 'light' })
  const before = loadWorkspace()
  const set = local.setItem
  local.setItem = (k, v) => { if (k.startsWith('glossa-workspace:')) throw new Error('QuotaExceededError'); set(k, v) }
  profileFromGuest('Άννα')
  assert.deepEqual(loadWorkspace(), before)
  local.setItem = set
  const nikos = profileFromGuest('Νίκος')
  assert.deepEqual(loadWorkspace(nikos.id), before)
  assert.equal(loadAppearance(nikos.id).base, 'light')
  assert.equal(local.has('glossa-workspace') || local.has('glossa-appearance'), false)
})

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer

test('a backup brings the whole profile back next to the existing ones', () => {
  const anna = createProfile('Άννα')
  saveWorkspace(markSolved(addProgram(loadWorkspace(anna.id), 'Μέσος όρος', 'ΓΡΑΨΕ 1'), 'exercise/a'), anna.id)
  saveAppearance({ base: 'light', own: { edit: '#123456' }, fontSize: 18 }, anna.id)
  const copy = importProfile(bytes(exportProfile(anna)))
  assert.equal(copy.name, 'Άννα 2')
  assert.notEqual(copy.id, anna.id)
  assert.deepEqual(loadWorkspace(copy.id), loadWorkspace(anna.id))
  assert.deepEqual(loadAppearance(copy.id), loadAppearance(anna.id))
})

test('a wrong backup changes nothing', () => {
  const good = JSON.parse(exportProfile(createProfile('Άννα')))
  for (const [text, reason] of [
    ['{', /δεν είναι αντίγραφο/], ['[]', /δεν είναι αντίγραφο/], ['{"name":"x"}', /δεν είναι αντίγραφο/],
    [JSON.stringify({ ...good, version: 2 }), /νεότερη/],
  ] as const) assert.throws(() => importProfile(bytes(text)), reason)
  const set = local.setItem
  local.setItem = (k, v) => { if (k.includes(':')) throw new Error('QuotaExceededError'); set(k, v) }
  assert.throws(() => importProfile(bytes(JSON.stringify(good))), /χώρος/)
  assert.deepEqual(loadProfiles().map(p => p.name), ['Άννα'])
  local.setItem = set
  const odd = importProfile(bytes(JSON.stringify({ ...good, name: 5, workspace: { programs: [{ id: 'exercise/x', title: 'x' }], open: 7 }, appearance: 'x' })))
  assert.equal(odd.name, 'Μαθητής')
  assert.deepEqual(loadWorkspace(odd.id).programs.map(p => p.id), ['own'])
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
    const run = demoAt(step)
    return explainLine(DEMO_CODE.split('\n')[run.line - 1], null, run.variables)
  }
  assert.equal(explain(2), 'Ισχύει 0 < 100;')
  assert.equal(explain(3), 'ποσό ← 0 + 40')
  assert.equal(explain(DEMO_END - 1), 'ΓΡΑΨΕ 3')
})

test('the avatar keeps only what is on the lists, and its colours are readable', () => {
  assert.deepEqual(parseAppearance({ avatar: { color: '#7c3aed', mark: 'π' } }).avatar, { color: '#7c3aed', mark: 'π' })
  assert.deepEqual(parseAppearance({ avatar: { color: 'url(x)', mark: 'π', evil: 1 } }).avatar, { color: '', mark: 'π' })
  for (const avatar of [undefined, 'x', {}, { color: '', mark: '' }, { color: 'red', mark: '<b>' }]) {
    assert.equal('avatar' in parseAppearance({ avatar }), false)
  }
  for (const { color, name } of AVATAR_COLORS) if (color) assert.ok(contrast('#ffffff', color) >= 4.5, name)
})

test('the avatar travels with the account and the newer choice wins', () => {
  const plain = workOf(parseWorkspace(null), INITIAL_APPEARANCE)
  const dressed = workOf(parseWorkspace(null), { ...INITIAL_APPEARANCE, avatar: { color: '#be185d', mark: '' } })
  assert.deepEqual(parseWork(JSON.parse(JSON.stringify(dressed))), dressed)
  const undressed = workOf(parseWorkspace(null), { ...INITIAL_APPEARANCE, avatar: { color: '', mark: '' } })
  assert.ok(isSame(undressed, plain) && isSame(parseWork(JSON.parse(JSON.stringify(undressed))), undressed))
  assert.deepEqual(mergeWork(plain, plain, dressed).appearance.avatar, { color: '#be185d', mark: '' })
  assert.deepEqual(mergeWork(plain, dressed, plain).appearance.avatar, { color: '#be185d', mark: '' })
})

test('the next exercise is the first one not solved', () => {
  const files = ['a', 'b', 'c'].map(id => ({ id }) as GlossaFile)
  assert.equal(nextExercise(files, ['a', 'c'])?.id, 'b')
  assert.equal(nextExercise(files, ['a', 'b', 'c']), undefined)
})
