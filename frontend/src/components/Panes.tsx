import { useState } from 'react'
import { groupByCategory, plain, type GlossaFile, type LibraryStatus } from '../library'
import {
  clampFontSize, faintColors, FONT_SIZES, INITIAL_APPEARANCE, PICKERS,
  type Appearance, type Colors, type PickedColor,
} from '../theme'
import { Icon } from './icons'
import { OpenFile } from './OpenFile'
import { IconButton, MOD, PanelButton, PaneTitle } from './ui'

/* ── Αρχεία ─────────────────────────────────────────────────────────────── */
interface ExplorerProps {
  files: GlossaFile[]
  status: LibraryStatus
  active: string
  solved: string[]
  withProblem: string[]
  onOpen: (id: string) => void
  onRetry: () => void
  onNew: () => void
  onImport: (bytes: ArrayBuffer, fileName: string) => void
}

const HALF_BUTTON = 'min-h-[40px] rounded-[5px] border border-mute font-semibold hover:bg-hover'

export function Explorer({ files, status, onRetry, onNew, onImport, ...rest }: ExplorerProps) {
  return (
    <>
      <PaneTitle>Τα προγράμματά μου</PaneTitle>
      <div className="grid grid-cols-2 gap-2 px-4 pb-2">
        <button type="button" onClick={onNew} className={HALF_BUTTON}>Νέο</button>
        <OpenFile key={rest.active} onFile={onImport} className={HALF_BUTTON}>Από αρχείο</OpenFile>
      </div>
      {files.filter(f => f.kind === 'own').map(file => <FileButton key={file.id} file={file} indent="pl-4" {...rest} />)}
      {status === 'loading' && <p className="px-4 py-2 text-mute">Φόρτωση ασκήσεων…</p>}
      {status === 'error' && (
        <div className="space-y-2 px-4 py-2">
          <p role="alert">Οι ασκήσεις δεν φορτώθηκαν.</p>
          <PanelButton onClick={onRetry}>Δοκίμασε ξανά</PanelButton>
        </div>
      )}
      {status === 'ready' && (
        <>
          <Section title="Ασκήσεις" files={files.filter(f => f.kind === 'exercise')} {...rest} />
          <Section title="Παραδείγματα" files={files.filter(f => f.kind === 'example')} {...rest} />
        </>
      )}
    </>
  )
}

type FileListProps = Pick<ExplorerProps, 'active' | 'solved' | 'withProblem' | 'onOpen'>

const Section = ({ title, files, ...rest }: FileListProps & { title: string; files: GlossaFile[] }) => (
  <section className="pt-5">
    <PaneTitle>{title}</PaneTitle>
    {groupByCategory(files).map(folder => <Folder key={folder.name} {...folder} {...rest} />)}
  </section>
)

function Folder({ name, files, ...rest }: FileListProps & { name: string; files: GlossaFile[] }) {
  const holdsActive = files.some(f => f.id === rest.active)
  const [toggled, setToggled] = useState<boolean | null>(null)   // null: ανοιχτός όσο έχει το ενεργό αρχείο
  const open = toggled ?? holdsActive
  return (
    <>
      <button type="button" onClick={() => setToggled(!open)} aria-expanded={open}
        className="flex min-h-[34px] w-full items-center gap-2 px-4 text-left font-semibold hover:bg-hover">
        <span className={open ? 'rotate-90' : ''}>{Icon.chevron}</span>{name}
      </button>
      {open && files.map(file => <FileButton key={file.id} file={file} indent="pl-[34px]" {...rest} />)}
    </>
  )
}

function FileButton({ file, indent, active, solved, withProblem, onOpen }: FileListProps & { file: GlossaFile; indent: string }) {
  const isActive = file.id === active
  return (
    <button type="button" onClick={() => onOpen(file.id)} aria-current={isActive || undefined}
      className={`flex min-h-[34px] w-full items-center justify-between gap-2 py-1 pr-3 text-left leading-tight hover:bg-hover ${indent} ${isActive ? 'bg-hover' : ''}`}>
      <span className="min-w-0 break-words">{file.title}</span>
      {withProblem.includes(file.id) ? <strong className="shrink-0 text-[13px] text-bad">1 λάθος</strong>
        : solved.includes(file.id) && <strong className="shrink-0 text-[13px] text-ok">Λύθηκε</strong>}
    </button>
  )
}

/* ── Αναζήτηση ──────────────────────────────────────────────────────────── */
const MAX_HITS = 100

