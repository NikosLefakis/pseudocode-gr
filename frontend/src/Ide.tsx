import { useEffect, useMemo, useRef, useState } from 'react'
import { API } from './config'
import { gradeSolution } from './grade'
import { useAppearance, useMaxWidth, useRun, useShortcuts, type Library } from './hooks'
import { OWN_FILE, type GlossaFile } from './library'
import type { Profile } from './profiles'
import { IDLE, isActive } from './runState'
import { closeFile, editFile, loadWorkspace, markSolved, openFile, resetFile, saveWorkspace } from './workspace'
import { BottomPanel, type BottomTab, type Grading } from './components/BottomPanel'
import { PhoneNav, RunButtons, StatusBar, InfoLinks, TopBar, ViewRail, type PhoneTab, type View } from './components/Chrome'
import { CodeEditor, toggleLine, type Cursor, type Problem } from './components/CodeEditor'
import { FilePath, FileTabs } from './components/FileTabs'
import { FooterModal, type InfoPage } from './components/FooterModal'
import { Palette, type PaletteItem } from './components/Palette'
import { ColorsPane, Explorer, HelpPane, SearchPane, StepsPane } from './components/Panes'
import { PhoneEditor } from './components/PhoneEditor'
import { ProfileDialog } from './components/ProfileDialog'
import { ResizeHandle } from './components/ResizeHandle'
import { FileInfo, NextStep, Variables } from './components/SidePanel'

const COMPACT_WIDTH = 1000   // κάτω από εδώ δεν χωρούν όλα τα πάνελ μαζί
const PHONE_WIDTH   = 768
const COPIED_MS     = 1800
const NO_LINES: number[] = []

const omit = <T,>(record: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([other]) => other !== key))

interface IdeProps {
  profile: Profile
  library: Library
  onLeave: () => void        // πίσω στην αρχική σελίδα
  onDelete: () => void
}

