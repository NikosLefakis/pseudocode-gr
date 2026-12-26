import { useEffect, useRef, useState } from 'react'
import Editor, { loader, type Monaco as MonacoApi, type OnMount } from '@monaco-editor/react'
import type * as Monaco from 'monaco-editor'
import { LANGUAGE_ID, registerGlossa } from '../glossaLanguage'
import type { GlossaFile } from '../library'
import { monacoTheme, type BaseTheme, type Colors } from '../theme'

// Από CDN, ώστε ο Monaco να μένει έξω από το bundle της εφαρμογής
loader.config({ paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.50.0/min/vs' } })

const THEME = 'glossa'
const GLYPH_MARGIN = 2   // monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN

export interface Problem { message: string; line: number }
export interface Cursor { line: number; column: number }

export interface CodeEditorProps {
  file: GlossaFile
  code: string
  readOnly: boolean
  breakpoints: number[]
  pausedLine: number
  problem?: Problem
  reveal: { line: number } | null     // νέο αντικείμενο κάθε φορά που ζητείται μετάβαση
  fontSize: number
  colors: Colors
  scheme: BaseTheme
  onChange: (code: string) => void
  onBreakpoints: (lines: number[]) => void
  onCursor: (cursor: Cursor) => void
}

export const toggleLine = (lines: number[], line: number) =>
  lines.includes(line) ? lines.filter(n => n !== line) : [...lines, line].sort((a, b) => a - b)

export function CodeEditor(props: CodeEditorProps) {
  const { file, code, readOnly, breakpoints, pausedLine, problem, reveal, fontSize, colors, scheme } = props
  const [ready, setReady] = useState<{ editor: Monaco.editor.IStandaloneCodeEditor; monaco: MonacoApi } | null>(null)
  const latest = useRef(props)          // ο Monaco κρατά για πάντα τις συναρτήσεις της πρώτης φόρτωσης
  latest.current = props
  const dots = useRef<Monaco.editor.IEditorDecorationsCollection>()

  const defineTheme = (monaco: MonacoApi) => monaco.editor.defineTheme(THEME, monacoTheme(colors, scheme))

  const onMount: OnMount = (editor, monaco) => {
    const hint = editor.createDecorationsCollection()
    const marginLine = (e: Monaco.editor.IEditorMouseEvent) =>
      e.target.type === GLYPH_MARGIN ? e.target.position?.lineNumber : undefined

    editor.onMouseDown(e => {
      const line = marginLine(e)
      if (line) latest.current.onBreakpoints(toggleLine(latest.current.breakpoints, line))
    })
    editor.onMouseMove(e => {
      const line = marginLine(e)
      hint.set(line && !latest.current.breakpoints.includes(line)
        ? [{ range: new monaco.Range(line, 1, line, 1), options: { glyphMarginClassName: 'breakpoint-hint' } }] : [])
    })
    editor.onMouseLeave(() => hint.clear())
    editor.onDidChangeCursorPosition(({ position }) =>
      latest.current.onCursor({ line: position.lineNumber, column: position.column }))
    dots.current = editor.createDecorationsCollection()
    setReady({ editor, monaco })
  }

  useEffect(() => { if (ready) defineTheme(ready.monaco) }, [ready, colors, scheme])

  useEffect(() => {
    if (!ready) return
    dots.current?.set(breakpoints.map(line => ({
      range: new ready.monaco.Range(line, 1, line, 1), options: { glyphMarginClassName: 'breakpoint' },
    })))
  }, [ready, file.id, breakpoints])

  useEffect(() => {
    if (!ready || !pausedLine) return
    ready.editor.revealLineInCenterIfOutsideViewport(pausedLine)
    const mark = ready.editor.createDecorationsCollection([{
      range: new ready.monaco.Range(pausedLine, 1, pausedLine, 1),
      options: { isWholeLine: true, className: 'line-now', linesDecorationsClassName: 'line-now-arrow' },
    }])
    return () => mark.clear()
  }, [ready, file.id, pausedLine])

  useEffect(() => {
    const model = ready?.editor.getModel()
    if (!ready || !model || !problem || problem.line < 1 || problem.line > model.getLineCount()) return
    const { line, message } = problem
    const end = model.getLineMaxColumn(line)
    ready.monaco.editor.setModelMarkers(model, LANGUAGE_ID, [{
      severity: ready.monaco.MarkerSeverity.Error, message, startLineNumber: line, endLineNumber: line,
      startColumn: model.getLineFirstNonWhitespaceColumn(line) || 1, endColumn: end,
    }])
    const note = ready.editor.createDecorationsCollection([{
      range: new ready.monaco.Range(line, end, line, end),
      options: { showIfCollapsed: true, after: { content: `   ${message}`, inlineClassName: 'line-problem' } },
    }])
    return () => { note.clear(); ready.monaco.editor.setModelMarkers(model, LANGUAGE_ID, []) }
  }, [ready, file.id, problem])

  useEffect(() => {
    if (!ready || !reveal) return
    ready.editor.revealLineInCenter(reveal.line)
    ready.editor.setPosition({ lineNumber: reveal.line, column: 1 })
    ready.editor.focus()
  }, [ready, file.id, reveal])

  const onChange = (value = '') => {
    // Τα σημεία διακοπής ακολουθούν τις γραμμές τους όταν προστίθενται άλλες από πάνω
    const moved = [...new Set(dots.current?.getRanges().map(range => range.startLineNumber))]
    if (moved.join() !== breakpoints.join()) props.onBreakpoints(moved)
    props.onChange(value)
  }

  return (
    <Editor
      height="100%" theme={THEME} language={LANGUAGE_ID} path={`${file.id}.gls`} value={code}
      beforeMount={monaco => { registerGlossa(monaco); defineTheme(monaco) }}
      onMount={onMount} onChange={onChange}
      loading={<p className="text-mute">Φόρτωση επεξεργαστή…</p>}
      options={{
        fontSize, readOnly, readOnlyMessage: { value: 'Σταμάτησε πρώτα την εκτέλεση για να αλλάξεις τον κώδικα.' },
        fontFamily: "'JetBrains Mono','Fira Code',monospace", fontLigatures: false,
        glyphMargin: true, lineNumbersMinChars: 3, lineDecorationsWidth: 20, folding: false,
        minimap: { enabled: false }, scrollBeyondLastLine: false, wordWrap: 'on',
        padding: { top: 4, bottom: 14 }, tabSize: 2, renderLineHighlight: pausedLine ? 'none' : 'line',
        suggest: { showSnippets: true }, quickSuggestions: { other: true, comments: false, strings: false },
        acceptSuggestionOnEnter: 'smart',   // αλλιώς μετά από ολόκληρη λέξη το Enter δεν αλλάζει γραμμή
        bracketPairColorization: { enabled: false }, occurrencesHighlight: 'off', selectionHighlight: false,
        unicodeHighlight: { ambiguousCharacters: false, invisibleCharacters: false, nonBasicASCII: false },
        accessibilitySupport: 'on', ariaLabel: 'Επεξεργαστής κώδικα ΓΛΩΣΣΑ',
      }}
    />
  )
}
