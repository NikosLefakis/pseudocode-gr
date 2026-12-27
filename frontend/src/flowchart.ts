import { postJson } from './api.ts'

/** Όπως τα στέλνει το backend/flowchart.py. */
export type Block =
  | { shape: 'terminal' | 'process' | 'io' | 'call' | 'return'; text: string }
  | { shape: 'if'; text: string; yes: Block[]; no: Block[] }
  | { shape: 'while' | 'repeat'; text: string; body: Block[] }
export interface Chart { name: string; blocks: Block[] }
export interface FlowchartReply { charts: Chart[]; error: string | null; error_line: number }

const GENERIC_ERROR = 'Το διάγραμμα δεν φτιάχτηκε. Δοκίμασε ξανά σε λίγο.'

export async function fetchFlowcharts(api: string, code: string): Promise<FlowchartReply> {
  const data = await postJson(`${api}/api/flowchart`, { code }, GENERIC_ERROR)
  if (!Array.isArray(data?.charts)) throw new Error(GENERIC_ERROR)
  return data as unknown as FlowchartReply
}

/* ── Θέσεις ─────────────────────────────────────────────────────────────── */
export const FONT_SIZE = 13
export const LINE_HEIGHT = 18
const LETTER = FONT_SIZE * 0.6    // πλάτος γράμματος της JetBrains Mono
const MAX_LETTERS = 24
const GAP    = 30                 // κατακόρυφο κενό, χωρά το βέλος και το Αληθής/Ψευδής
const SIDE   = 24                 // οριζόντιο κενό γύρω από κάθε κλάδο
const TURN   = 14
const MARGIN = 16
const YES = 'Αληθής', NO = 'Ψευδής'
const LABEL_WIDTH = 48

export type BoxShape = 'terminal' | 'process' | 'io' | 'call' | 'decision'
export interface Box { shape: BoxShape; lines: string[]; x: number; y: number; w: number; h: number }   // x: κέντρο, y: πάνω άκρη
export interface Line { points: [number, number][]; arrow: boolean }
export interface Label { text: string; x: number; y: number }
interface Drawing { boxes: Box[]; lines: Line[]; labels: Label[] }
export interface Layout extends Drawing { width: number; height: number }

/** Ένα κομμάτι με είσοδο στο (0, 0) και έξοδο στο (0, height). Το left και το right μετρούν από τον άξονα. */
interface Part extends Drawing {
  left: number; right: number; height: number
  open: boolean      // συνεχίζει στην επόμενη εντολή, δηλαδή δεν τελείωσε με ΕΠΙΣΤΡΕΦΕ
  joins: boolean     // στην είσοδο φτάνει και η επιστροφή μιας επανάληψης
}

export function wrap(text: string, max = MAX_LETTERS): string[] {
  const lines = ['']
  for (const word of text.split(' ').flatMap(w => w.match(new RegExp(`.{1,${max}}`, 'gu')) ?? [''])) {
    const last = lines[lines.length - 1]
    if (last && last.length + word.length + 1 > max) lines.push(word)
    else lines[lines.length - 1] = last ? `${last} ${word}` : word
  }
  return lines
}

function boxOf(shape: BoxShape, text: string): Box {
  const lines = wrap(text)
  const width = Math.max(...lines.map(line => line.length)) * LETTER, height = lines.length * LINE_HEIGHT
  // Στον ρόμβο το κείμενο χωρά όταν πλάτος/w + ύψος/h ≤ 1
  if (shape === 'decision') return { shape, lines, x: 0, y: 0, w: Math.max(90, width * 1.6 + 16), h: height / 0.36 }
  return { shape, lines, x: 0, y: 0, w: Math.max(84, width + (shape === 'process' ? 24 : 44)), h: height + 16 }
}

const part = (values: Partial<Part>): Part =>
  ({ boxes: [], lines: [], labels: [], left: 0, right: 0, height: 0, open: true, joins: false, ...values })

const move = ({ boxes, lines, labels }: Drawing, dx: number, dy: number): Drawing => ({
  boxes: boxes.map(box => ({ ...box, x: box.x + dx, y: box.y + dy })),
  lines: lines.map(line => ({ ...line, points: line.points.map(([x, y]): [number, number] => [x + dx, y + dy]) })),
  labels: labels.map(label => ({ ...label, x: label.x + dx, y: label.y + dy })),
})
const merge = (...drawings: Drawing[]): Drawing => ({
  boxes: drawings.flatMap(d => d.boxes), lines: drawings.flatMap(d => d.lines), labels: drawings.flatMap(d => d.labels),
})
const path = (arrow: boolean, ...points: [number, number][]): Line => ({ points, arrow })

function sequence(blocks: Block[]): Part {
  let all = part({})
  blocks.forEach((block, i) => {
    const next = place(block)
    const top = i ? all.height + GAP : 0
    const link = i && all.open ? [path(!next.joins, [0, all.height], [0, top])] : []
    all = {
      ...merge(all, { boxes: [], lines: link, labels: [] }, move(next, 0, top)),
      left: Math.max(all.left, next.left), right: Math.max(all.right, next.right), height: top + next.height,
      open: next.open, joins: i ? all.joins : next.joins,
    }
  })
  return all
}

