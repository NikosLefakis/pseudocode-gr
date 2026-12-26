import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Γίνεται true την πρώτη φορά που φαίνεται αρκετά το στοιχείο. */
export function useSeen<T extends Element>(share = 0.6) {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    if (!ref.current || seen) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setSeen(true) }, { threshold: share })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [seen, share])
  return [ref, seen] as const
}

/** Ποιο από τα στοιχεία της λίστας περνά από τη μέση της οθόνης. */
export function useMiddle(count: number) {
  const items = useRef<(HTMLElement | null)[]>([])
  const [current, setCurrent] = useState(0)
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const entered = entries.find(entry => entry.isIntersecting)
      if (entered) setCurrent(items.current.indexOf(entered.target as HTMLElement))
    }, { rootMargin: '-50% 0px -50% 0px' })
    items.current.slice(0, count).forEach(item => item && observer.observe(item))
    return () => observer.disconnect()
  }, [count])
  return [current, (i: number) => (item: HTMLElement | null) => { items.current[i] = item }] as const
}

type WithTransition = Document & { startViewTransition?: (update: () => void) => { ready: Promise<void> } }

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
