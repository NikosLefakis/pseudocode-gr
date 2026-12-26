import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colorsFor, contrast, faintColors, type PickedColor } from '../src/theme.ts'

const BACKGROUNDS = ['#000000', '#333333', '#606060', '#757575', '#777777', '#808080', '#a0a0a0', '#ffffff',
  '#ff0000', '#00a000', '#0000ff', '#ff69b4', '#f7e8c8', '#4a1942']
const TEXTS = ['ink', 'mute', 'kw', 'op', 'num', 'str', 'com', 'bad', 'ok'] as const

function assertReadable(own: Partial<Record<PickedColor, string>>, base: 'dark' | 'light' = 'dark') {
  const { colors } = colorsFor({ base, own })
  for (const text of TEXTS) for (const bg of ['edit', 'now', 'hover', 'bar', 'side', 'term'] as const) {
    assert.ok(contrast(colors[text], colors[bg]) >= 4.5, `${text} on ${bg} for ${JSON.stringify({ base, own })}`)
  }
  assert.ok(contrast(colors['on-go'], colors.go) >= 4.5, `button ${colors.go}`)
}

test('both themes of the application are readable', () => {
  assertReadable({}, 'dark')
  assertReadable({}, 'light')
})

test('any background and button colour keeps every text readable', () => {
  for (const edit of BACKGROUNDS) for (const go of ['#2563eb', '#ffee00', '#111111', '#808080']) assertReadable({ edit, go })
})

test('the application colours stay as they are', () => {
  const { colors } = colorsFor({ base: 'dark', own: {} })
  assert.deepEqual([colors.edit, colors.side, colors.go, colors.kw], ['#0f172a', '#0f1e34', '#2563eb', '#60a5fa'])
})

test('a chosen colour is kept even when it is faint, and reported', () => {
  const { colors } = colorsFor({ base: 'dark', own: { com: '#1a2030' } })
  assert.equal(colors.com, '#1a2030')
  assert.deepEqual(faintColors(colors), ['com'])
})
