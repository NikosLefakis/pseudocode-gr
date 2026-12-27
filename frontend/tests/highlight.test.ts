import { test } from 'node:test'
import assert from 'node:assert/strict'
import { highlight } from '../src/highlight.ts'

const shown = (line: string) => highlight(line).filter(({ kind }) => kind !== 'white').map(({ text, kind }) => `${text}|${kind}`)

test('a line is split without losing anything', () => {
  for (const line of ["  αν x>=3.5 και όνομα <> 'γεια!' τότε ! σχόλιο", "γράψε 'ανοιχτό", 'π@ράξενο # ²', '']) {
    assert.equal(highlight(line).map(({ text }) => text).join(''), line)
  }
})

test('commands, texts, numbers and comments get their own color', () => {
  assert.deepEqual(shown("Γράψε 'αν', μήκος(s) + 2 ! αν"), [
    'Γράψε|keyword', "'αν'|string", ',|delimiter', 'μήκος|predefined', '(|delimiter', 's|identifier', ')|delimiter',
    '+|operator', '2|number', '! αν|comment'])
  assert.deepEqual(shown('x <- 1.5'), ['x|identifier', '<-|keyword.operator', '1.5|number.float'])
})
