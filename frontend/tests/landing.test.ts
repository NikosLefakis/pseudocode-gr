import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEMO_CODE, DEMO_END, DEMO_GOAL, DEMO_OUTPUT, demoAt } from '../src/demo.ts'
import { APP_VERSION } from '../src/downloads.ts'
import { PRESETS } from '../src/landingContent.ts'
import { colorsFor, contrast } from '../src/theme.ts'

test('every step pauses on a command and the loop fills the piggy bank', () => {
  const lines = DEMO_CODE.split('\n')
  for (let step = 0; step < DEMO_END; step++) {
    const run = demoAt(step)
    assert.ok(run.status === 'paused' && lines[run.line - 1].trim())
  }
  const { status, variables, lines: output } = demoAt(DEMO_END)
  assert.deepEqual([status, variables.map(v => v.value), output[0].text.trim()], ['done', ['120', '3'], DEMO_OUTPUT])
  assert.ok(Number(variables[0].value) >= DEMO_GOAL)
})

test('the page shows the version of the desktop app', () => {
  const project = readFileSync(new URL('../../desktop/pyproject.toml', import.meta.url), 'utf8')
  assert.equal(project.match(/^version = "(.+)"$/m)?.[1], APP_VERSION)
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
