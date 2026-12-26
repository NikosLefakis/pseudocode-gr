import { useEffect, useState } from 'react'
import { DEMO_CODE, DEMO_END, demoAt, TRACE } from '../../demo'
import { Icon } from '../icons'
import { CodeView } from './CodeView'
import { Frame } from './Frame'
import { reducedMotion } from './motion'
import { Pig } from './Pig'

const STEP_MS = 850

/** Ένα αληθινό πρόγραμμα που τρέχει μόνο του μία φορά. Ο επισκέπτης το σταματά ή το πάει βήμα βήμα. */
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
  const next = () => { setPlaying(false); setStep(step + 1) }
  const actions = (
    <div className="flex font-semibold">
      <button type="button" onClick={press} className="flex min-w-[44px] items-center justify-center gap-2 px-2 hover:bg-hover sm:px-5">
        {finished ? Icon.reset : playing ? Icon.pause : Icon.run}
        <span className="max-sm:sr-only">{finished ? 'Από την αρχή' : playing ? 'Παύση' : 'Συνέχεια'}</span>
      </button>
      <button type="button" onClick={next} disabled={finished} className="flex items-center gap-2 bg-go px-3 text-on-go transition-opacity disabled:opacity-40 sm:px-6">
        {Icon.step}<span>Επόμενη<span className="max-sm:hidden"> εντολή</span></span>
      </button>
    </div>
  )
  return (
    <section aria-label="Ένα πρόγραμμα που τρέχει">
      <Frame file="Κουμπαράς.gls" action={actions}>
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <CodeView code={DEMO_CODE} line={finished ? 0 : run.line} className="text-[14px] sm:text-[17px] lg:py-7 lg:text-[19px]" />
          <div className="grid grid-cols-2 items-center gap-x-4 border-t border-rule bg-side p-5 sm:p-8 lg:border-l lg:border-t-0">
            <Pig amount={Number(amount ?? 0)} coin={added ? step : undefined} happy={finished} className="w-full max-w-[300px]" />
            <dl className="space-y-4 sm:space-y-6">
              <Value name="ποσό" value={amount} /><Value name="μήνες" value={months} />
            </dl>
            <p className="col-span-2 mt-5 flex min-h-[44px] items-center gap-3 border-t border-rule pt-4 font-mono text-[15px] sm:text-[17px]">
              <span className="text-mute">Οθόνη</span>
              {finished && <strong className="wipe">{run.lines.map(l => l.text).join('').trim()}</strong>}
            </p>
          </div>
        </div>
      </Frame>
    </section>
  )
}

const Value = ({ name, value }: { name: string; value?: string | null }) => (
  <div>
    <dt className="font-mono text-[15px] text-mute sm:text-[17px]">{name}</dt>
    <dd className="roll display text-[44px] leading-none sm:text-[72px]"><span key={value ?? ''} className="block">{value ?? '–'}</span></dd>
  </div>
)