function place(block: Block): Part {
  switch (block.shape) {
    case 'if':     return placeIf(block.text, sequence(block.yes), sequence(block.no))
    case 'while':  return placeWhile(block.text, sequence(block.body))
    case 'repeat': return placeRepeat(block.text, sequence(block.body))
    default: {
      const box = boxOf(block.shape === 'return' ? 'terminal' : block.shape, block.text)
      return part({ boxes: [box], left: box.w / 2, right: box.w / 2, height: box.h, open: block.shape !== 'return' })
    }
  }
}

const isEmpty = (p: Part) => p.boxes.length === 0

function placeIf(text: string, yes: Part, no: Part): Part {
  const box = boxOf('decision', text), half = box.w / 2, middle = box.h / 2, start = box.h + GAP

  if (isEmpty(no)) {
    const end = start + yes.height + GAP, right = Math.max(yes.right, half + LABEL_WIDTH) + SIDE
    return part({
      ...merge({
        boxes: [box],
        lines: [
          path(!isEmpty(yes) && !yes.joins, [0, box.h], [0, start]),
          ...(yes.open ? [path(false, [0, start + yes.height], [0, end])] : []),
          path(false, [half, middle], [right, middle], [right, end], [0, end]),
        ],
        labels: [{ text: YES, x: 6, y: box.h + 16 }, { text: NO, x: half + 6, y: middle - 6 }],
      }, move(yes, 0, start)),
      left: Math.max(half, yes.left), right, height: end,
    })
  }

  const yesAxis = -Math.max(half + LABEL_WIDTH, yes.right + SIDE), noAxis = Math.max(half + LABEL_WIDTH, no.left + SIDE)
  const end = start + Math.max(yes.height, no.height) + GAP
  const branch = (axis: number, side: number, body: Part): Line[] => [
    path(!isEmpty(body) && !body.joins, [side, middle], [axis, middle], [axis, start]),
    ...(body.open ? [path(false, [axis, start + body.height], [axis, end], [0, end])] : []),
  ]
  return part({
    ...merge({
      boxes: [box], lines: [...branch(yesAxis, -half, yes), ...branch(noAxis, half, no)],
      labels: [{ text: YES, x: -half - LABEL_WIDTH + 2, y: middle - 6 }, { text: NO, x: half + 2, y: middle - 6 }],
    }, move(yes, yesAxis, start), move(no, noAxis, start)),
    left: yes.left - yesAxis, right: noAxis + no.right, height: end, open: yes.open || no.open,
  })
}

function placeWhile(text: string, body: Part): Part {
  const box = { ...boxOf('decision', text), y: GAP }, half = box.w / 2
  const start = box.y + box.h + GAP, bottom = start + body.height, end = bottom + 2 * TURN
  const left = Math.max(half, body.left) + SIDE, right = Math.max(half + LABEL_WIDTH, body.right) + SIDE
  const middle = box.y + box.h / 2
  return part({
    ...merge({
      boxes: [box],
      lines: [
        path(true, [0, 0], [0, box.y]),
        path(!isEmpty(body) && !body.joins, [0, box.y + box.h], [0, start]),
        ...(body.open ? [path(true, [0, bottom], [0, bottom + TURN], [-left, bottom + TURN], [-left, 0], [0, 0])] : []),
        path(false, [half, middle], [right, middle], [right, end], [0, end]),
      ],
      labels: [{ text: YES, x: 6, y: box.y + box.h + 16 }, { text: NO, x: half + 6, y: middle - 6 }],
    }, move(body, 0, start)),
    left, right, height: end, joins: true,
  })
}

function placeRepeat(text: string, body: Part): Part {
  const top = GAP + body.height + GAP
  const box = { ...boxOf('decision', text), y: top }, half = box.w / 2, middle = top + box.h / 2
  const left = Math.max(half + LABEL_WIDTH, body.left) + SIDE
  return part({
    ...merge({
      boxes: [box],
      lines: [
        path(!isEmpty(body) && !body.joins, [0, 0], [0, GAP]),
        ...(body.open ? [path(true, [0, GAP + body.height], [0, top])] : []),
        path(true, [-half, middle], [-left, middle], [-left, 0], [0, 0]),
      ],
      labels: [{ text: NO, x: -half - LABEL_WIDTH, y: middle - 6 }, { text: YES, x: 6, y: top + box.h + 16 }],
    }, move(body, 0, GAP)),
    left, right: Math.max(half, body.right, LABEL_WIDTH), height: top + box.h, joins: true,
  })
}

/** Πού μπαίνει κάθε κουτί και κάθε γραμμή, από την Αρχή ως το Τέλος. */
export function layoutChart(blocks: Block[]): Layout {
  const all = sequence([{ shape: 'terminal', text: 'Αρχή' }, ...blocks, { shape: 'terminal', text: 'Τέλος' }])
  return { ...move(all, all.left + MARGIN, MARGIN), width: all.left + all.right + 2 * MARGIN, height: all.height + 2 * MARGIN }
}
