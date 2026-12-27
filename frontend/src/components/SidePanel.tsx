import type { GlossaFile } from '../library'
import { hasChanged, type RunState, type Variable } from '../runState'
import { explainLine } from '../explain'
import { PanelButton } from './ui'

const TYPES: Record<string, string> = { INT: 'ΑΚΕΡΑΙΑ', REAL: 'ΠΡΑΓΜΑΤΙΚΗ', CHAR: 'ΧΑΡΑΚΤΗΡΑΣ', BOOL: 'ΛΟΓΙΚΗ' }

export function FileInfo({ file, grading, onGrade, onKeep }: {
  file: GlossaFile; grading: boolean; onGrade: () => void; onKeep: () => void
}) {
  return (
    <section className="space-y-2">
      <h1 className="break-words text-xl font-bold leading-tight tracking-tight">{file.title}</h1>
      {file.difficulty && <p className="text-mute">{file.difficulty}</p>}
      <p className="select-text whitespace-pre-line">{file.text}</p>
      {file.inputs && file.inputs.length > 0 && (
        <p className="text-mute">Δοκίμασε με: <span className="font-mono">{file.inputs.join(', ')}</span></p>
      )}
      {file.kind === 'exercise' && (
        <PanelButton onClick={onGrade} disabled={grading} className="!mt-4 w-full">
          {grading ? 'Έλεγχος…' : `Έλεγχος λύσης σε ${file.testCount} τεστ`}
        </PanelButton>
      )}
      {file.kind !== 'own' && <PanelButton onClick={onKeep} className={`w-full ${file.kind === 'example' ? '!mt-4' : ''}`}>Κράτα το στα δικά μου</PanelButton>}
    </section>
  )
}

export function NextStep({ run, code }: { run: RunState; code: string }) {
  if (run.status !== 'paused') return null
  return (
    <section className="space-y-1.5" aria-live="polite">
      <h2 className="text-base font-semibold">Τώρα θα εκτελεστεί</h2>
      <p className="break-words font-mono text-[17px]">
        {explainLine(code.split('\n')[run.line - 1] ?? '', run.check, run.variables)}
      </p>
      <p className="text-mute">Σκέψου το αποτέλεσμα και πάτησε «Επόμενη εντολή» για να το δεις.</p>
    </section>
  )
}

export function Variables({ run }: { run: RunState }) {
  return (
    <section className="space-y-1.5">
      <h2 className="text-base font-semibold">Μεταβλητές{run.scope && ` στο ${run.scope}`}</h2>
      {run.variables.length ? (
        <dl>{run.variables.map(v => <VariableRow key={v.name} variable={v} previous={run.previous} />)}</dl>
      ) : <p className="text-mute">Οι τιμές τους εμφανίζονται όταν τρέξει το πρόγραμμα.</p>}
    </section>
  )
}

const changedClass = (changed: boolean) => (changed ? 'bg-go text-on-go' : '')

function VariableRow({ variable, previous }: { variable: Variable; previous: Variable[] }) {
  const { name, type, dims } = variable
  const label = `${type ? TYPES[type] : 'ΣΤΑΘΕΡΑ'}${dims ? ` [${dims.join(', ')}]` : ''}`
  return (
    <div className={`gap-x-2.5 border-b border-rule py-2 ${dims ? '' : 'grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] items-center'}`}>
      <dt className="min-w-0">
        <span className="block truncate font-mono font-semibold">{name}</span>
        <span className="block text-[13px] text-mute">{label}</span>
      </dt>
      <dd className="min-w-0 select-text">
        {dims ? <ArrayCells variable={variable} before={previous.find(p => p.name === name)} />
          : variable.value == null ? <span className="text-mute">χωρίς τιμή</span>
          : <span className={`-ml-2 inline-block max-w-full break-words rounded-[3px] px-2 font-mono text-lg font-semibold ${changedClass(hasChanged(variable, previous))}`}>{variable.value}</span>}
      </dd>
    </div>
  )
}

type Row = (string | null)[]

function ArrayCells({ variable: { cells, dims = [] }, before }: { variable: Variable; before?: Variable }) {
  if (!cells) return <p className="pt-1 text-mute">Οι τιμές φαίνονται για πίνακες έως 2 διαστάσεων.</p>
  const twoD = dims.length === 2
  const rows = (twoD ? cells : [cells]) as Row[]
  const oldRows = (twoD ? before?.cells : before && [before.cells]) as Row[] | undefined
  const hidden = dims[0] > cells.length || (twoD && dims[1] > rows[0].length)
  return (
    <div className="overflow-x-auto pt-1.5">
      {rows.map((row, r) => (
        <div key={r} className={twoD ? 'flex gap-1 pb-1' : 'flex flex-wrap gap-1'}>
          {row.map((value, c) => (
            <span key={c} className="min-w-[38px] text-center font-mono">
              <span className="block text-[11px] text-mute">{twoD ? `${r + 1},${c + 1}` : c + 1}</span>
              <span className={`block rounded-[3px] border border-rule px-1.5 font-semibold ${changedClass(Boolean(oldRows) && oldRows![r]?.[c] !== value)}`}
                aria-label={value ?? 'χωρίς τιμή'}>{value ?? '·'}</span>
            </span>
          ))}
        </div>
      ))}
      {hidden && <p className="pt-1 text-[13px] text-mute">Φαίνονται μόνο τα πρώτα στοιχεία.</p>}
    </div>
  )
}
