import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutChart, wrap, type Block, type Layout } from '../src/flowchart.ts'

const step = (text = 'x ← x + 1'): Block => ({ shape: 'process', text })
const ask  = (yes: Block[], no: Block[] = []): Block => ({ shape: 'if', text: 'x > 0', yes, no })
const loop = (shape: 'while' | 'repeat', ...body: Block[]): Block => ({ shape, text: 'i <= n', body })

function assertTidy({ boxes, lines, labels, width, height }: Layout) {
  for (const [i, a] of boxes.entries()) {
    assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= width && a.y >= 0 && a.y + a.h <= height, `outside: ${a.lines}`)
    for (const b of boxes.slice(i + 1)) {
      assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || a.y + a.h <= b.y || b.y + b.h <= a.y, `overlap: ${a.lines} / ${b.lines}`)
    }
  }
  for (const { points } of lines) {
    for (const [i, [x, y]] of points.entries()) {
      assert.ok(x >= 0 && x <= width && y >= 0 && y <= height)
      const [px, py] = points[i - 1] ?? [x, y]
      assert.ok(px === x || py === y, 'only straight lines')
      for (const box of boxes) {
        const crosses = Math.max(px, x) > box.x - box.w / 2 + 1 && Math.min(px, x) < box.x + box.w / 2 - 1
          && Math.max(py, y) > box.y + 1 && Math.min(py, y) < box.y + box.h - 1
        assert.ok(!crosses, `a line crosses ${box.lines}`)
      }
    }
  }
  for (const { x } of labels) assert.ok(x >= 0 && x + 44 <= width)
}

test('boxes never overlap and lines never cross them', () => {
  const long = step('μέσος_όρος ← (πρώτος + δεύτερος + τρίτος) / πλήθος')
  const programs: Block[][] = [
    [], [step()], [ask([step()])], [ask([], [step()])], [ask([]), ask([], [])], [ask([step(), long], [long])],
    [loop('while', step())], [loop('while')], [loop('repeat', step())], [loop('repeat')],
    [loop('while', loop('while', ask([long], [step()])), step())],
    [loop('repeat', loop('repeat', ask([loop('while', long)], [ask([step()], [long])])))],
    [ask([loop('repeat', step())], [loop('while', step()), ask([long])])],
  ]
  for (const blocks of programs) assertTidy(layoutChart(blocks))
})

test('a return ends its branch', () => {
  const end: Block = { shape: 'return', text: 'ΕΠΙΣΤΡΕΦΕ x' }
  const open = layoutChart([ask([step()], [step()])]).lines.length
  assert.equal(layoutChart([ask([end], [step()])]).lines.length, open - 1)
  assertTidy(layoutChart([ask([end], [end])]))
})

test('long texts are wrapped, even without spaces', () => {
  assert.deepEqual(wrap('αβγ δε ζηθικλ', 6), ['αβγ δε', 'ζηθικλ'])
  assert.deepEqual(wrap('αβγδεζηθ', 6), ['αβγδεζ', 'ηθ'])
})
