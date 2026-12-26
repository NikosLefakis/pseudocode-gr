import { useEffect, useRef, useState } from 'react'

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