export function SearchPane({ files, codeOf, onOpen }: {
  files: GlossaFile[]; codeOf: (file: GlossaFile) => string; onOpen: (id: string, line: number) => void
}) {
  const [query, setQuery] = useState('')
  const wanted = plain(query.trim())
  const hits = !wanted ? [] : files.flatMap(file => codeOf(file).split('\n')
    .map((text, i) => ({ file, line: i + 1, text: text.trim() }))
    .filter(hit => plain(hit.text).includes(wanted)))
  return (
    <>
      <PaneTitle>Αναζήτηση στον κώδικα</PaneTitle>
      <div className="px-4 pb-2">
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="π.χ. ΟΣΟ" aria-label="Λέξη προς αναζήτηση"
          autoComplete="off" spellCheck={false}
          className="h-10 w-full rounded border border-mute bg-edit px-2.5 text-base placeholder:text-mute" />
        <p className="pt-2 text-mute" aria-live="polite">
          {!wanted ? 'Ψάχνει σε όλα τα αρχεία.' : hits.length === 1 ? '1 γραμμή' : `${hits.length} γραμμές`}
        </p>
      </div>
      {hits.slice(0, MAX_HITS).map(({ file, line, text }) => (
        <button key={`${file.id}:${line}`} type="button" onClick={() => onOpen(file.id, line)}
          className="block min-h-[46px] w-full px-4 py-1.5 text-left hover:bg-hover">
          <span className="block truncate font-mono text-[13px]">{text}</span>
          <span className="block text-[13px] text-mute">{file.title}, γραμμή {line}</span>
        </button>
      ))}
    </>
  )
}

/* ── Βήματα ─────────────────────────────────────────────────────────────── */
export function StepsPane({ code, breakpoints, onGoTo, onRemove }: {
  code: string; breakpoints: number[]; onGoTo: (line: number) => void; onRemove: (line: number) => void
}) {
  const lines = code.split('\n')
  return (
    <>
      <PaneTitle>Σημεία διακοπής</PaneTitle>
      {breakpoints.map(line => (
        <div key={line} className="flex min-h-[38px] items-center gap-2 pl-4 pr-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-bad" />
          <button type="button" onClick={() => onGoTo(line)} className="min-h-[34px] min-w-0 flex-1 truncate text-left font-mono text-[13px]">
            {line}: {lines[line - 1]?.trim()}
          </button>
          <IconButton label={`Αφαίρεση από τη γραμμή ${line}`} onClick={() => onRemove(line)}>{Icon.close}</IconButton>
        </div>
      ))}
      <p className="px-4 pb-5 pt-1 text-mute">
        Βάλε σημείο διακοπής με κλικ αριστερά από τον αριθμό μιας γραμμής. Το πρόγραμμα θα σταματά πριν την εκτελέσει.
      </p>
      <PaneTitle>Βήμα βήμα</PaneTitle>
      <p className="px-4 text-mute">
        Η «Επόμενη εντολή» εκτελεί μία γραμμή κάθε φορά και δείχνει πώς αλλάζουν οι μεταβλητές.
      </p>
    </>
  )
}

/* ── Βοήθεια ────────────────────────────────────────────────────────────── */
const KEYS = [
  ['F5', 'Εκτέλεση, συνέχεια'], [`${MOD}Enter`, 'Εκτέλεση'], ['F10', 'Επόμενη εντολή'], ['F9', 'Σημείο διακοπής'],
  ['Shift F5', 'Διακοπή'], [`${MOD}K`, 'Βρες αρχείο ή εντολή'], [`${MOD}S`, 'Αποθήκευση'], [`${MOD}B`, 'Πλαϊνό πάνελ'],
]
const TOOLS = [
  ['Πίνακας τιμών', 'Κάτω από τον κώδικα, δίπλα στο «Τερματικό». Γράφει τι άλλαξε κάθε εντολή.'],
  ['Διάγραμμα ροής', 'Σχεδιάζεται από τον κώδικά σου, με χωριστό διάγραμμα για κάθε υποπρόγραμμα.'],
  ['Στοίχιση και κεφαλαία', 'Τα δύο πρώτα κουμπιά πάνω από τον κώδικα.'],
  ['Σύνδεσμος', 'Στέλνει αντίγραφο του προγράμματός σου σε όποιον θέλεις.'],
]
const REFERENCE = [
  { title: 'Εντολές', items: ['x ← τιμή', 'ΔΙΑΒΑΣΕ x, y', "ΓΡΑΨΕ 'κείμενο', x"] },
  { title: 'Αποφάσεις', items: ['ΑΝ x > 0 ΤΟΤΕ\n  …\nΑΛΛΙΩΣ\n  …\nΤΕΛΟΣ_ΑΝ', 'ΕΠΙΛΕΞΕ x\n  ΠΕΡΙΠΤΩΣΗ 1\n    …\n  ΠΕΡΙΠΤΩΣΗ ΑΛΛΙΩΣ\n    …\nΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ'] },
  { title: 'Επαναλήψεις', items: [
    'ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n\n  …\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ', 'ΟΣΟ x > 0 ΕΠΑΝΑΛΑΒΕ\n  …\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ',
    'ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ\n  …\nΜΕΧΡΙΣ_ΟΤΟΥ x = 0'] },
  { title: 'Τελεστές', items: ['7 DIV 2 → 3', '7 MOD 2 → 1', "'α' & 'β' → αβ"] },
]

