import { isRecord, profileKey, readStored, writeStored } from './storage.ts'

export interface Program { id: string; title: string; changed: number }   // changed: ms, 0 αν δεν άλλαξε ακόμα

/** Ό,τι κρατά ο browser για τη δουλειά του μαθητή. */
export interface Workspace {
  programs: Program[]             // τα δικά του, ποτέ άδειο
  codes: Record<string, string>   // μόνο όσα αρχεία άλλαξε
  open: string[]
  active: string
  solved: string[]
}

export const WORKSPACE_KEY = 'glossa-workspace'
export const PROGRAM_ID    = 'own/'
export const FIRST_PROGRAM: Program = { id: 'own', title: 'Ο κώδικάς μου', changed: 0 }

const isProgramId = (id: string) => id === FIRST_PROGRAM.id || id.startsWith(PROGRAM_ID)
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])

function parsePrograms(saved: unknown): Program[] {
  const programs = (Array.isArray(saved) ? saved : []).filter(isRecord).flatMap(({ id, title, changed }) =>
    typeof id === 'string' && isProgramId(id) && typeof title === 'string' && title
      ? [{ id, title, changed: typeof changed === 'number' ? changed : 0 }] : [])
  // Όποιος έγραφε πριν υπάρξουν πολλά προγράμματα έχει μόνο το πρώτο, χωρίς λίστα
  return programs.length ? programs.filter((p, i) => programs.findIndex(other => other.id === p.id) === i) : [FIRST_PROGRAM]
}

/** Κλείνει τις καρτέλες προγραμμάτων που δεν υπάρχουν πια. */
function withValidTabs(w: Workspace): Workspace {
  const found = w.open.filter(id => !isProgramId(id) || w.programs.some(p => p.id === id))
  const open  = found.length ? found : [w.programs[0].id]
  return { ...w, open, active: open.includes(w.active) ? w.active : open[0] }
}

export function parseWorkspace(value: unknown): Workspace {
  const saved = isRecord(value) ? value : {}
  const codes = isRecord(saved.codes) ? saved.codes : {}
  return withValidTabs({
    programs: parsePrograms(saved.programs),
    codes: Object.fromEntries(Object.entries(codes).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
    open: strings(saved.open),
    active: typeof saved.active === 'string' ? saved.active : '',
    solved: strings(saved.solved),
  })
}

export const workspaceKey  = (profileId: string) => profileKey(WORKSPACE_KEY, profileId)
export const loadWorkspace = (profileId = '') => parseWorkspace(readStored(workspaceKey(profileId)))
export const saveWorkspace = (workspace: Workspace, profileId = '') => writeStored(workspaceKey(profileId), workspace)

/** Η δουλειά όπως την άλλαξε μια άλλη καρτέλα του browser, με τα αρχεία που είναι ανοιχτά σε αυτήν. */
export const adoptChanges = (mine: Workspace, theirs: Workspace) =>
  withValidTabs({ ...theirs, open: mine.open, active: mine.active })

export const openFile = (w: Workspace, id: string): Workspace =>
  ({ ...w, active: id, open: w.open.includes(id) ? w.open : [...w.open, id] })

export function closeFile(w: Workspace, id: string): Workspace {
  const position = w.open.indexOf(id)
  const open = w.open.filter(other => other !== id)
  if (!open.length) return withValidTabs({ ...w, open })
  return { ...w, open, active: w.active === id ? open[Math.min(position, open.length - 1)] : w.active }
}

export const editFile = (w: Workspace, id: string, code: string, now = Date.now()): Workspace => ({
  ...w, codes: { ...w.codes, [id]: code },
  programs: w.programs.map(p => (p.id === id ? { ...p, changed: now } : p)),
})

export function resetFile(w: Workspace, id: string): Workspace {
  const { [id]: _removed, ...codes } = w.codes
  return { ...w, codes }
}

export const markSolved = (w: Workspace, id: string): Workspace =>
  w.solved.includes(id) ? w : { ...w, solved: [...w.solved, id] }
