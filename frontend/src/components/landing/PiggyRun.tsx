import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { DEMO_CODE, DEMO_END, DEMO_GOAL, DEMO_OUTPUT, demoAt } from '../../demo'
import { CodeView } from './CodeView'
import { reducedMotion, useOnScreen } from './motion'
import { Pig3D } from './Pig3D'
import { RollingNumber } from './RollingNumber'

const STEP_MS = 950, FIRST_STEP_MS = 1700, AGAIN_MS = 5000          // στην αρχή περιμένει να μπει η σελίδα
const CONTROLS = 'button, a, input, textarea, select, dialog'

/** Ένα αληθινό πρόγραμμα. Τρέχει μόνο του μέχρι να το πάρει ο επισκέπτης· μετά κάθε πάτημα τρέχει μία εντολή. */
export function PiggyRun({ light }: { light: boolean }) {
  const [step, setStep] = useState(0)
  const [alone, setAlone] = useState(() => !reducedMotion())
  const [ref, visible] = useOnScreen<HTMLElement>(0.3)
  const finished = step >= DEMO_END
  useEffect(() => {
    if (!alone || !visible) return
    const timer = setTimeout(() => setStep(finished ? 0 : step + 1), finished ? AGAIN_MS : step ? STEP_MS : FIRST_STEP_MS)
    return () => clearTimeout(timer)
  }, [alone, visible, finished, step])

  const next = useCallback(() => {
    setAlone(false)
    setStep(now => (now >= DEMO_END ? 0 : now + 1))
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const busy = e.target instanceof Element && e.target.closest(CONTROLS)
      if (e.code !== 'Space' || e.repeat || busy || !visible || document.querySelector('dialog[open]')) return
      e.preventDefault()
      next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, visible])

  const run = demoAt(step)
  const [amount, months] = run.variables.map(v => v.value)
  const [saved, setSaved] = useState(0)        // όσα έχουν ήδη πέσει μέσα· το κέρμα θέλει χρόνο ως εκεί
  const paidLine = step ? demoAt(step - 1).line : 0
  const coinFrom = () => ref.current?.querySelector(`[data-line="${paidLine}"] .text-num`) ?? null
  const action = finished ? 'Από την αρχή' : 'Επόμενη εντολή'
  return (
    <section ref={ref} aria-label="Δοκιμή" className="tool">
      <CodeView code={DEMO_CODE} line={finished ? 0 : run.line} />
      <Pig3D amount={Number(amount ?? 0)} goal={DEMO_GOAL} happy={finished} light={light} moving={visible} label={action} coinFrom={coinFrom} onLand={setSaved} onPress={next} />
      <div className="tool-bar">
        <Value name="ποσό">{amount == null ? '–' : <RollingNumber value={saved} />}</Value>
        <Value name="μήνες" key={months}>{months ?? '–'}</Value>
        <span className={`tool-output ${finished ? 'is-on' : ''}`}>Έγραψε <b>{finished ? DEMO_OUTPUT : ''}</b></span>
        <button type="button" data-dense onClick={next} className="tool-next">{action}<kbd>Space</kbd></button>
      </div>
    </section>
  )
}

const Value = ({ name, children }: { name: string; children: ReactNode }) => <span className="tool-value">{name} <b>{children}</b></span>
