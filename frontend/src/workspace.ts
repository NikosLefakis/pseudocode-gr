import { OWN_FILE } from './library.ts'
import { isRecord, profileKey, readStored, writeStored } from './storage.ts'

/** Ό,τι κρατά ο browser για τη δουλειά του μαθητή. */
export interface Workspace {
  codes: Record<string, string>   // μόνο όσα αρχεία άλλαξε
  open: string[]
  active: string
  solved: string[]
}

export const WORKSPACE_KEY = 'glossa-workspace'
const EMPTY: Workspace = { codes: {}, open: [OWN_FILE.id], active: OWN_FILE.id, solved: [] }

const strings = (value: unknown) => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])

export function loadWorkspace(profileId = ''): Workspace {
  const saved = readStored(profileKey(WORKSPACE_KEY, profileId))
  if (!isRecord(saved)) return EMPTY
  const codes = isRecord(saved.codes) ? saved.codes : {}
  const open  = strings(saved.open)
  return {
    codes: Object.fromEntries(Object.entries(codes).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
    open: open.length ? open : EMPTY.open,
    active: typeof saved.active === 'string' && open.includes(saved.active) ? saved.active : open[0] ?? EMPTY.active,
    solved: strings(saved.solved),
  }
}

export const saveWorkspace = (workspace: Workspace, profileId = '') =>
  writeStored(profileKey(WORKSPACE_KEY, profileId), workspace)

export const openFile = (w: Workspace, id: string): Workspace =>
  ({ ...w, active: id, open: w.open.includes(id) ? w.open : [...w.open, id] })

export function closeFile(w: Workspace, id: string): Workspace {
  const position = w.open.indexOf(id)
  const open = w.open.filter(other => other !== id)
  if (!open.length) return { ...w, open: EMPTY.open, active: EMPTY.active }
  return { ...w, open, active: w.active === id ? open[Math.min(position, open.length - 1)] : w.active }
}

export const editFile = (w: Workspace, id: string, code: string): Workspace =>
  ({ ...w, codes: { ...w.codes, [id]: code } })

export function resetFile(w: Workspace, id: string): Workspace {
  const { [id]: _removed, ...codes } = w.codes
  return { ...w, codes }
}

export const markSolved = (w: Workspace, id: string): Workspace =>
  w.solved.includes(id) ? w : { ...w, solved: [...w.solved, id] }
