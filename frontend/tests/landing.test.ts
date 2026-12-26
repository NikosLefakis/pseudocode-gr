import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MISTAKES, PRESETS, rowSums, SUMS_STEPS } from '../src/landingContent.ts'
import { colorsFor, contrast } from '../src/theme.ts'

test('the row sums grow cell by cell', () => {
  assert.deepEqual(rowSums(0), [null, null, null])
  assert.deepEqual(rowSums(2), [33, null, null])
  assert.deepEqual(rowSums(5), [62, 9, null])
  assert.deepEqual(rowSums(SUMS_STEPS), [62, 50, 74])
})

test('every mistake points at a line of its code', () => {
  for (const { code, line } of MISTAKES) assert.ok(code.split('\n')[line - 1]?.trim())
})

test('the colour presets are readable', () => {
  for (const { name, base, edit, go } of PRESETS) {
    const { colors } = colorsFor({ base, own: { ...(edit && { edit }), ...(go && { go }) } })
    for (const text of ['ink', 'mute', 'kw', 'op', 'num', 'str', 'bad'] as const) {
      assert.ok(contrast(colors[text], colors.edit) >= 4.5, `${name}: ${text}`)
    }
    assert.ok(contrast(colors['on-go'], colors.go) >= 4.5, `${name}: button`)
  }
})