export function Ide({ profile, library, onLeave, onDelete }: IdeProps) {
  const { appearance, setAppearance, colors, scheme } = useAppearance(profile.id)
  const compact = useMaxWidth(COMPACT_WIDTH)
  const phone   = useMaxWidth(PHONE_WIDTH)

  /* ── αρχεία ─────────────────────────────────────────────────────────── */
  const [workspace, setWorkspace] = useState(() => loadWorkspace(profile.id))
  const files  = useMemo(() => [OWN_FILE, ...library.files], [library.files])
  const file   = files.find(f => f.id === workspace.active) ?? OWN_FILE
  const codeOf = (f: GlossaFile) => workspace.codes[f.id] ?? f.starter
  const code   = codeOf(file)

  useEffect(() => { saveWorkspace(workspace, profile.id) }, [workspace, profile.id])

  /* ── προβολή ────────────────────────────────────────────────────────── */
  const [view, setView]             = useState<View | null>('files')
  const [phoneTab, setPhoneTab]     = useState<PhoneTab>('code')
  const [bottomTab, setBottomTab]   = useState<BottomTab>('terminal')
  const [bottomHeight, setBottomHeight] = useState(232)
  const [paletteOpen, setPaletteOpen]   = useState(false)
  const [profileOpen, setProfileOpen]   = useState(false)
  const [infoPage, setInfoPage]     = useState<InfoPage | null>(null)
  const [cursor, setCursor]         = useState<Cursor>({ line: 1, column: 1 })
  const [reveal, setReveal]         = useState<{ line: number } | null>(null)
  const [copied, setCopied]         = useState(false)
  const lastView = useRef<View>('files')

  const showView   = (next: View) => { lastView.current = next; setView(next); setPhoneTab('menu') }
  const toggleView = (next: View) => (view === next && !compact ? setView(null) : showView(next))
  const showBottom = (tab: BottomTab) => { setBottomTab(tab); setPhoneTab('output') }
  const goTo = (line: number) => { setPhoneTab('code'); setReveal({ line }) }
  const open = (id: string, line?: number) => {
    setWorkspace(w => openFile(w, id))
    setPhoneTab('code')
    setReveal(line ? { line } : null)
  }

  /* ── εκτέλεση ───────────────────────────────────────────────────────── */
  const { run, start, resume, sendInput, stop, clear } = useRun()
  const [breakpointsOf, setBreakpointsOf] = useState<Record<string, number[]>>({})
  const [problems, setProblems]           = useState<Record<string, Problem>>({})
  const breakpoints = breakpointsOf[file.id] ?? NO_LINES
  const runsHere    = run.fileId === file.id
  // Μια τελειωμένη εκτέλεση φαίνεται μόνο στο αρχείο της· όσο τρέχει, φαίνεται παντού για να μπορεί να σταματήσει
  const shownRun    = runsHere || isActive(run) ? run : IDLE
  const pausedLine  = runsHere ? run.line : 0

  const setBreakpoints = (lines: number[]) => setBreakpointsOf(all => ({ ...all, [file.id]: lines }))

  const launch = (stepping: boolean) => {
    if (run.status === 'paused') {
      resume({ stepping, breakpoints: breakpointsOf[run.fileId] ?? NO_LINES })
    } else if (!isActive(run)) {
      showBottom('terminal')
      if (!code.trim()) return
      setProblems(all => omit(all, file.id))
      setReveal(null)
      start(file.id, code, { stepping, breakpoints })
    }
  }
  const stopRun = () => { if (isActive(run)) stop() }

  // Η παύση και το λάθος ανήκουν στο αρχείο που τρέχει, ακόμα κι αν άνοιξε άλλο στο μεταξύ
  useEffect(() => {
    if (run.status === 'paused') { setWorkspace(w => openFile(w, run.fileId)); setPhoneTab('code') }
    if (run.status === 'input') { setBottomTab('terminal'); setPhoneTab('output') }
  }, [run.status, run.line, run.fileId])
  useEffect(() => {
    if (run.error && run.error.line > 0) setProblems(all => ({ ...all, [run.fileId]: run.error! }))
  }, [run.error, run.fileId])

  /* ── βαθμολόγηση ────────────────────────────────────────────────────── */
  const [grading, setGrading] = useState<Grading>()
  const gradingHere = grading?.fileId === file.id ? grading : undefined

  const grade = async () => {
    if (!file.exerciseId || grading?.busy) return
    const fileId = file.id
    showBottom('tests')
    setGrading({ fileId, busy: true })
    try {
      const result = await gradeSolution(API, file.exerciseId, code)
      setGrading({ fileId, busy: false, result })
      if (result.passed === result.total) setWorkspace(w => markSolved(w, fileId))
    } catch (e) {
      setGrading({ fileId, busy: false, error: e instanceof Error ? e.message : 'Ο έλεγχος απέτυχε.' })
    }
  }

  /* ── αλλαγές στον κώδικα ────────────────────────────────────────────── */
  const forgetResults = () => {
    if (problems[file.id]) setProblems(all => omit(all, file.id))
    if (gradingHere?.result || gradingHere?.error) setGrading(undefined)
  }
  const edit = (next: string) => { setWorkspace(w => editFile(w, file.id, next)); forgetResults() }
  const reset = () => {
    if (code === file.starter || (runsHere && isActive(run))) return
    if (!window.confirm(file.kind === 'own' ? 'Να σβηστεί ο κώδικάς σου;' : 'Να σβηστούν οι αλλαγές σου σε αυτό το αρχείο;')) return
    setWorkspace(w => resetFile(w, file.id))
    setBreakpoints([])
    forgetResults()
  }
  const copy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), COPIED_MS)
  }

  /* ── εντολές ────────────────────────────────────────────────────────── */
  useShortcuts({
    run: () => launch(false),
    step: () => launch(true),
    stop: stopRun,
    breakpoint: () => setBreakpoints(toggleLine(breakpoints, cursor.line)),
    palette: () => setPaletteOpen(isOpen => !isOpen),
    sidebar: () => setView(current => (current ? null : lastView.current)),
  })
  const paletteItems: PaletteItem[] = [
    { name: 'Εκτέλεση ή συνέχεια', hint: 'F5', go: () => launch(false) },
    { name: 'Επόμενη εντολή', hint: 'F10', go: () => launch(true) },
    { name: 'Διακοπή', hint: 'Shift F5', go: stopRun },
    ...(file.exerciseId ? [{ name: 'Έλεγχος λύσης', hint: 'Εντολή', go: grade }] : []),
    { name: 'Αναζήτηση στον κώδικα', hint: 'Εντολή', go: () => showView('search') },
    { name: 'Διάλεξε χρώματα', hint: 'Εντολή', go: () => showView('colors') },
    { name: 'Προφίλ και πρόοδος', hint: 'Εντολή', go: () => setProfileOpen(true) },
    { name: 'Βοήθεια και πλήκτρα', hint: 'Εντολή', go: () => showView('help') },
    ...files.map(f => ({ name: f.title, hint: f.kind === 'example' ? 'Παράδειγμα' : f.category, go: () => open(f.id) })),
  ]

  /* ── κομμάτια της οθόνης ────────────────────────────────────────────── */
  const editorProps = {
    profileId: profile.id, file, code, breakpoints, pausedLine, reveal, colors, scheme, fontSize: appearance.fontSize,
    readOnly: runsHere && isActive(run), problem: problems[file.id],
    onChange: edit, onBreakpoints: setBreakpoints, onCursor: setCursor,
  }
  const panes: Record<View, JSX.Element> = {
    files: <Explorer files={files} status={library.status} active={file.id} solved={workspace.solved}
      withProblem={Object.keys(problems)} onOpen={open} onRetry={library.load} />,
    search: <SearchPane files={files} codeOf={codeOf} onOpen={open} />,
    steps: <StepsPane code={code} breakpoints={breakpoints} onGoTo={goTo} onRemove={line => setBreakpoints(toggleLine(breakpoints, line))} />,
    help: <HelpPane />,
    colors: <ColorsPane appearance={appearance} colors={colors} onChange={setAppearance} />,
  }
  const tabs = <FileTabs files={workspace.open.flatMap(id => files.find(f => f.id === id) ?? [])} active={file.id}
    onOpen={open} onClose={id => setWorkspace(w => closeFile(w, id))} />
  const path = <FilePath file={file} copied={copied} onCopy={copy} onReset={reset} />
  const bottom = <BottomPanel tab={bottomTab} onTab={setBottomTab} file={file} run={shownRun} isEmpty={!code.trim()} problem={problems[file.id]}
    grading={gradingHere} onInput={sendInput} onClear={clear} onGrade={grade} onGoTo={line => { open(run.fileId || file.id, line) }} />
  const info = <FileInfo file={file} grading={Boolean(gradingHere?.busy)} onGrade={grade} />
  const runButtons = <RunButtons run={run} onRun={() => launch(false)} onStep={() => launch(true)} onStop={stopRun} compact={compact} />
  const runCode = codeOf(files.find(f => f.id === run.fileId) ?? file)

  const topBar = (
    <TopBar profile={profile} onProfile={() => setProfileOpen(true)} onSearch={() => setPaletteOpen(true)}>
      {!compact && runButtons}
    </TopBar>
  )
  const dialogs = (
    <>
      {profileOpen && <ProfileDialog profile={profile} files={files} solved={workspace.solved}
        onClose={() => setProfileOpen(false)} onLeave={onLeave} onDelete={onDelete} />}
      {paletteOpen && <Palette items={paletteItems} onClose={() => setPaletteOpen(false)} />}
      {infoPage && <FooterModal which={infoPage} onClose={() => setInfoPage(null)} onSwitchTo={setInfoPage} />}
    </>
  )

  if (compact) return (
    <div lang="el" className="flex h-dvh select-none flex-col text-[15px] leading-snug">
      {topBar}
      <main className="min-h-0 flex-1">
        <div className={phoneTab === 'code' ? 'flex h-full flex-col' : 'hidden'}>
          {tabs}{path}
          <div className="min-h-0 flex-1">{phone ? <PhoneEditor {...editorProps} /> : <CodeEditor {...editorProps} />}</div>
          <div className="shrink-0 overflow-x-auto border-t border-rule bg-bar p-1.5">{runButtons}</div>
          {run.status === 'paused' && (
            <div className="max-h-[42%] shrink-0 space-y-4 overflow-y-auto border-t border-rule bg-side px-4 py-3">
              <NextStep run={run} code={runCode} /><Variables run={run} />
            </div>
          )}
        </div>
        {phoneTab === 'menu' && (
          <div className="flex h-full flex-col bg-side">
            <ViewRail horizontal view={view} onView={showView} />
            <div className="min-h-0 flex-1 overflow-y-auto py-3.5">{panes[view ?? 'files']}</div>
            <InfoLinks onOpen={setInfoPage} className="shrink-0 flex-wrap justify-center border-t border-rule py-1.5" />
          </div>
        )}
        {phoneTab === 'output' && bottom}
        {phoneTab === 'task' && <div className="h-full space-y-7 overflow-y-auto bg-side p-5">{info}<Variables run={shownRun} /></div>}
      </main>
      <PhoneNav tab={phoneTab} onTab={tab => { if (tab === 'menu' && !view) setView('files'); setPhoneTab(tab) }}
        run={run} onRun={() => launch(false)} onStop={stopRun} />
      {dialogs}
    </div>
  )

  return (
    <div lang="el" className="flex h-dvh min-h-[480px] select-none flex-col text-[15px] leading-snug">
      {topBar}
      <div className="flex min-h-0 flex-1">
        <ViewRail view={view} onView={toggleView} />
        {view && <div className="w-[248px] shrink-0 overflow-y-auto border-r border-rule bg-side py-3.5">{panes[view]}</div>}
        <main className="flex min-w-0 flex-1 flex-col">
          {tabs}{path}
          <div className="min-h-0 flex-1"><CodeEditor {...editorProps} /></div>
          <ResizeHandle height={bottomHeight} onHeight={setBottomHeight} />
          <div className="shrink-0" style={{ height: bottomHeight }}>{bottom}</div>
        </main>
        <aside aria-label="Άσκηση και μεταβλητές" className="w-[300px] shrink-0 space-y-7 overflow-y-auto border-l border-rule bg-side p-5">
          {info}<NextStep run={run} code={runCode} /><Variables run={shownRun} />
        </aside>
      </div>
      <StatusBar run={shownRun} hasProblem={Boolean(problems[file.id])} position={`Γραμμή ${cursor.line}, στήλη ${cursor.column}`}
        onProblems={() => showBottom('problems')} onInfo={setInfoPage} />
      {dialogs}
    </div>
  )
}
