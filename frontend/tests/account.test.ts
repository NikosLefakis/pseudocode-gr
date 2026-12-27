import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { AccountError, bringAccount, forgetAccount, loadSynced, pushWork } from '../src/account.ts'
import { hasWork, mergeWork, parseWork, workOf, type Work } from '../src/merge.ts'
import { accountProfile, GUEST, isAccount, loadActiveProfile, saveActiveProfile } from '../src/profiles.ts'
import { addProgram, deleteProgram, renameProgram } from '../src/programs.ts'
import { INITIAL_APPEARANCE, saveAppearance } from '../src/theme.ts'
import { editFile, loadWorkspace, markSolved, parseWorkspace, saveWorkspace, type Workspace } from '../src/workspace.ts'

const EMPTY = parseWorkspace(null)
const work = (w: Workspace, appearance = INITIAL_APPEARANCE) => workOf(w, appearance)
const titles = (w: Work) => w.programs.map(p => p.title)
const both = addProgram(editFile(EMPTY, 'own', 'α', 1), 'Μέσος όρος', 'μ', 10)
const second = both.programs[1].id

test('what changed on only one device wins, in either direction', () => {
  const mine = editFile(both, 'own', 'α2', 5), theirs = markSolved(editFile(both, second, 'μ2', 6), 'ex1')
  for (const [a, b] of [[mine, theirs], [theirs, mine]]) {
    const merged = mergeWork(work(both), work(a), work(b))
    assert.deepEqual([merged.codes.own, merged.codes[second], merged.solved], ['α2', 'μ2', ['ex1']])
    assert.equal(merged.programs.length, 2)
  }
})

test('the same file changed on both keeps both versions', () => {
  const merged = mergeWork(work(both), work(editFile(both, second, 'εδώ')), work(editFile(both, second, 'αλλού')))
  assert.deepEqual(titles(merged), ['Ο κώδικάς μου', 'Μέσος όρος', 'Μέσος όρος 2'])
  assert.deepEqual([merged.codes[second], merged.codes[merged.programs[2].id]], ['εδώ', 'αλλού'])
  const exercise = mergeWork(work(both), work(editFile(both, 'ex1', 'εδώ')), work(editFile(both, 'ex1', 'αλλού')))
  assert.deepEqual([exercise.codes.ex1, titles(exercise).at(-1)], ['εδώ', 'Λύση από άλλη συσκευή'])
})

test('a deleted program stays deleted unless the other device was writing in it', () => {
  const without = deleteProgram(both, second)
  assert.deepEqual(titles(mergeWork(work(both), work(both), work(without))), ['Ο κώδικάς μου'])
  assert.deepEqual(titles(mergeWork(work(both), work(without), work(both))), ['Ο κώδικάς μου'])
  const kept = mergeWork(work(both), work(without), work(editFile(both, second, 'νέο')))
  assert.equal(kept.codes[second], 'νέο')
})

test('names and colours follow whoever changed them', () => {
  const light = { ...INITIAL_APPEARANCE, base: 'light' as const }
  const merged = mergeWork(work(both), work(renameProgram(both, second, 'ΜΟ')), work(both, light))
  assert.deepEqual([titles(merged)[1], merged.appearance.base], ['ΜΟ', 'light'])
})

test('merging twice changes nothing, so devices do not keep sending to each other', () => {
  const theirs = work(editFile(both, second, 'αλλού'))
  const merged = mergeWork(work(both), work(editFile(both, second, 'εδώ')), theirs, 50)
  assert.deepEqual(mergeWork(theirs, merged, theirs), merged)
  assert.deepEqual(mergeWork(theirs, theirs, merged), merged)
  assert.deepEqual(parseWork(JSON.parse(JSON.stringify(merged))), merged)
})

