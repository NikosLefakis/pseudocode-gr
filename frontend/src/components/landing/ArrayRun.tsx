import { useEffect, useState } from 'react'
import { GRADES, rowSums, SUMS_CODE, SUMS_LINE, SUMS_STEPS } from '../../landingContent'
import { Icon } from '../icons'
import { CodeView } from './CodeView'
import { reducedMotion, useSeen } from './motion'

const STEP_MS = 380

/** Άθροισμα κατά γραμμές: το κελί που διαβάζεται φωτίζεται και το Σ της γραμμής μεγαλώνει. */
export function ArrayRun() {
  const [ref, seen] = useSeen<HTMLDivElement>(0.5)
  const [added, setAdded] = useState(0)
  const running = seen && added < SUMS_STEPS
  useEffect(() => {
    if (!running) return
    if (reducedMotion()) { setAdded(SUMS_STEPS); return }
    const timer = setTimeout(() => setAdded(n => n + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [running, added])

  const columns = GRADES[0].length
  const sums = rowSums(added)
  const [row, column] = [Math.floor((added - 1) / columns), (added - 1) % columns]
  const cell = 'flex aspect-[5/4] items-center justify-center rounded-md font-mono text-[clamp(18px,3.2vw,40px)] font-semibold transition-colors duration-200'
  return (
    <div ref={ref} className="grid grid-cols-[minmax(0,1fr)] items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <div className="space-y-5">
        <div className="overflow-hidden rounded-lg bg-edit text-ink">
          <CodeView code={SUMS_CODE} line={SUMS_LINE} className="text-[14px] sm:text-[16px]" />
        </div>
        <button type="button" onClick={() => setAdded(0)} disabled={running}
          className="flex min-h-[48px] items-center gap-2 rounded-[5px] border border-on-go px-5 font-bold transition-transform enabled:hover:-translate-y-px enabled:active:translate-y-px disabled:opacity-60">
          {Icon.reset}Τρέξε το ξανά
        </button>
      </div>
      <div role="img" aria-label="Πίνακας Β με 3 γραμμές και 4 στήλες, και δίπλα το άθροισμα κάθε γραμμής: 62, 50 και 74."
        className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)] gap-1.5 sm:gap-2.5">
        {GRADES.flatMap((grades, i) => [
          ...grades.map((grade, j) => {
            const now = i === row && j === column
            const done = i * columns + j < added
            return <span key={`${i},${j}`} className={`${cell} ${now ? 'bg-on-go text-go' : done ? 'cell-read' : 'cell-waiting'}`}>{grade}</span>
          }),
          <span key={`sum${i}`} className={`${cell} !aspect-auto ml-1.5 flex-col gap-0.5 bg-edit text-ink sm:ml-3`}>
            <span className="text-xs font-normal text-mute sm:text-sm">Σ[{i + 1}]</span>
            <span key={sums[i]} className={i === row ? 'pop' : ''}>{sums[i] ?? '·'}</span>
          </span>,
        ])}
      </div>
    </div>
  )
}
