import { DirectionalLight, Group, Mesh, NeutralToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Material } from 'three'
import { advance, project, rest, spring, type Spring } from '../../spring'
import { createPigModel, FLOOR } from './pigModel'
import type { Mouth } from './coinFlight'
import { studioLight } from './pigStudio'

export interface PigLook { fill: number; happy: boolean; light: boolean }

const FACING = -0.62, TILT = 0.25                 // η πόζα του: κοιτά δεξιά και λίγο προς εμάς
const EMPTY = -1.15, FIRST = -0.72, FULL = 0.6    // το ύψος του υγρού μέσα στην κοιλιά
const SLOT = { x: -0.05, y: 0.98 }
const COIN_START = 1.72, COIN_AWAY = 9, GRAVITY = 13
const COIN_THROWN = 1.5, COIN_RADIUS = 0.25        // το κέρμα που ήρθε από τον κώδικα συνεχίζει από εδώ, σε πλήρες μέγεθος
const GLAD = 1.6                                  // δευτερόλεπτα που χαμογελά όταν τον πατήσουν ή κατεβάσουν την εφαρμογή
const TREASURE = 9                                // κέρματα που πετάγονται όταν γεμίσει
const DENSITY = 2, SLOW_FRAME = 1 / 32, SLOW_FRAMES = 45
const TURN = 2 * Math.PI

type Part = 'yaw' | 'pitch' | 'roll' | 'size' | 'level' | 'squish' | 'lift' | 'eye' | 'tiltX' | 'tiltZ' | 'wave' | 'ears' | 'stride' | 'gazeX' | 'gazeY'
// ελατήριο: [ταχύτητα απόκρισης, απόσβεση]
const FEEL: Record<Part, [response: number, damping: number]> = {
  yaw: [0.95, 0.82], pitch: [0.6, 1], roll: [0.7, 0.7], size: [0.8, 0.72], level: [0.6, 0.72], squish: [0.38, 0.4], lift: [0.52, 0.5], eye: [0.22, 1],
  tiltX: [0.75, 0.14], tiltZ: [0.85, 0.14], wave: [1.5, 1], ears: [0.42, 0.24], stride: [0.3, 1], gazeX: [0.35, 0.9], gazeY: [0.35, 0.9],
}
const names = Object.keys(FEEL) as Part[]
const heightOf = (fill: number) => (fill <= 0 ? EMPTY : FIRST + (FULL - FIRST) * Math.min(1, fill))

