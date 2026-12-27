import { useEffect, useMemo, useRef, useState } from 'react'
import { API } from './config'
import { useSync } from './accountHooks'
import { gradeSolution } from './grade'
import { indentCode, upperCommands } from './format'
import { download, readProgram, titleFromFile } from './files'
import { useAppearance, useMaxWidth, useRun, useShortcuts, useWorkspace, type Library } from './hooks'
import type { GlossaFile } from './library'
import { addProgram, deleteProgram, MAX_TITLE, programFile, renameProgram, skeleton, suggestTitle, titlesOf } from './programs'
import type { Profile } from './profiles'
import { IDLE, isActive } from './runState'
import { closeFile, editFile, markSolved, openFile, resetFile } from './workspace'
import { BottomPanel, type BottomTab, type Grading } from './components/BottomPanel'
import { PhoneNav, RunButtons, StatusBar, InfoLinks, TopBar, ViewRail, type PhoneTab, type View } from './components/Chrome'
import { CodeEditor, toggleLine, type Cursor, type Problem } from './components/CodeEditor'
import { CodeTools } from './components/CodeTools'
import { Dialog } from './components/Dialog'
import { FilePath, FileTabs } from './components/FileTabs'
import { FlowchartDialog } from './components/FlowchartDialog'
import { InfoScreen } from './components/info/InfoScreen'
import type { InfoPage } from './pages'
import { NameForm } from './components/NameForm'
import { Palette, type PaletteItem } from './components/Palette'
import { ColorsPane, Explorer, HelpPane, SearchPane, StepsPane } from './components/Panes'
import { PhoneEditor } from './components/PhoneEditor'
import { ProfileDialog, type AccountActions } from './components/ProfileDialog'
import { ProgramActions } from './components/ProgramActions'
import { ResizeHandle } from './components/ResizeHandle'
import { ShareDialog } from './components/ShareDialog'
import { FileInfo, NextStep, Variables } from './components/SidePanel'

const COMPACT_WIDTH = 1000   // κάτω από εδώ δεν χωρούν όλα τα πάνελ μαζί
const PHONE_WIDTH   = 768
const NOTICE_MS     = 1800
const NO_LINES: number[] = []

const omit = <T,>(record: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([other]) => other !== key))

interface IdeProps {
  profile: Profile
  library: Library
  account: AccountActions
  onProfile: (profile: Profile) => void
  onLeave: () => void        // πίσω στην αρχική σελίδα
  onDelete: () => void
}

