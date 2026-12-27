import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { reducedMotion } from './motion'
import { Pig } from './Pig'
import { createPigScene, type PigScene } from './pigScene'

const DRAG_FROM = 8            // pixels· πιο λίγο είναι πάτημα, όχι σύρσιμο
const SPEED_WINDOW = 80        // ms· η ταχύτητα μετριέται στις τελευταίες κινήσεις μόνο
interface Drag { start: number; moved: boolean; track: { x: number; at: number }[] }

/** Ο κουμπαράς που πιάνεται: πάτημα για την επόμενη εντολή, σύρσιμο για να γυρίσει. */
export function Pig3D({ amount, goal, happy, light, label, onPress }: { amount: number; goal: number; happy: boolean; light: boolean; label: string; onPress: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<PigScene | null>(null)
  const drag = useRef<Drag | null>(null)
  const dragged = useRef(false)
  const [flat, setFlat] = useState(false)      // χωρίς WebGL μένει το απλό σχέδιο

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    scene.current = createPigScene(element, reducedMotion())
    if (!scene.current) return setFlat(true)
    const lost = () => setFlat(true)
    element.addEventListener('webglcontextlost', lost)
    return () => { element.removeEventListener('webglcontextlost', lost); scene.current?.stop(); scene.current = null }
  }, [])
  useEffect(() => { scene.current?.show({ fill: amount / goal, happy, light }) }, [amount, goal, happy, light])

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    dragged.current = false
    drag.current = { start: e.clientX, moved: false, track: [{ x: e.clientX, at: e.timeStamp }] }
    e.currentTarget.setPointerCapture(e.pointerId)
    scene.current?.press(true)
  }
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.getBoundingClientRect(), now = drag.current
    if (!now) {
      if (e.pointerType === 'mouse') scene.current?.glance((e.clientX - box.left) / box.width * 2 - 1, (e.clientY - box.top) / box.height * 2 - 1)
      return
    }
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
      onPointerLeave={() => { if (!drag.current) scene.current?.glance(0, 0) }}
      onClick={() => { if (!dragged.current) onPress(); dragged.current = false }}>
      {flat ? <Pig amount={amount} goal={goal} happy={happy} /> : <canvas ref={canvas} aria-hidden="true" />}
    </button>
  )
}
