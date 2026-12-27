import { useEffect, useRef, useState } from 'react'
import type { GradeResponse } from '../grade'
import type { GlossaFile } from '../library'
import { isActive, type RunState } from '../runState'
import type { Problem } from './CodeEditor'
import { Icon } from './icons'
import { IconButton, PanelButton } from './ui'
import { ValueTable } from './ValueTable'

export type BottomTab = 'terminal' | 'table' | 'problems' | 'tests'
export interface Grading { fileId: string; busy: boolean; result?: GradeResponse; error?: string }

interface BottomPanelProps {
  tab: BottomTab
  onTab: (tab: BottomTab) => void
  file: GlossaFile
  run: RunState
  isEmpty: boolean              // δεν υπάρχει κώδικας για εκτέλεση
  problem?: Problem
  grading?: Grading
  onInput: (value: string) => void
  onClear: () => void
  onGrade: () => void
  onGoTo: (line: number) => void
}

export function BottomPanel(props: BottomPanelProps) {
  const { tab, onTab, problem, grading, run, onClear } = props
  const result = grading?.result
  const body = useRef<HTMLDivElement>(null)
  // Κυλά μόνο το πλαίσιο: το scrollIntoView θα μετακινούσε και τη σελίδα που το περιέχει
  const followsRun = tab === 'terminal' || (tab === 'table' && isActive(run))
  useEffect(() => { if (followsRun) body.current?.scrollTo({ top: body.current.scrollHeight }) }, [followsRun, run])
  const names: Record<BottomTab, string> = {
    terminal: 'Τερματικό',
    table: 'Πίνακας τιμών',
    problems: problem ? 'Προβλήματα (1)' : 'Προβλήματα',
    tests: result ? `Τεστ ${result.passed}/${result.total}` : 'Τεστ',
  }
  return (
    <section aria-label="Αποτελέσματα" className="flex h-full flex-col bg-term">
      <div className="flex shrink-0 items-center px-3">
        <div role="group" aria-label="Προβολή αποτελεσμάτων" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
          {(Object.keys(names) as BottomTab[]).map(id => (
            <button key={id} type="button" onClick={() => onTab(id)} aria-pressed={tab === id}
              className={`min-h-[40px] shrink-0 border-b-2 px-2 font-semibold sm:px-3 ${tab === id ? 'border-kw' : 'border-transparent text-mute hover:text-ink'}`}>
              {names[id]}
            </button>
          ))}
        </div>
        {tab === 'terminal' && run.lines.length > 0 && !isActive(run) && (
          <IconButton label="Καθαρισμός τερματικού" onClick={onClear}>{Icon.close}</IconButton>
        )}
      </div>
      <div ref={body} className={`min-h-0 flex-1 select-text overflow-auto px-6 ${tab === 'table' ? 'pb-2.5' : 'py-2.5'}`}>
        {tab === 'terminal' && <Terminal {...props} />}
        {tab === 'table' && <ValueTable run={run} onGoTo={props.onGoTo} />}
        {tab === 'problems' && <Problems {...props} />}
        {tab === 'tests' && <Tests {...props} />}
      </div>
    </section>
  )
}

