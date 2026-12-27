import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indentCode, upperCommands } from '../src/format.ts'

const TIDY = `ΠΡΟΓΡΑΜΜΑ Αρχή
ΣΤΑΘΕΡΕΣ
  Κ = 2
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: x, i
ΑΡΧΗ
  ! σχόλιο
  ΔΙΑΒΑΣΕ x
  ΑΝ x > 0 ΤΟΤΕ
    ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ x
      ΓΡΑΨΕ i,
        & Κ
    ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΑΛΛΙΩΣ_ΑΝ x = 0 ΤΟΤΕ
    ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ
      x <- x + 1
    ΜΕΧΡΙΣ_ΟΤΟΥ x = 5
  ΑΛΛΙΩΣ
    ΕΠΙΛΕΞΕ x
      ΠΕΡΙΠΤΩΣΗ 1
        ΓΡΑΨΕ 'ΤΕΛΟΣ_ΑΝ'
      ΠΕΡΙΠΤΩΣΗ ΑΛΛΙΩΣ
        ΓΡΑΨΕ 'αν'
    ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ
  ΤΕΛΟΣ_ΑΝ

  ΟΣΟ x > 0 ΕΠΑΝΑΛΑΒΕ
    x <- x - 1
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ

ΣΥΝΑΡΤΗΣΗ Φ(α): ΑΚΕΡΑΙΑ
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: α
ΑΡΧΗ
  Φ <- α
ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ`

test('indentation is rebuilt from the commands', () => {
  assert.equal(indentCode(TIDY.split('\n').map(line => line.trim()).join('\n')), TIDY)
  assert.equal(indentCode(TIDY.split('\n').map(line => `\t     ${line}  `).join('\n')), TIDY)
  assert.equal(indentCode(TIDY), TIDY)
})

test('an unfinished or wrong program keeps all its lines', () => {
  assert.equal(indentCode('ΤΕΛΟΣ_ΑΝ\nΑΛΛΙΩΣ\nΑΝ x > 0 ΤΟΤΕ\nx <- 1'), 'ΤΕΛΟΣ_ΑΝ\nΑΛΛΙΩΣ\nΑΝ x > 0 ΤΟΤΕ\n  x <- 1')
  assert.equal(indentCode(''), '')
})

test('a declared name that looks like a command opens nothing', () => {
  const code = 'ΜΕΤΑΒΛΗΤΕΣ\n  ΑΚΕΡΑΙΕΣ: αρχή, όσο\nΑΡΧΗ\n  αρχή <- 1\n  όσο <- αρχή\n  x <- 2'
  assert.equal(indentCode(code), code)
})

test('commands become capital, names, texts and comments stay', () => {
  assert.equal(upperCommands("πρόγραμμα αρχή\nαν μήκος(s) > μήκος ή όχι ok τότε ! αν\n  γράψε 'γράψε', x mod 2"),
    "ΠΡΟΓΡΑΜΜΑ αρχή\nΑΝ ΜΗΚΟΣ(s) > μήκος Ή ΟΧΙ ok ΤΟΤΕ ! αν\n  ΓΡΑΨΕ 'γράψε', x MOD 2")
  assert.equal(upperCommands('χαρακτήρες: από, προς\nγράψε από'), 'ΧΑΡΑΚΤΗΡΕΣ: από, προς\nΓΡΑΨΕ από')
  assert.equal(upperCommands('γράψε Μήκος(3)\nσυνάρτηση Μήκος(ν): ακέραια'), 'ΓΡΑΨΕ Μήκος(3)\nΣΥΝΑΡΤΗΣΗ Μήκος(ν): ΑΚΕΡΑΙΑ')
})
