import { test } from 'node:test'
import assert from 'node:assert/strict'
import { explainLine } from '../src/explain.ts'
import { RESERVED_WORDS, WORD_RULES } from '../src/glossaLanguage.ts'
import { likeTyped, plainUpper } from '../src/letterCase.ts'

/** Όπως ο Monaco: ο πρώτος κανόνας που ταιριάζει στην αρχή του κειμένου. */
function colorOf(text: string) {
  for (const [rule, color] of WORD_RULES) {
    const found = text.match(new RegExp(`^(?:${rule.source})`))
    if (found) return `${found[0]} ${color}`
  }
}

test('every reserved word has the same color in upper and lower case', () => {
  for (const word of RESERVED_WORDS) {
    const color = colorOf(`${word}(`)!.split(' ')[1]
    assert.notEqual(color, 'identifier')
    assert.equal(colorOf(`${word.toLowerCase()}(`), `${word.toLowerCase()} ${color}`)
  }
})

test('accented keywords are colored, longer names and variables are not', () => {
  assert.equal(colorOf('τέλος_επανάληψης'), 'τέλος_επανάληψης keyword')
  assert.equal(colorOf('Διάβασε x'), 'Διάβασε keyword')
  assert.equal(colorOf('ή x'), 'ή keyword.operator')
  assert.equal(colorOf('μήκος(s)'), 'μήκος predefined')
  assert.equal(colorOf('μήκος <- 1'), 'μήκος identifier')
  assert.equal(colorOf('ανάποδα'), 'ανάποδα identifier')
  assert.equal(colorOf('γιατί'), 'γιατί identifier')
})

test('suggestions follow the case of what was typed', () => {
  assert.equal(likeTyped('τελ', 'ΤΕΛΟΣ_ΑΝ'), 'τελος_αν')
  assert.equal(likeTyped('ΤΕΛ', 'ΤΕΛΟΣ_ΑΝ'), 'ΤΕΛΟΣ_ΑΝ')
  assert.equal(likeTyped('', 'ΤΕΛΟΣ_ΑΝ'), 'ΤΕΛΟΣ_ΑΝ')
  assert.equal(plainUpper('τέλος_αν'), 'ΤΕΛΟΣ_ΑΝ')
})

test('a line written in lower case is explained too', () => {
  const x = [{ name: 'x', type: 'INT', value: '5' }]
  assert.equal(explainLine('όσο x > 3 επανάλαβε', null, x), 'Ισχύει 5 > 3;')
  assert.equal(explainLine('γράψε x', null, x), 'γράψε 5')
})
