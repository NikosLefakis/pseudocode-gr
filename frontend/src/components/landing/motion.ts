import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Αν φαίνεται τώρα αρκετά το στοιχείο. Ό,τι κινείται μόνο του σταματά όταν βγει από την οθόνη. */
export function useOnScreen<T extends Element>(share: number) {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: share })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [share])
  return [ref, visible] as const
}

type WithTransition = Document & { startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> } }

/** Η αλλαγή απλώνεται σαν κύκλος από το σημείο που πατήθηκε. Σε παλιό browser γίνεται απλώς αμέσως. */
export function spreadFrom(target: Element, update: () => void) {
  const page = document as WithTransition
  if (!page.startViewTransition || reducedMotion()) return update()
  const box = target.getBoundingClientRect()
  const [x, y] = [box.left + box.width / 2, box.top + box.height / 2]
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  page.startViewTransition(() => flushSync(update)).ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' })
  }).catch(() => {})   // η μετάβαση ακυρώνεται αν πατηθεί άλλο χρώμα πριν τελειώσει
}

/** Το πλαίσιο με τον κώδικα της αρχικής μεγαλώνει και γίνεται ο χώρος του κώδικα στην εφαρμογή. */
export function growInto(update: () => void) {
  const page = document as WithTransition, root = document.documentElement
  if (!page.startViewTransition || reducedMotion()) return update()
  root.dataset.move = 'open'       // τα ονόματα της μετάβασης ισχύουν μόνο τώρα, για να μη μπλέκουν με την αλλαγή χρωμάτων
  const { ready, finished } = page.startViewTransition(() => flushSync(update))
  ready.catch(() => {})
  finished.catch(() => {}).finally(() => { delete root.dataset.move })
}
