import { useEffect, useState } from 'react'
import { DEMO_CODE, DEMO_END, demoAt, TRACE } from '../../demo'
import { Icon } from '../icons'
import { CodeView } from './CodeView'
import { reducedMotion } from './motion'
import { Pig } from './Pig'

const STEP_MS = 850

/** Ένα αληθινό πρόγραμμα που τρέχει μόνο του μία φορά, με τον κουμπαρά να γεμίζει από πάνω. */
export function PiggyRun() {
  const [step, setStep]       = useState(() => (reducedMotion() ? DEMO_END : 0))
  const [playing, setPlaying] = useState(() => !reducedMotion())
  const finished = step >= DEMO_END
  useEffect(() => {
    if (!playing || finished) return
    const timer = setTimeout(() => setStep(step + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [playing, finished, step])

  const run = demoAt(step)
  const [amount, months] = run.variables.map(v => v.value)
  const added = step > 0 && Number(TRACE[step - 1].amount) > 0
  const press = () => {
    if (finished) { setStep(0); setPlaying(true) } else setPlaying(!playing)
  }
  return (
    <section aria-label="Ένα πρόγραμμα που τρέχει" className="relative">
      <div className="relative z-10 -mb-3 flex items-end justify-between pl-2 pr-1 sm:px-8">
        <Pig amount={Number(amount ?? 0)} coin={added ? step : undefined} happy={finished} className="w-[46%] max-w-[270px]" />
        <div className="w-[46%] max-w-[230px] pb-8 sm:pb-10">
          {finished
            ? <p className="speech pop-in display text-[26px] font-bold leading-none sm:text-[34px]">Γέμισε σε {months} μήνες!</p>
            : <dl className="grid grid-cols-2 gap-2 text-center"><Value name="ποσό" value={amount} /><Value name="μήνες" value={months} /></dl>}
        </div>
      </div>
      <div className="overflow-hidden rounded-[20px] border-2 border-rule bg-term">
        <CodeView code={DEMO_CODE} line={finished ? 0 : run.line} className="text-[13px] sm:text-[15px]" />
        <button type="button" onClick={press} className="flex min-h-[48px] w-full items-center justify-center gap-2 border-t-2 border-rule font-bold hover:bg-hover">
          {finished ? Icon.reset : playing ? Icon.pause : Icon.run}{finished ? 'Παίξε το ξανά' : playing ? 'Παύση' : 'Συνέχεια'}
        </button>
      </div>
    </section>
  )
}

const Value = ({ name, value }: { name: string; value?: string | null }) => (
  <div className="rounded-2xl bg-side px-2 py-2.5">
    <dt className="font-mono text-sm text-mute">{name}</dt>
    <dd key={value ?? ''} className="pop-in display text-[32px] font-bold leading-none">{value ?? '–'}</dd>
  </div>
)