test('an empty first program is not work', () => {
  assert.equal(hasWork(EMPTY), false)
  assert.equal(hasWork(editFile(EMPTY, 'own', '  ')), false)
  assert.equal(hasWork(editFile(EMPTY, 'ex1', 'α')), true)
  const renamed = work(renameProgram(addProgram(EMPTY, 'Α', 'α', 1), 'own', 'Β'))
  assert.deepEqual(mergeWork(null, work(EMPTY), renamed), renamed)
})

/* ── με τον browser και τον διακομιστή ────────────────────────────────────── */
const use = (name: string, value: unknown) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
const memory = () => {
  const map = new Map<string, string>()
  return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v) }, removeItem: (k: string) => { map.delete(k) } }
}
const realFetch = globalThis.fetch
const anna = accountProfile({ id: 'a1', name: 'Άννα' })
let local: ReturnType<typeof memory>
let requests: { url: string; init: RequestInit }[]
const answer = (status: number, body: unknown) => use('fetch', async (url: string, init: RequestInit) => {
  requests.push({ url, init })
  return new Response(JSON.stringify(body), { status })
})
beforeEach(() => { requests = []; local = memory(); use('localStorage', local); use('sessionStorage', memory()) })
afterEach(() => { use('fetch', realFetch); for (const name of ['localStorage', 'sessionStorage']) Reflect.deleteProperty(globalThis, name) })

test('a new account takes the work of the guest', async () => {
  saveWorkspace(both, GUEST.id)
  answer(200, { version: 0, data: null })
  await bringAccount(anna, INITIAL_APPEARANCE, GUEST)
  assert.deepEqual(loadWorkspace(anna.id).codes, both.codes)
  assert.deepEqual(loadSynced(anna), { version: 0, work: null })
  assert.equal(new Headers(requests[0].init.headers).get('X-Account'), 'a1')
})

test('logging in brings the account, and changes left from an expired session survive', async () => {
  answer(200, { version: 3, data: work(both) })
  await bringAccount(anna, INITIAL_APPEARANCE, null)
  assert.deepEqual(titles(work(loadWorkspace(anna.id))), titles(work(both)))
  saveWorkspace(editFile(loadWorkspace(anna.id), 'own', 'χωρίς σύνδεση'), anna.id)
  answer(200, { version: 4, data: work(editFile(both, second, 'από το κινητό')) })
  await bringAccount(anna, INITIAL_APPEARANCE, null)
  assert.deepEqual(loadWorkspace(anna.id).codes, { own: 'χωρίς σύνδεση', [second]: 'από το κινητό' })
})

test('adding local work to a full account loses neither side', async () => {
  saveWorkspace(editFile(EMPTY, 'own', 'τοπικό'), GUEST.id)
  saveAppearance({ ...INITIAL_APPEARANCE, base: 'light' }, GUEST.id)
  answer(200, { version: 3, data: work(both) })
  await bringAccount(anna, INITIAL_APPEARANCE, GUEST)
  const { codes } = loadWorkspace(anna.id)
  assert.equal(codes.own, 'α')
  assert.ok(Object.values(codes).includes('τοπικό'))
})

test('a push that lost the race returns the newer work, other errors reach the student', async () => {
  answer(409, { version: 7, data: work(both) })
  assert.deepEqual(await pushWork(anna, 6, work(EMPTY)), { newer: { version: 7, work: work(both) } })
  answer(401, { detail: 'Έληξε' })
  await assert.rejects(pushWork(anna, 6, work(EMPTY)), (e: AccountError) => e.status === 401 && e.message === 'Έληξε')
  use('fetch', async () => { throw new TypeError() })
  await assert.rejects(pushWork(anna, 6, work(EMPTY)), (e: AccountError) => e.status === 0)
})

test('logging out leaves nothing of the account in the browser', async () => {
  answer(200, { version: 3, data: work(both) })
  await bringAccount(anna, INITIAL_APPEARANCE, null)
  saveActiveProfile(anna)
  assert.deepEqual(loadActiveProfile(), anna)
  assert.equal(isAccount(anna) && !isAccount(GUEST), true)
  forgetAccount(anna)
  assert.deepEqual([...local.map.keys()], [])
})