function Terminal({ run, isEmpty, onInput, onGoTo }: BottomPanelProps) {
  const { status, lines, line, error } = run
  return (
    <div className="font-mono leading-relaxed">
      <div role="log" aria-label="Έξοδος προγράμματος">
        {lines.map(({ kind, text }, i) => kind === 'echo'
          ? <div key={i} className="whitespace-pre-wrap break-words text-kw">&gt; {text}</div>
          : <div key={i} className={`whitespace-pre-wrap break-words ${kind === 'info' ? 'text-mute' : ''}`}>{text}</div>)}
      </div>
      <div role="status">
        {status === 'idle' && !lines.length && (
          <p className="text-mute">
            {isEmpty ? 'Γράψε ένα πρόγραμμα ή άνοιξε μια άσκηση από τα «Αρχεία».' : 'Πάτησε «Εκτέλεση» για να ξεκινήσει το πρόγραμμα.'}
          </p>
        )}
        {status === 'running' && !lines.length && !line && <p className="text-mute">Εκτελείται…</p>}
        {status === 'paused' && <p className="text-mute">Σε παύση, πριν από τη γραμμή {line}.</p>}
        {status === 'done' && <p className="text-ok">Το πρόγραμμα τελείωσε.</p>}
      </div>
      {status === 'input' && <InputLine onSubmit={onInput} />}
      {status === 'failed' && error && (
        <div role="alert" className="text-bad">
          {error.line > 0 && (
            <button type="button" onClick={() => onGoTo(error.line)} className="mr-2 min-h-[28px] font-semibold underline underline-offset-4">
              Γραμμή {error.line}
            </button>
          )}
          {error.message}
        </div>
      )}
    </div>
  )
}

function InputLine({ onSubmit }: { onSubmit: (value: string) => void }) {
  const [value, setValue] = useState('')
  return (
    <form className="flex items-center gap-2 pt-1" onSubmit={e => { e.preventDefault(); onSubmit(value) }}>
      <span aria-hidden="true" className="text-kw">&gt;</span>
      <input autoFocus value={value} onChange={e => setValue(e.target.value)} autoComplete="off" spellCheck={false}
        aria-label="Τιμή για το ΔΙΑΒΑΣΕ" placeholder="Γράψε την τιμή"
        className="h-10 min-w-0 max-w-sm flex-1 rounded border border-mute bg-edit px-2.5 text-base placeholder:text-mute" />
      <PanelButton type="submit" className="font-sans">Δώσε</PanelButton>
    </form>
  )
}

const Problems = ({ problem, onGoTo }: BottomPanelProps) => problem ? (
  <button type="button" onClick={() => onGoTo(problem.line)} className="min-h-[40px] w-full rounded text-left hover:bg-hover">
    <strong className="text-bad">Γραμμή {problem.line}.</strong> {problem.message}
  </button>
) : <p className="text-mute">Κανένα πρόβλημα από την τελευταία εκτέλεση.</p>

const COLUMNS = 'grid min-h-[38px] grid-cols-[56px_1fr_1fr_84px] items-center gap-2.5 border-b border-rule py-1.5'

function Tests({ file, grading, onGrade }: BottomPanelProps) {
  if (file.kind !== 'exercise') return <p className="text-mute">Τεστ υπάρχουν μόνο στις ασκήσεις.</p>
  const { busy = false, result, error } = grading ?? {}
  return (
    <div className="max-w-2xl space-y-3" aria-live="polite">
      {error && <p role="alert" className="text-bad">{error}</p>}
      {result && (
        <div role="table" aria-label="Αποτελέσματα τεστ">
          <div role="row" className={`${COLUMNS} font-semibold`}>
            {['Τεστ', 'Πρέπει να βγει', 'Βγήκε', 'Αποτέλεσμα'].map(name => <span key={name} role="columnheader">{name}</span>)}
          </div>
          {result.results.map(test => (
            <div key={test.index} role="row" className={COLUMNS}>
              <span role="cell">{test.index + 1}</span>
              <span role="cell" className="whitespace-pre-wrap break-words font-mono text-[14px]">{test.expected}</span>
              <span role="cell" className="whitespace-pre-wrap break-words font-mono text-[14px]">{test.output || 'τίποτα'}</span>
              <strong role="cell" className={test.passed ? 'text-ok' : 'text-bad'}>{test.passed ? 'Σωστό' : 'Λάθος'}</strong>
            </div>
          ))}
        </div>
      )}
      <PanelButton onClick={onGrade} disabled={busy}>{busy ? 'Έλεγχος…' : result ? 'Έλεγχος ξανά' : 'Έλεγχος λύσης'}</PanelButton>
    </div>
  )
}
