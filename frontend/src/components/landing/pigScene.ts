import { advance, project, rest, settled, spring, type Spring } from '../../spring'
import { FRAGMENT, VERTEX } from './pigShader'

export interface PigLook { fill: number; happy: boolean; light: boolean }

const FACING = -0.62, TILT = 0.25                 // η πόζα του: κοιτά δεξιά και λίγο προς εμάς
const EMPTY = -1.02, FULL = 0.62                  // το ύψος του υγρού μέσα στην κοιλιά
const COIN_START = 1.75, COIN_AWAY = 9, GRAVITY = 15
const DENSITY = 2, MAX_PIXELS = 960                // διπλή ανάλυση για λείες άκρες, με όριο για τις αδύναμες κάρτες γραφικών
const TURN = 2 * Math.PI
const BLINK_EVERY = 4200                          // ms

type Part = 'yaw' | 'pitch' | 'level' | 'squish' | 'lift' | 'eye' | 'tiltX' | 'tiltZ'
// ελατήριο: [ταχύτητα απόκρισης, απόσβεση]
const FEEL: Record<Part, [response: number, damping: number]> = { yaw: [0.9, 0.85], pitch: [0.6, 1], level: [0.55, 0.8], squish: [0.38, 0.42], lift: [0.5, 0.5], eye: [0.25, 1], tiltX: [0.75, 0.16], tiltZ: [0.85, 0.16] }

const heightOf = (fill: number) => (fill <= 0 ? EMPTY : -0.95 + (FULL + 0.95) * Math.min(1, fill))

function compile(gl: WebGLRenderingContext): WebGLProgram | null {
  const program = gl.createProgram()
  if (!program) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

/** Ζωγραφίζει τον κουμπαρά και του δίνει φυσική κίνηση. Δίνει null όπου δεν υπάρχει WebGL. */
export function createPigScene(canvas: HTMLCanvasElement, still: boolean) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  const program = gl && compile(gl)
  if (!gl || !program) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(program, 'at')
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  const places = new Map<string, WebGLUniformLocation | null>()
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
    return places.get(name)!
  }

  const parts: Record<Part, Spring> = {
    yaw: spring(still ? FACING : FACING - 2.4, FACING), pitch: spring(TILT), level: spring(EMPTY),
    squish: spring(0), lift: spring(0), eye: spring(1), tiltX: spring(0), tiltZ: spring(0),
  }
  const names = Object.keys(FEEL) as Part[]
  let look: PigLook = { fill: 0, happy: false, light: false }
  let glanceX = 0, glanceY = 0, blink = 0
  let coin = COIN_AWAY, coinSpeed = 0, held = false, pressed = false, frame = 0, before = 0

  const draw = () => {
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform2f(place('size'), canvas.width, canvas.height)
    gl.uniform2f(place('slosh'), parts.tiltX.value, parts.tiltZ.value)
    for (const name of ['yaw', 'pitch', 'level', 'squish', 'lift', 'eye'] as const) gl.uniform1f(place(name), parts[name].value)
    gl.uniform1f(place('coin'), coin)
    gl.uniform1f(place('light'), look.light ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const land = () => {
    coin = COIN_AWAY
    parts.level.target = heightOf(look.fill)
    if (still) return
    parts.tiltX.velocity += 1.5
    parts.tiltZ.velocity -= 0.9
    parts.squish.velocity += 1.1
  }

  const tick = (now: number) => {
    const seconds = Math.min(0.05, (now - before) / 1000)
    before = now
    if (coin !== COIN_AWAY) {
      coinSpeed += GRAVITY * seconds
      coin -= coinSpeed * seconds
      if (coin < Math.max(-0.7, parts.level.value - 0.2)) land()
    }
    const spin = parts.yaw.velocity
    for (const name of names) {
      if (still) rest(parts[name])
      else if (name !== 'yaw' || !held) advance(parts[name], seconds, ...FEEL[name])
    }
    // το υγρό αργεί να ακολουθήσει το σώμα που γυρίζει
    parts.tiltX.velocity += (parts.yaw.velocity - spin) * 0.16
    draw()
    frame = coin !== COIN_AWAY || held || names.some(name => !settled(parts[name])) ? requestAnimationFrame(tick) : 0
  }
  const wake = () => {
    if (frame) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }

  const resize = new ResizeObserver(() => {
    const density = Math.min(DENSITY, MAX_PIXELS / Math.max(1, canvas.clientHeight))
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * density))
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * density))
    draw()
  })
  resize.observe(canvas)
  wake()

  const pose = () => {
    if (held || still) return
    const turns = Math.round((parts.yaw.target - FACING) / TURN)
    parts.yaw.target = FACING + turns * TURN + glanceX * 0.28
    parts.pitch.target = TILT + glanceY * 0.12
    wake()
  }
  const blinking = still ? 0 : window.setInterval(() => {
    if (look.happy) return
    parts.eye.target = 0
    blink = window.setTimeout(() => { parts.eye.target = look.happy ? 0 : 1; wake() }, 130)
    wake()
  }, BLINK_EVERY)

  return {
    show(next: PigLook) {
      const more = next.fill > look.fill, cheer = next.happy && !look.happy
      look = next
      if (more && !still) {
        if (coin !== COIN_AWAY) land()            // το προηγούμενο κέρμα δεν πρόλαβε να πέσει
        coin = COIN_START
        coinSpeed = 1
      } else if (coin === COIN_AWAY || !more) { coin = COIN_AWAY; parts.level.target = heightOf(next.fill) }
      parts.eye.target = next.happy ? 0 : 1
      if (cheer && !still) {
        if (!held) parts.yaw.target += TURN
        parts.lift.velocity = 4.2
        parts.squish.velocity -= 1
      }
      wake()
    },
    press(down: boolean) {
      if (pressed === down) return
      pressed = down
      parts.squish.target = down ? 0.07 : 0
      wake()
    },
    /** Γυρίζει λίγο προς τον δείκτη. x, y από -1 ως 1. */
    glance(x: number, y: number) {
      glanceX = x
      glanceY = y
      pose()
    },
    hold() { held = true; parts.yaw.velocity = 0; wake() },
    turn(radians: number) { parts.yaw.value += radians; parts.yaw.target = parts.yaw.value; parts.tiltX.velocity += radians * 1.4; wake() },
    /** Συνεχίζει με την ταχύτητα που τον άφησε το χέρι και σταματά στην πόζα του. */
    release(velocity: number) {
      held = false
      const landing = parts.yaw.value + project(velocity)
      parts.yaw.velocity = still ? 0 : velocity
      parts.yaw.target = FACING + Math.round((landing - FACING) / TURN) * TURN
      wake()
    },
    stop() { clearInterval(blinking); clearTimeout(blink); cancelAnimationFrame(frame); frame = -1; resize.disconnect() },
  }
}
export type PigScene = NonNullable<ReturnType<typeof createPigScene>>
