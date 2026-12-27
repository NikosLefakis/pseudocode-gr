import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { FLIGHT_MS, throwCoin } from './coinFlight'
import { reducedMotion } from './motion'
import { Pig } from './Pig'
import type { PigScene } from './pigScene'

const DRAG_FROM = 8            // pixels· πιο λίγο είναι πάτημα, όχι σύρσιμο
const SPEED_WINDOW = 80        // ms· η ταχύτητα μετριέται στις τελευταίες κινήσεις μόνο
interface Drag { start: number; moved: boolean; track: { x: number; at: number }[] }

/** Ο κουμπαράς που πιάνεται: πάτημα για την επόμενη εντολή, σύρσιμο για να γυρίσει. */
export function Pig3D({ amount, goal, happy, light, moving, label, coinFrom, onLand, onPress }: {
  coinFrom: () => Element | null        // ο αριθμός του κώδικα που γίνεται κέρμα
  onLand: (amount: number) => void      // το ποσό φάνηκε μέσα στον κουμπαρά
  amount: number; goal: number; happy: boolean; light: boolean; moving: boolean; label: string; onPress: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<PigScene | null>(null)
  const drag = useRef<Drag | null>(null)
  const dragged = useRef(false)
  const [flat, setFlat] = useState(false)      // χωρίς WebGL μένει το απλό σχέδιο

  const [ready, setReady] = useState(false)
  const latest = useRef({ look: { fill: amount / goal, happy, light }, moving })
  latest.current = { look: { fill: amount / goal, happy, light }, moving }
  const given = useRef(amount)                 // το ποσό του τελευταίου κέρματος
  const landed = useRef(onLand)
  landed.current = onLand

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let gone = false
    const lost = () => { setFlat(true); landed.current(given.current) }
    // Το three.js έρχεται χωριστά, ώστε η σελίδα να ανοίγει χωρίς να το περιμένει
    import('./pigScene').then(({ createPigScene }) => {
      if (gone) return
      scene.current = createPigScene(element, reducedMotion(), () => landed.current(given.current))
      scene.current.show(latest.current.look)
      scene.current.run(latest.current.moving)
      setReady(true)
    }).catch(lost)
    element.addEventListener('webglcontextlost', lost)
    return () => { gone = true; element.removeEventListener('webglcontextlost', lost); scene.current?.stop(); scene.current = null }
  }, [])
  useEffect(() => {
    const pig = scene.current, more = amount > given.current
    const falls = Boolean(pig) && more && latest.current.moving && !reducedMotion()
    const token = falls ? coinFrom() : null
    pig?.show({ fill: amount / goal, happy, light }, token ? FLIGHT_MS / 1000 : 0)
    if (amount === given.current) return
    given.current = amount                     // μετά το show, που ίσως μόλις έριξε το προηγούμενο κέρμα
    if (pig && token) throwCoin(token, pig.mouth())
    if (!falls) onLand(amount)
  }, [amount, goal, happy, light])
  useEffect(() => { scene.current?.run(moving) }, [moving])
  // Ακολουθεί τον δείκτη όπου κι αν είναι στη σελίδα. Σε ό,τι έχει data-pig στρέφεται ολόκληρος
  useEffect(() => {
    let noticed: Element | null = null
    /** Το κουμπί που τον ενδιαφέρει κάτω από τον δείκτη. Αντιδρά μία φορά, όταν φτάσει εκεί. */
    const attend = (target: EventTarget | null) => {
      const button = target instanceof Element ? target.closest('[data-pig]') : null
      if (button && button !== noticed) scene.current?.notice()
      return (noticed = button)
    }
    const share = (at: number, middle: number, reach: number) => Math.max(-1, Math.min(1, (at - middle) / reach))
    const look = (x: number, y: number, box: DOMRect) =>
      scene.current?.glance(share(x, box.left + box.width / 2, innerWidth / 2), share(y, box.top + box.height / 2, innerHeight / 2))
    const follow = (e: globalThis.PointerEvent) => {
      const box = canvas.current?.getBoundingClientRect()
      if (!box || drag.current || e.pointerType !== 'mouse') return
      const button = attend(e.target)
      const to = button?.getBoundingClientRect()
      look(to ? to.left + to.width / 2 : e.clientX, to ? to.top + to.height / 2 : e.clientY, box)
    }
    const focus = (e: FocusEvent) => {
      const box = canvas.current?.getBoundingClientRect(), to = attend(e.target)?.getBoundingClientRect()
      if (box && to) look(to.left + to.width / 2, to.top + to.height / 2, box)
    }
    const cheer = (e: MouseEvent) => { if (e.target instanceof Element && e.target.closest('[data-pig=cheer]')) scene.current?.delight() }
    const away = () => { noticed = null; scene.current?.glance(0, 0) }
    window.addEventListener('pointermove', follow, { passive: true })
    window.addEventListener('focusin', focus)
    window.addEventListener('click', cheer)
    document.documentElement.addEventListener('pointerleave', away)
    return () => { window.removeEventListener('pointermove', follow); window.removeEventListener('focusin', focus); window.removeEventListener('click', cheer); document.documentElement.removeEventListener('pointerleave', away) }
  }, [])

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    drag.current = { start: e.clientX, moved: false, track: [{ x: e.clientX, at: e.timeStamp }] }
    e.currentTarget.setPointerCapture(e.pointerId)
    scene.current?.press(true)
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), now = drag.current
    if (!now) return
    if (!now.moved) {
      if (Math.abs(e.clientX - now.start) < DRAG_FROM) return
      now.moved = dragged.current = true
      scene.current?.press(false)
      scene.current?.hold()
    }
    scene.current?.turn((e.clientX - now.track[now.track.length - 1].x) / box.width * Math.PI)
    now.track.push({ x: e.clientX, at: e.timeStamp })
  }
  const up = (e: PointerEvent<HTMLButtonElement>) => {
    const now = drag.current
    drag.current = null
    scene.current?.press(false)
    if (!now?.moved) return
    const recent = now.track.filter(point => e.timeStamp - point.at < SPEED_WINDOW)
    const [first, last] = [recent[0], recent[recent.length - 1]]
    const seconds = first && last ? (last.at - first.at) / 1000 : 0
    scene.current?.release(seconds > 0 ? (last.x - first.x) / seconds / e.currentTarget.clientWidth * Math.PI : 0)
  }
  return (
    <button type="button" data-dense aria-label={label} className="pig-hold"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      onClick={() => { if (!dragged.current) onPress(); dragged.current = false }}>
      {flat ? <Pig amount={amount} goal={goal} happy={happy} /> : <canvas ref={canvas} aria-hidden="true" className={ready ? 'is-ready' : ''} />}
    </button>
  )
}