export function Ide({ profile, library, account, onProfile, onLeave, onDelete }: IdeProps) {
  const { appearance, setAppearance, colors, scheme } = useAppearance(profile.id)
  const compact = useMaxWidth(COMPACT_WIDTH)
  const phone   = useMaxWidth(PHONE_WIDTH)

  /* ── αρχεία ─────────────────────────────────────────────────────────── */
  const { workspace, setWorkspace, saved } = useWorkspace(profile, onLeave)
  const sync = useSync(profile, workspace, appearance, setWorkspace, setAppearance)
  const files  = useMemo(() => [...workspace.programs.map(programFile), ...library.files], [workspace.programs, library.files])
  const file   = files.find(f => f.id === workspace.active) ?? files[0]
  const program = workspace.programs.find(p => p.id === file.id)
  const codeOf = (f: GlossaFile) => workspace.codes[f.id] ?? f.starter
  const code   = codeOf(file)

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
  const [notice, setNotice]         = useState('')
  const [naming, setNaming]         = useState<'new' | 'rename' | null>(null)
  const [tool, setTool]             = useState<'flowchart' | 'share' | null>(null)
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
      setGrading({ fileId, busy: false, error: e instanceof Error ? e.message : 'Ο έλεγχος δεν ολοκληρώθηκε.' })
    }
  }

  /* ── αλλαγές στον κώδικα ────────────────────────────────────────────── */
  const forgetResults = () => {
    if (problems[file.id]) setProblems(all => omit(all, file.id))
    if (gradingHere?.result || gradingHere?.error) setGrading(undefined)
  }
  const edit = (next: string) => { setWorkspace(w => editFile(w, file.id, next)); forgetResults() }
  /** Αλλαγές που δεν μετακινούν γραμμές, άρα τα σημεία διακοπής μένουν στις ίδιες. */
  const tidy = (change: (code: string) => string, done: string) => {
    if (runsHere && isActive(run)) { flash('Σταμάτησε πρώτα την εκτέλεση'); return }
    const next = change(code)
    if (next !== code) { edit(next); setBreakpoints([...breakpoints]) }
    flash(next === code ? 'Είναι ήδη εντάξει' : done)
  }
  const indent = () => tidy(indentCode, 'Στοιχίστηκε')
  const upper  = () => tidy(upperCommands, 'Έγιναν κεφαλαία')
  const reset = () => {
    if (code === file.starter || (runsHere && isActive(run))) return
    if (!window.confirm(file.kind === 'own' ? 'Να σβηστεί ο κώδικάς σου;' : 'Να σβηστούν οι αλλαγές σου σε αυτό το αρχείο;')) return
    setWorkspace(w => resetFile(w, file.id))
    setBreakpoints([])
    forgetResults()
  }
  const flash = (text: string) => { setNotice(text); setTimeout(() => setNotice(''), NOTICE_MS) }
  const copy = async () => { await navigator.clipboard.writeText(code); flash('Αντιγράφηκε') }

  /* ── τα προγράμματα του μαθητή ──────────────────────────────────────── */
  const add = (title: string, newCode: string) => {
    setWorkspace(w => addProgram(w, title, newCode))
    setPhoneTab('code')
    setReveal(null)
  }
  const importFile = (bytes: ArrayBuffer, fileName: string) => add(suggestTitle(workspace, titleFromFile(fileName)), readProgram(bytes))
  const remove = () => {
    if (!window.confirm(`Να διαγραφεί το «${file.title}»; Δεν γίνεται επαναφορά.`)) return
    if (runsHere) stopRun()
    setWorkspace(w => deleteProgram(w, file.id))
    setBreakpoints([])
    forgetResults()
  }
  const submitName = (title: string) => {
    if (naming === 'rename') setWorkspace(w => renameProgram(w, file.id, title))
    else add(title, skeleton(title))
    setNaming(null)
  }

  /* ── εντολές ────────────────────────────────────────────────────────── */
  useShortcuts({
    run: () => launch(false),
    step: () => launch(true),
    stop: stopRun,
    breakpoint: () => setBreakpoints(toggleLine(breakpoints, cursor.line)),
    palette: () => setPaletteOpen(isOpen => !isOpen),
    sidebar: () => setView(current => (current ? null : lastView.current)),
    save: () => { if (saved) flash('Αποθηκεύτηκε') },   // όλα αποθηκεύονται ήδη· το πατούν από συνήθεια
  })
  const paletteItems: PaletteItem[] = [
    { name: 'Εκτέλεση ή συνέχεια', hint: 'F5', go: () => launch(false) },
    { name: 'Επόμενη εντολή', hint: 'F10', go: () => launch(true) },
    { name: 'Διακοπή', hint: 'Shift F5', go: stopRun },
    ...(file.exerciseId ? [{ name: 'Έλεγχος λύσης', hint: 'Εντολή', go: grade }] : []),
    { name: 'Νέο πρόγραμμα', hint: 'Εντολή', go: () => setNaming('new') },
    { name: 'Κατέβασμα προγράμματος', hint: 'Εντολή', go: () => download(file.fileName, code) },
    { name: 'Αυτόματη στοίχιση', hint: 'Εντολή', go: indent },
    { name: 'Εντολές με κεφαλαία', hint: 'Εντολή', go: upper },
    { name: 'Πίνακας τιμών', hint: 'Εντολή', go: () => showBottom('table') },
    { name: 'Διάγραμμα ροής', hint: 'Εντολή', go: () => setTool('flowchart') },
    { name: 'Κοινοποίηση με σύνδεσμο', hint: 'Εντολή', go: () => setTool('share') },
    { name: 'Αναζήτηση στον κώδικα', hint: 'Εντολή', go: () => showView('search') },
    { name: 'Διάλεξε χρώματα', hint: 'Εντολή', go: () => showView('colors') },
    { name: 'Ρυθμίσεις, προφίλ και πρόοδος', hint: 'Εντολή', go: () => setProfileOpen(true) },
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
      withProblem={Object.keys(problems)} onOpen={open} onRetry={library.load} onNew={() => setNaming('new')} onImport={importFile} />,
    search: <SearchPane files={files} codeOf={codeOf} onOpen={open} />,
    steps: <StepsPane code={code} breakpoints={breakpoints} onGoTo={goTo} onRemove={line => setBreakpoints(toggleLine(breakpoints, line))} />,
    help: <HelpPane />,
    colors: <ColorsPane appearance={appearance} colors={colors} onChange={setAppearance} />,
  }
  const tabs = <FileTabs files={workspace.open.flatMap(id => files.find(f => f.id === id) ?? [])} active={file.id}
    onOpen={open} onClose={id => setWorkspace(w => closeFile(w, id))} />
  const path = <FilePath file={file} notice={notice} saved={saved} onIndent={indent} onUpper={upper} onCopy={copy} onReset={reset} />
  const bottom = <BottomPanel tab={bottomTab} onTab={setBottomTab} file={file} run={shownRun} isEmpty={!code.trim()} problem={problems[file.id]}
    grading={gradingHere} onInput={sendInput} onClear={clear} onGrade={grade} onGoTo={line => { open(run.fileId || file.id, line) }} />
  const info = (
    <>
      <FileInfo file={file} grading={Boolean(gradingHere?.busy)} onGrade={grade} onKeep={() => add(suggestTitle(workspace, file.title), code)} />
      {program && <ProgramActions program={program} onRename={() => setNaming('rename')} onDelete={remove}
        onCopy={() => add(suggestTitle(workspace, file.title), code)} onDownload={() => download(file.fileName, code)} />}
      <CodeTools onFlowchart={() => setTool('flowchart')} onShare={() => setTool('share')} />
      {!saved && <p role="alert" className="text-bad">Η συσκευή δεν έχει χώρο ή δεν επιτρέπει αποθήκευση. Κατέβασε τον κώδικά σου για να μη χαθεί.</p>}
    </>
  )
  const runButtons = <RunButtons run={run} onRun={() => launch(false)} onStep={() => launch(true)} onStop={stopRun} compact={compact} />
  const runCode = codeOf(files.find(f => f.id === run.fileId) ?? file)

  const topBar = (
    <>
      <TopBar profile={profile} avatar={appearance.avatar} onProfile={() => setProfileOpen(true)} onSearch={() => setPaletteOpen(true)}>
        {!compact && runButtons}
      </TopBar>
      {sync?.status === 'signed-out' && (
        <div role="alert" className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-rule bg-now px-4 py-1.5">
          Η σύνδεσή σου έληξε. Οι αλλαγές μένουν σε αυτή τη συσκευή.
          <button type="button" onClick={() => account.onAuth('login')} className="min-h-[32px] font-semibold text-kw hover:underline">Σύνδεση</button>
        </div>
      )}
      {sync?.status === 'refused' && <p role="alert" className="shrink-0 border-b border-rule bg-side px-4 py-2 text-bad">{sync.problem}</p>}
    </>
  )
  const dialogs = (
    <>
      {profileOpen && <ProfileDialog profile={profile} avatar={appearance.avatar} files={files} solved={workspace.solved} sync={sync} account={account}
        onClose={() => setProfileOpen(false)} onOpen={open} onAvatar={avatar => setAppearance(a => ({ ...a, avatar }))}
        onChange={onProfile} onLeave={onLeave} onDelete={onDelete} />}
      {naming && (
        <Dialog title={naming === 'new' ? 'Νέο πρόγραμμα' : 'Μετονομασία'} onClose={() => setNaming(null)}>
          <NameForm label="Όνομα" action={naming === 'new' ? 'Δημιουργία' : 'Αλλαγή'} max={MAX_TITLE} focused
            initial={naming === 'new' ? suggestTitle(workspace) : file.title} onSubmit={submitName}
            taken={() => titlesOf(workspace, naming === 'rename' ? file.id : undefined)} />
        </Dialog>
      )}
      {tool === 'flowchart' && <FlowchartDialog code={code} onGoTo={goTo} onClose={() => setTool(null)} />}
      {tool === 'share' && <ShareDialog title={file.title} code={code} onClose={() => setTool(null)} />}
      {paletteOpen && <Palette items={paletteItems} onClose={() => setPaletteOpen(false)} />}
      {infoPage && <div className="fixed inset-0 z-50 overflow-y-auto"><InfoScreen page={infoPage} go={setInfoPage} /></div>}
    </>
  )

  if (compact) return (
    <div lang="el" className="flex h-dvh select-none flex-col text-[15px] leading-snug">
      {topBar}
      <main className="min-h-0 flex-1">
        <div className={phoneTab === 'code' ? 'workspace flex h-full flex-col' : 'hidden'}>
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
        <main className="workspace flex min-w-0 flex-1 flex-col">
          {tabs}{path}
          <div className="min-h-0 flex-1"><CodeEditor {...editorProps} /></div>
          <ResizeHandle height={bottomHeight} onHeight={setBottomHeight} />
          <div className="shrink-0" style={{ height: bottomHeight }}>{bottom}</div>
        </main>
        <aside aria-label="Άσκηση και μεταβλητές" className="w-[300px] shrink-0 space-y-7 overflow-y-auto border-l border-rule bg-side p-5">
          {info}<NextStep run={run} code={runCode} /><Variables run={shownRun} />
        </aside>
      </div>
      <StatusBar run={shownRun} sync={sync} hasProblem={Boolean(problems[file.id])} position={`Γραμμή ${cursor.line}, στήλη ${cursor.column}`}
        onProblems={() => showBottom('problems')} onInfo={setInfoPage} />
      {dialogs}
    </div>
  )
}
