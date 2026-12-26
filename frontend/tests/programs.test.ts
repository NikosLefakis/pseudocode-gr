import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decodeText, MAX_CODE, readProgram, safeFileName, titleFromFile } from '../src/files.ts'
import { addProgram, deleteProgram, programFile, renameProgram, skeleton, suggestTitle } from '../src/programs.ts'
import { adoptChanges, editFile, openFile, parseWorkspace } from '../src/workspace.ts'

const empty = () => parseWorkspace(null)
const titles = (w: ReturnType<typeof empty>) => w.programs.map(p => p.title)

test('code from before there were many programs is still there', () => {
  const old = parseWorkspace({ codes: { own: 'παλιό' }, open: ['own', 'exercise/a'], active: 'exercise/a', solved: ['exercise/a'] })
  assert.deepEqual(titles(old), ['Ο κώδικάς μου'])
  assert.equal(old.codes.own, 'παλιό')
  assert.equal(old.active, 'exercise/a')
})

test('programs are added, opened, renamed and dated', () => {
  let w = addProgram(addProgram(empty(), ' Μέσος  όρος ', 'α', 5), 'Μέγιστο', 'β', 5)
  const [, first, second] = w.programs
  assert.deepEqual(titles(w), ['Ο κώδικάς μου', 'Μέσος όρος', 'Μέγιστο'])
  assert.notEqual(first.id, second.id)
  assert.equal(w.active, second.id)
  assert.equal(w.codes[first.id], 'α')
  w = renameProgram(editFile(w, first.id, 'γ', 9), first.id, 'ΜΟ')
  assert.deepEqual(w.programs[1], { id: first.id, title: 'ΜΟ', changed: 9 })
  assert.equal(w.programs[2].changed, 5)
  assert.equal(programFile(w.programs[1]).fileName, 'ΜΟ.gls')
  assert.equal(suggestTitle(w), 'Πρόγραμμα')
  assert.equal(suggestTitle(w, 'μέγιστο'), 'μέγιστο 2')
  assert.equal(suggestTitle(w, ''), 'Πρόγραμμα')
})

test('deleting a program removes its code and tab, and one program always remains', () => {
  let w = addProgram(empty(), 'Α', 'α')
  const { id } = w.programs[1]
  w = deleteProgram(w, id)
  assert.deepEqual([w.programs.length, w.codes[id], w.open, w.active], [1, undefined, ['own'], 'own'])
  w = deleteProgram(editFile(w, 'own', 'x'), 'own')
  assert.deepEqual(w, empty())
  const other = addProgram(empty(), 'Β', 'β')
  const last = deleteProgram(deleteProgram(other, 'own'), other.programs[1].id)
  assert.deepEqual(last, empty())
})

test('changes from another tab are adopted without moving the student', () => {
  const start = addProgram(empty(), 'Α', 'α')
  const { id } = start.programs[1]
  const mine = openFile(start, 'exercise/a')
  const merged = adoptChanges(mine, addProgram(start, 'Β', 'β'))
  assert.deepEqual(titles(merged), ['Ο κώδικάς μου', 'Α', 'Β'])
  assert.deepEqual([merged.open, merged.active], [mine.open, 'exercise/a'])
  const gone = adoptChanges(openFile(start, id), deleteProgram(start, id))
  assert.equal(gone.open.includes(id), false)
  assert.equal(gone.active, 'own')
})

test('damaged programs are dropped', () => {
  const w = parseWorkspace({ programs: [{ id: 'own/1', title: 'Α' }, { id: 'own/1', title: 'Β' }, { id: 'x', title: 'Γ' }, { id: 'own/2' }, 5], open: ['own/9'], active: 'own/9' })
  assert.deepEqual(w.programs, [{ id: 'own/1', title: 'Α', changed: 0 }])
  assert.deepEqual([w.open, w.active], [['own/1'], 'own/1'])
})

test('a new program gets a name that ΓΛΩΣΣΑ accepts', () => {
  const name = (title: string) => skeleton(title).split('\n')[0]
  assert.equal(name('Μέσος όρος (τάξης)'), 'ΠΡΟΓΡΑΜΜΑ Μέσος_όρος_τάξης')
  assert.equal(name('2ο θέμα'), 'ΠΡΟΓΡΑΜΜΑ Π_2ο_θέμα')
  assert.equal(name('Όσο'), 'ΠΡΟΓΡΑΜΜΑ Όσο')
  assert.equal(name('οσο'), 'ΠΡΟΓΡΑΜΜΑ οσο_1')
  assert.equal(name('Τέλος αν!'), 'ΠΡΟΓΡΑΜΜΑ Τέλος_αν')
  assert.equal(name('!!'), 'ΠΡΟΓΡΑΜΜΑ Π_')
  assert.equal(name('½ x² 日本'), 'ΠΡΟΓΡΑΜΜΑ x')
})

test('files are read in UTF-8 or old Greek, and refused when they are not programs', () => {
  const greek = Uint8Array.from([0xC3, 0xD1, 0xC1, 0xD8, 0xC5, 0x0D, 0x0A, 0x31]).buffer
  assert.equal(readProgram(greek), 'ΓΡΑΨΕ\n1')
  assert.equal(decodeText(new TextEncoder().encode('\uFEFFΓΡΑΨΕ').buffer as ArrayBuffer), 'ΓΡΑΨΕ')
  assert.throws(() => readProgram(new Uint8Array([1, 0, 2]).buffer), /δεν είναι κείμενο/)
  assert.throws(() => readProgram(new TextEncoder().encode('x'.repeat(MAX_CODE + 1)).buffer as ArrayBuffer), /μεγάλο/)
  assert.equal(titleFromFile('Άσκηση.1.gls'), 'Άσκηση.1')
  const named = addProgram(empty(), 'Μέσος όρος', 'α')
  assert.equal(suggestTitle(named, titleFromFile('Μέσος όρος.gls'.normalize('NFD'))), 'Μέσος όρος 2')
  assert.equal(readProgram(new TextEncoder().encode('ΓΡΑΨΕ ό'.normalize('NFD')).buffer as ArrayBuffer), 'ΓΡΑΨΕ ό')
  assert.equal(safeFileName('α/β: "γ".gls'), 'α-β- -γ-.gls')
})