export const HelpPane = () => (
  <>
    <PaneTitle>Πλήκτρα</PaneTitle>
    <dl className="grid grid-cols-[96px_1fr] gap-y-2 px-4 pb-5">
      {KEYS.map(([key, action]) => (
        <div key={key} className="contents"><dt className="font-mono text-[13px] font-semibold">{key}</dt><dd>{action}</dd></div>
      ))}
    </dl>
    <PaneTitle>Εργαλεία</PaneTitle>
    <dl className="space-y-2 px-4 pb-5">
      {TOOLS.map(([name, use]) => <div key={name}><dt className="font-semibold">{name}</dt><dd className="text-mute">{use}</dd></div>)}
    </dl>
    {REFERENCE.map(({ title, items }) => (
      <section key={title} className="pb-4">
        <PaneTitle>{title}</PaneTitle>
        {items.map(item => <pre key={item} className="px-4 pb-2.5 font-mono text-[13px] leading-normal">{item}</pre>)}
      </section>
    ))}
  </>
)

/* ── Χρώματα ────────────────────────────────────────────────────────────── */
export function ColorsPane({ appearance, colors, onChange }: {
  appearance: Appearance; colors: Colors; onChange: (appearance: Appearance) => void
}) {
  const faint = faintColors(colors)
  const { base, own, fontSize } = appearance
  const untouched = !Object.keys(own).length
  return (
    <>
      <PaneTitle>Χρώματα</PaneTitle>
      <div className="px-4">
        <div role="group" aria-label="Έτοιμα χρώματα" className="grid grid-cols-2 gap-2 pb-3">
          {([['dark', 'Σκούρο'], ['light', 'Φωτεινό']] as const).map(([id, name]) => {
            const chosen = untouched && base === id
            return (
              <button key={id} type="button" aria-pressed={chosen} onClick={() => onChange({ ...appearance, base: id, own: {} })}
                className={`min-h-[40px] rounded-[5px] border font-semibold hover:bg-hover ${chosen ? 'border-ink bg-hover' : 'border-rule'}`}>
                {name}
              </button>
            )
          })}
        </div>
        {(Object.entries(PICKERS) as [PickedColor, string][]).map(([key, name]) => (
          <label key={key} className="grid min-h-[46px] grid-cols-[1fr_52px] items-center gap-x-2.5">
            {name}
            <input type="color" value={colors[key]} onChange={e => onChange({ ...appearance, own: { ...own, [key]: e.target.value } })}
              className="h-[34px] w-[52px] cursor-pointer rounded-[5px] border border-mute bg-transparent p-0.5" />
            {faint.includes(key) && <span className="col-span-2 pb-1.5 text-[13px] text-bad">Δύσκολα διαβάζεται σε αυτό το φόντο.</span>}
          </label>
        ))}
        <PanelButton className="mt-3 w-full" disabled={untouched && base === INITIAL_APPEARANCE.base}
          onClick={() => onChange({ ...INITIAL_APPEARANCE, fontSize })}>Αρχικά χρώματα</PanelButton>
        <div role="group" aria-label="Μέγεθος γραμμάτων στον κώδικα" className="flex items-center gap-2 pt-6">
          <span className="flex-1">Μέγεθος κώδικα</span>
          <IconButton label="Μικρότερα γράμματα" disabled={fontSize <= FONT_SIZES.min}
            onClick={() => onChange({ ...appearance, fontSize: clampFontSize(fontSize - FONT_SIZES.step) })}>A−</IconButton>
          <span className="w-6 text-center font-mono text-[13px]" aria-live="polite">{fontSize}</span>
          <IconButton label="Μεγαλύτερα γράμματα" disabled={fontSize >= FONT_SIZES.max}
            onClick={() => onChange({ ...appearance, fontSize: clampFontSize(fontSize + FONT_SIZES.step) })}>A+</IconButton>
        </div>
      </div>
    </>
  )
}
