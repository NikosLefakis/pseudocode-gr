import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, project, settled, spring } from '../src/spring.ts'

const run = (damping: number, frame: number) => {
  const s = spring(0, 1)
  let highest = 0
  for (let t = 0; t < 3; t += frame) { advance(s, frame, 0.4, damping); highest = Math.max(highest, s.value) }
  return { s, highest }
}

test('a spring reaches its target, with overshoot only when it is asked for', () => {
  const calm = run(1, 1 / 60), lively = run(0.6, 1 / 60)
  assert.ok(settled(calm.s) && settled(lively.s))
  assert.ok(calm.highest < 1.001)
  assert.ok(lively.highest > 1.03)
})

test('a spring stays stable on a slow computer', () => assert.ok(settled(run(0.6, 1 / 10).s)))

test('a new target keeps the current speed', () => {
  const s = spring(0, 1)
  advance(s, 0.1, 0.4, 1)
  const { value, velocity } = s
  s.target = -1
  advance(s, 1 / 240, 0.4, 1)
  assert.ok(Math.abs(s.value - value) < 0.02 && s.velocity < velocity && s.velocity > 0)
})

test('a faster throw goes further, in its own direction', () => {
  assert.ok(project(4) > project(2) && project(-2) < 0 && project(0) === 0)
})
