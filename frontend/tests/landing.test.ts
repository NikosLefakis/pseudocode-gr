import { test } from 'node:test'
import assert from 'node:assert/strict'
import { systemOf } from '../src/downloads.ts'
import { PRESETS } from '../src/landingContent.ts'
import { DEMO_END, TRACE } from '../src/demo.ts'
import { colorsFor, contrast } from '../src/theme.ts'

test('the demo knows what each command changed', () => {
  assert.equal(TRACE.length, DEMO_END)
  assert.deepEqual(TRACE.map(row => row.amount).filter(Boolean), ['0', '40', '80', '120'])
  assert.deepEqual(TRACE.map(row => row.months).filter(Boolean), ['0', '1', '2', '3'])
  assert.deepEqual(TRACE.map(row => row.check).filter(Boolean), ['Αληθής', 'Αληθής', 'Αληθής', 'Ψευδής'])
  assert.deepEqual(TRACE.at(-1), { line: 11, check: '', amount: '', months: '', output: '3' })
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

test('the download button matches the computer', () => {
  assert.equal(systemOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), 'mac')
  assert.equal(systemOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), null)   // iPad
  assert.equal(systemOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0), 'windows')
  assert.equal(systemOf('Mozilla/5.0 (X11; Linux x86_64)', 0), 'linux')
  assert.equal(systemOf('Mozilla/5.0 (Linux; Android 15)', 5), null)
})
