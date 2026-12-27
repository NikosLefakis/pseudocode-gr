import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SCENES } from '../src/demo.ts'
import { PRESETS } from '../src/landingContent.ts'
import { colorsFor, contrast } from '../src/theme.ts'

const [mistake, steps, exercise] = SCENES.map(scene => scene.moments)

test('the mistake is on the marked line and typing the fix makes the program run', () => {
  const { code, problem } = mistake.find(moment => moment.problem)!
  assert.match(code.split('\n')[problem!.line - 1], /τελική <-/)
  const end = mistake.at(-1)!
  assert.equal(end.code.split('\n')[2], '  ΠΡΑΓΜΑΤΙΚΕΣ: τιμή, τελική')
  assert.equal(end.run.status, 'done')
  assert.deepEqual(end.run.lines.map(line => line.text), ['50', '62\n'])
})

test('the caret follows the letter that was just typed', () => {
  const typed = mistake.filter(moment => moment.caret).map(({ code, caret }) => code.split('\n')[caret!.line - 1][caret!.column - 1])
  assert.equal(typed.join(''), ', τελική')
})

test('every step pauses on a command and the loop ends at 120', () => {
  assert.ok(steps.slice(0, -1).every(moment => moment.run.status === 'paused' && moment.code.split('\n')[moment.run.line - 1]))
  const { run } = steps.at(-1)!
  assert.deepEqual([run.status, run.variables.map(v => v.value), run.lines[0].text], ['done', ['120', '3'], '3\n'])
})

test('the exercise fails one test, then passes them all', () => {
  assert.deepEqual(exercise.flatMap(({ grading }) => grading?.result ? [grading.result.passed] : []), [5, 6])
  assert.match(exercise.at(-1)!.code, /ΑΝ v >= 18 ΤΟΤΕ/)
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
