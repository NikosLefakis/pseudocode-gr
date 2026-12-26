import { RESERVED_WORDS } from './glossaLanguage.ts'
import type { GlossaFile } from './library.ts'
import { cleanName, freeName } from './names.ts'
import { newId } from './storage.ts'
import { closeFile, FIRST_PROGRAM, openFile, PROGRAM_ID, resetFile, type Program, type Workspace } from './workspace.ts'

/** Τα προγράμματα που γράφει και κρατά ο μαθητής, όσα θέλει. */
export const MAX_TITLE = 40
const NEW_TITLE = 'Πρόγραμμα'
const NOT_IN_NAMES = /[^A-Za-z0-9Α-Ωα-ωΆ-Ώά-ώ]+/   // όσα δέχεται ο lexer του backend

export const programFile = ({ id, title }: Program): GlossaFile => ({
  id, kind: 'own', title, category: 'Δικά μου', fileName: `${title}.gls`, starter: '',
  text: 'Γράψε εδώ ό,τι πρόγραμμα θέλεις. Αποθηκεύεται αυτόματα σε αυτή τη συσκευή.',
})

export const titlesOf = (w: Workspace, except?: string) => w.programs.filter(p => p.id !== except).map(p => p.title)

export const suggestTitle = (w: Workspace, wanted = NEW_TITLE) => freeName(wanted || NEW_TITLE, titlesOf(w), MAX_TITLE)

/** Ο σκελετός ενός νέου προγράμματος, με όνομα που δέχεται η ΓΛΩΣΣΑ. */
export function skeleton(title: string): string {
  const words = title.split(NOT_IN_NAMES).filter(Boolean).join('_')
  const name = /^\D/.test(words) ? words : `Π_${words}`
  return `ΠΡΟΓΡΑΜΜΑ ${RESERVED_WORDS.has(name.toUpperCase()) ? `${name}_1` : name}\nΑΡΧΗ\n  \nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ`
}

/** Προσθέτει πρόγραμμα και το ανοίγει. */
export function addProgram(w: Workspace, title: string, code: string, now = Date.now()): Workspace {
  const id = PROGRAM_ID + newId(w.programs.map(p => p.id.slice(PROGRAM_ID.length)), now)
  const programs = [...w.programs, { id, title: cleanName(title), changed: now }]
  return openFile({ ...w, programs, codes: { ...w.codes, [id]: code } }, id)
}

export const renameProgram = (w: Workspace, id: string, title: string): Workspace =>
  ({ ...w, programs: w.programs.map(p => (p.id === id ? { ...p, title: cleanName(title) } : p)) })

/** Μένει πάντα ένα πρόγραμμα: όταν σβηστεί και το τελευταίο, ξεκινά ένα άδειο. */
export function deleteProgram(w: Workspace, id: string): Workspace {
  const programs = w.programs.filter(p => p.id !== id)
  return closeFile({ ...resetFile(w, id), programs: programs.length ? programs : [FIRST_PROGRAM] }, id)
}
