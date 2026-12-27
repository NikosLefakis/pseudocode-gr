import { useEffect, useRef, useState } from 'react'
import { reducedMotion } from './motion'

const ROLL_MS = 520

/** Αριθμός που ανεβαίνει μετρώντας ως τη νέα τιμή. Προς τα κάτω αλλάζει αμέσως. */
export function RollingNumber({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const now = useRef(value)
  useEffect(() => {
    const from = now.current
    const put = (next: number) => { now.current = next; setShown(next) }
    if (value <= from || reducedMotion()) { put(value); return }
    const start = performance.now()
    let frame = requestAnimationFrame(function roll(time) {
      const share = Math.max(0, Math.min(1, (time - start) / ROLL_MS))
      put(Math.round(from + (value - from) * (1 - (1 - share) ** 3)))
      if (share < 1) frame = requestAnimationFrame(roll)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{shown}</>
}
