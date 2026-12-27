import type { Moment, Scene } from '../../demo'
import { useMaxWidth } from '../../hooks'
import { GUEST } from '../../profiles'
import { BottomPanel } from '../BottomPanel'
import { RunButtons, StatusBar, TopBar, ViewRail } from '../Chrome'
import { FilePath, FileTabs } from '../FileTabs'
import { FileInfo, NextStep, Variables } from '../SidePanel'
import { CodeView } from './CodeView'

const COMPACT_WIDTH = 1000   // όπως στο Ide
const ignore = () => {}

/** Το ίδιο το περιβάλλον εργασίας, με τα δικά του κομμάτια, σε μια στιγμή της παρουσίασης. Δεν δέχεται πατήματα. */
export function AppWindow({ scene: { file }, moment: { code, run, caret, problem, grading } }: { scene: Scene; moment: Moment }) {
  const compact = useMaxWidth(COMPACT_WIDTH)
  const paused = run.status === 'paused'
  const at = caret ?? { line: run.line || 1, column: 0 }
  const buttons = <RunButtons run={run} onRun={ignore} onStep={ignore} onStop={ignore} compact={compact} />
  const bottom = (
    <BottomPanel tab={grading ? 'tests' : 'terminal'} onTab={ignore} file={file} run={run} isEmpty={false} problem={problem}
      grading={grading && { fileId: file.id, ...grading }} onInput={ignore} onClear={ignore} onGrade={ignore} onGoTo={ignore} />
  )
  return (
    <div className="app-window" aria-hidden="true" {...{ inert: '' }}>
      <TopBar profile={GUEST} onProfile={ignore} onSearch={ignore}>{!compact && buttons}</TopBar>
      <div className="flex min-h-0 flex-1">
        {!compact && <ViewRail view={null} onView={ignore} />}
        <div className="flex min-w-0 flex-1 flex-col">
          <FileTabs files={[file]} active={file.id} onOpen={ignore} onClose={ignore} />
          <FilePath file={file} notice="" saved onIndent={ignore} onUpper={ignore} onCopy={ignore} onReset={ignore} />
          <div className="min-h-0 flex-1 overflow-hidden"><CodeView code={code} line={run.line} wrong={problem?.line} caret={caret} /></div>
          {compact && paused
            ? <div className="h-[290px] shrink-0 space-y-4 overflow-hidden border-t border-rule bg-side px-4 py-3"><NextStep run={run} code={code} /><Variables run={run} /></div>
            : <div className="h-[212px] shrink-0 border-t border-rule">{bottom}</div>}
        </div>
        {!compact && (
          <aside className="w-[300px] shrink-0 space-y-7 overflow-hidden border-l border-rule bg-side p-5">
            <FileInfo file={file} grading={Boolean(grading?.busy)} onGrade={ignore} onKeep={ignore} />
            <NextStep run={run} code={code} />
            {!grading && <Variables run={run} />}
          </aside>
        )}
      </div>
      {!compact && <StatusBar sync={null} run={run} hasProblem={Boolean(problem)} position={`Γραμμή ${at.line}, στήλη ${at.column + 1}`} onProblems={ignore} onInfo={ignore} />}
    </div>
  )
}