/** Στήνει τον κουμπαρά και του δίνει φυσική κίνηση. Καλεί το `onLand` όταν ένα κέρμα βρει το υγρό. Σφάλμα όπου δεν υπάρχει WebGL. */
export function createPigScene(canvas: HTMLCanvasElement, still: boolean, onLand: () => void) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.toneMapping = NeutralToneMapping
  let density = Math.min(DENSITY, window.devicePixelRatio)

  const scene = new Scene(), camera = new PerspectiveCamera(27.4, 1, 1, 20)
  camera.position.z = 7.2
  scene.environment = studioLight(renderer)
  const key = new DirectionalLight('#ffffff', 0.9)
  key.position.set(-2.5, 5, 4)
  scene.add(key)

  // κλίση προς εμάς → πάτωμα → σώμα που πιέζεται από τα πόδια
  const stage = new Group(), body = new Group(), model = createPigModel()
  body.position.y = FLOOR
  model.pig.position.y = -FLOOR
  body.add(model.pig)
  stage.add(model.shadow, body)
  scene.add(stage)

  const parts = Object.fromEntries(names.map(name => [name, spring(0)])) as Record<Part, Spring>
  Object.assign(parts, {
    yaw: spring(still ? FACING : FACING - 3.4, FACING), pitch: spring(TILT), size: spring(still ? 1 : 0.55, 1), level: spring(EMPTY), eye: spring(1),
  })
  let look: PigLook = { fill: 0, happy: false, light: false }
  let glanceX = 0, glanceY = 0, held = false, pressed = false, active = true
  let coinY = COIN_AWAY, coinSpeed = 0, frame = 0, before = 0, clock = 0, slow = 0, step = 0
  let coinWait = 0, gladUntil = 0
  let nextBlink = 2.5, nextTwitch = 3.5

  const coin = model.newCoin()
  const treasure = Array.from({ length: TREASURE }, () => ({ mesh: model.newCoin(), x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, spin: 0, left: 0 }))

  const happy = () => look.happy || clock < gladUntil

  const pose = () => {
    const value = (name: Part) => parts[name].value
    const breath = still ? 0 : Math.sin(clock * 2.1) * 0.006
    const size = value('size'), squish = value('squish') + breath
    stage.rotation.x = value('pitch')
    body.position.y = FLOOR + Math.max(-0.02, value('lift'))
    body.scale.set(size * (1 + squish * 0.5), size * (1 - squish), size * (1 + squish * 0.5))
    model.pig.rotation.set(0, value('yaw'), value('roll'))

    const stride = value('stride'), tuck = Math.max(0, value('lift')) * 0.7
    model.legs.forEach((leg, i) => {       // διαγώνια ζευγάρια, όπως τροχάζει ένα ζώο
      leg.rotation.z = Math.sin(step + (i === 0 || i === 3 ? 0 : Math.PI)) * stride + (i < 2 ? tuck : -tuck)
    })
    model.ears.forEach((ear, i) => { ear.rotation.set((i ? -1 : 1) * value('ears') * 0.6, 0, value('ears') * 0.5 - value('lift') * 0.35) })
    model.tail.rotation.set(still ? 0 : Math.sin(clock * (happy() ? 13 : 3.2)) * (happy() ? 0.45 : 0.16), value('tiltX') * 0.8, 0)
    model.snout.scale.setScalar(1 + (still ? 0 : Math.sin(clock * 2.1 + 0.8) * 0.012))
    for (const { open, pupil, smile } of model.eyes) {
      const lid = Math.max(0.04, value('eye'))
      open.scale.set(1 + (1 - lid) * 0.1, lid, 1)
      open.visible = !(happy() && lid < 0.3)
      smile.visible = !open.visible
      pupil.position.x = value('gazeX') * 0.034
      pupil.position.y = -value('gazeY') * 0.03
    }

    const { uniforms } = model
    uniforms.level.value = value('level')
    uniforms.tiltX.value = value('tiltX')
    uniforms.tiltZ.value = value('tiltZ')
    uniforms.wave.value = value('wave')
    uniforms.time.value = clock

    coin.visible = coinY !== COIN_AWAY && coinWait <= 0
    coin.position.set(SLOT.x, coinY, 0)
    coin.scale.setScalar(Math.min(1, 0.15 + (COIN_START - coinY) * 5))     // εμφανίζεται μεγαλώνοντας, μέσα στα όρια του καμβά
    coin.rotation.y = Math.max(0, coinY - SLOT.y - 0.2) * 7      // γυρίζει στον αέρα και ισιώνει πριν από τη σχισμή
    for (const { mesh, x, y, z, spin, left } of treasure) {
      mesh.visible = left > 0
      mesh.position.set(x, y, z)
      mesh.rotation.set(spin, spin * 0.7, 0)
      mesh.scale.setScalar(0.62 * Math.min(1, left * 3))
    }
    const high = Math.max(0, value('lift')), shade = model.shadow.material.uniforms
    shade.strength.value = (look.light ? 0.26 : 0.55) * Math.min(1, size) / (1 + high * 2.2)
    shade.spread.value = size * (1 + high * 0.35)
    shade.glow.value = Math.max(0, (value('level') - EMPTY) / (FULL - EMPTY)) * (look.light ? 0.7 : 0.35)
    renderer.render(scene, camera)
  }

  /** Το κέρμα βρήκε το υγρό. */
  const land = () => {
    coinY = COIN_AWAY
    coinWait = 0
    onLand()
    parts.level.target = heightOf(look.fill)
    if (still) return
    parts.wave.velocity += 0.75
    parts.tiltX.velocity += 1.5
    parts.tiltZ.velocity -= 0.9
    parts.squish.velocity += 1.2
    parts.ears.velocity += 5
  }
  const cheer = () => {
    if (!held) parts.yaw.target += TURN
    parts.lift.velocity = 5
    parts.squish.velocity -= 1.2
    parts.ears.velocity += 9
    parts.tiltX.velocity += 1.2
    treasure.forEach((piece, i) => {
      const angle = (i / TREASURE) * TURN
      Object.assign(piece, { x: SLOT.x, y: SLOT.y, z: 0, spin: i, left: 1.4 + (i % 3) * 0.12, dx: Math.cos(angle) * (0.8 + (i % 3) * 0.35), dy: 2 + (i % 4) * 0.25, dz: Math.sin(angle) * 0.9 })
    })
  }

  const live = (seconds: number) => {
    clock += seconds
    if (coinWait > 0) coinWait -= seconds
    else if (coinY !== COIN_AWAY) {
      coinSpeed += GRAVITY * seconds
      coinY -= coinSpeed * seconds
      if (coinY < Math.max(-0.65, parts.level.value - 0.15)) land()
    }
    for (const piece of treasure) {
      if (piece.left <= 0) continue
      piece.dy -= GRAVITY * 0.55 * seconds
      piece.x += piece.dx * seconds
      piece.y += piece.dy * seconds
      piece.z += piece.dz * seconds
      if (piece.y < FLOOR + 0.16 && piece.dy < 0) { piece.y = FLOOR + 0.16; piece.dy *= -0.42 }
      piece.spin += seconds * 8
      piece.left -= seconds
    }
    if (clock > nextBlink) {
      nextBlink = clock + (parts.eye.target ? 0.12 : 2.4 + Math.random() * 3)
      if (!happy()) parts.eye.target = parts.eye.target ? 0 : 1
    }
    if (gladUntil && clock >= gladUntil) { gladUntil = 0; parts.eye.target = look.happy ? 0 : 1 }
    if (clock > nextTwitch) {
      nextTwitch = clock + 2.5 + Math.random() * 4
      parts.ears.velocity += 3.5
    }
  }

  const tick = (now: number) => {
    const passed = (now - before) / 1000, seconds = Math.min(0.05, passed)
    before = now
    if (!still) live(seconds)
    const spin = parts.yaw.velocity, turning = Math.abs(held ? 0 : spin)
    parts.stride.target = Math.min(0.5, turning * 0.16)
    step += Math.min(16, 6 + turning * 3) * seconds
    for (const name of names) {
      if (still) rest(parts[name])
      else if (name !== 'yaw' || !held) advance(parts[name], seconds, ...FEEL[name])
    }
    parts.tiltX.velocity += (parts.yaw.velocity - spin) * 0.16      // το υγρό αργεί να ακολουθήσει το σώμα που γυρίζει
    pose()
    // Αργή κάρτα γραφικών: λιγότερα pixels αντί για κομμένη κίνηση
    slow = passed > SLOW_FRAME && passed < 0.5 ? slow + 1 : Math.max(0, slow - 1)
    if (slow > SLOW_FRAMES && density > 1) { density = 1; slow = 0; fit() }
    frame = active && !still ? requestAnimationFrame(tick) : 0
  }
  const wake = () => {
    if (frame || !active) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }
  const fit = () => {
    const width = Math.max(1, canvas.clientWidth), height = Math.max(1, canvas.clientHeight)
    renderer.setPixelRatio(density)
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    pose()
  }
  const resize = new ResizeObserver(fit)
  resize.observe(canvas)
  wake()

  const face = () => {
    parts.gazeX.target = glanceX
    parts.gazeY.target = glanceY
    if (held || still) return
    const turns = Math.round((parts.yaw.target - FACING) / TURN)
    parts.yaw.target = FACING + turns * TURN + glanceX * 0.3
    parts.pitch.target = TILT + glanceY * 0.13
    parts.roll.target = -glanceY * 0.05
    wake()
  }

  return {
    /** thrownFor: πόσα δευτερόλεπτα ταξιδεύει ακόμη το κέρμα έξω από τον καμβά. 0: πέφτει κατευθείαν από πάνω. */
    show(next: PigLook, thrownFor = 0) {
      const more = next.fill > look.fill, filled = next.happy && !look.happy
      look = next
      model.tint.value.set(next.light ? '#a8728a' : '#a9bff2')
      if (more && !still) {
        if (coinY !== COIN_AWAY) land()            // το προηγούμενο κέρμα δεν πρόλαβε να πέσει
        coinY = thrownFor ? COIN_THROWN : COIN_START
        coinSpeed = thrownFor ? 1.6 : 0.6
        coinWait = thrownFor
      } else if (coinY === COIN_AWAY || !more) { coinY = COIN_AWAY; coinWait = 0; parts.level.target = heightOf(next.fill) }
      parts.eye.target = happy() ? 0 : 1
      if (filled && !still) cheer()
      wake()
    },
    /** Κινείται μόνο όσο φαίνεται στην οθόνη. */
    run(on: boolean) { active = on; if (on) wake() },
    press(down: boolean) {
      if (pressed === down) return
      pressed = down
      parts.squish.target = down ? 0.09 : 0
      if (down && !still) parts.ears.velocity += 3
      wake()
    },
    /** Γυρίζει λίγο προς τον δείκτη και τον ακολουθεί με τα μάτια. x, y από -1 ως 1. */
    glance(x: number, y: number) { glanceX = x; glanceY = y; face() },
    /** Κάτι του τράβηξε την προσοχή: τεντώνει τα αυτιά. */
    notice() { if (still) return; parts.ears.velocity += 7; parts.lift.velocity += 0.9; wake() },
    /** Χαίρεται για λίγο, όπως όταν γεμίζει. */
    delight() { if (still) return; gladUntil = clock + GLAD; parts.eye.target = 0; cheer(); wake() },
    /** Πού πρέπει να φτάσει ένα κέρμα που έρχεται από αλλού στη σελίδα. */
    mouth(): Mouth {
      const box = canvas.getBoundingClientRect(), spot = model.pig.localToWorld(new Vector3(SLOT.x, COIN_THROWN, 0))
      const away = camera.position.distanceTo(spot), size = (COIN_RADIUS * 2 * camera.projectionMatrix.elements[5] * box.height) / 2 / away
      spot.project(camera)
      return { x: box.left + ((spot.x + 1) / 2) * box.width, y: box.top + ((1 - spot.y) / 2) * box.height, size }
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
    stop() {
      cancelAnimationFrame(frame)
      frame = -1
      resize.disconnect()
      scene.traverse(item => {
        if (!(item instanceof Mesh)) return
        item.geometry.dispose()
        ;(item.material as Material).dispose()
      })
      scene.environment?.dispose()
      renderer.dispose()
    },
  }
}
export type PigScene = ReturnType<typeof createPigScene>
