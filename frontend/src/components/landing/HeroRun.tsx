import { useEffect, useState } from 'react'
import { DEMO_CODE, DEMO_END, DEMO_START, demoAt } from '../../demo'
import { Icon } from '../icons'
import { NextStep, Variables } from '../SidePanel'
import { CodeView } from './CodeView'
import { reducedMotion } from './motion'

const OPENING_STEP_MS = 1100

/** Το πρόγραμμα της πρώτης οθόνης: κάνει μόνο του τα πρώτα βήματα και μετά περιμένει τον επισκέπτη. */
export function HeroRun() {
  const [step, setStep]       = useState(() => (reducedMotion() ? DEMO_START : 0))
  const [opening, setOpening] = useState(() => !reducedMotion())
  useEffect(() => {
    if (!opening) return
    if (step >= DEMO_START) { setOpening(false); return }
    const timer = setTimeout(() => setStep(step + 1), OPENING_STEP_MS)
    return () => clearTimeout(timer)
  }, [opening, step])

  const run = demoAt(step), finished = step >= DEMO_END
  const advance = () => { setOpening(false); setStep(finished ? 0 : step + 1) }
  return (
    <section aria-label="Δοκίμασε την εκτέλεση βήμα βήμα"
      className="overflow-hidden rounded-lg border border-rule bg-edit shadow-[0_24px_60px_-30px_rgb(0_0_0/.55)]">
      <div className="flex items-stretch justify-between gap-3 border-b border-rule bg-bar">
        <span className="flex min-w-0 items-center border-b-2 border-kw bg-edit px-3 font-semibold sm:px-5"><span className="truncate">Κουμπαράς.gls</span></span>
        <button type="button" onClick={advance} className="cta m-1.5 min-h-[44px] shrink-0 px-3 sm:px-6">
          {finished ? Icon.reset : Icon.step}{finished ? 'Από την αρχή' : 'Επόμενη εντολή'}
        </button>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <CodeView code={DEMO_CODE} line={run.line} className="text-[14px] sm:text-[15px] md:row-span-2 lg:row-span-1" />
        <div className="min-h-[164px] border-t border-rule bg-side p-5 md:border-l md:border-t-0">
          {finished ? (
            <section className="space-y-1.5" aria-live="polite">
              <h2 className="text-[17px] font-bold">Το πρόγραμμα έγραψε</h2>
              <p className="font-mono text-4xl font-semibold">{run.lines[0].text}</p>
              <p className="text-mute">Σε 3 μήνες ο κουμπαράς πέρασε τα 100.</p>
            </section>
          ) : <NextStep run={run} code={DEMO_CODE} />}
        </div>
        <div className="border-t border-rule bg-side p-5 md:border-l lg:border-t-0"><Variables run={run} /></div>
      </div>
    </section>
  )
}
