import { parseAvatar, type AvatarLook } from './avatar.ts'
import { suggestTitle } from './programs.ts'
import { newId } from './storage.ts'
import { INITIAL_APPEARANCE, parseAppearance, type Appearance } from './theme.ts'
import { adoptChanges, FIRST_PROGRAM, parseWorkspace, PROGRAM_ID, type Program, type Workspace } from './workspace.ts'

/** Ό,τι ταξιδεύει στον λογαριασμό. Οι ανοιχτές καρτέλες όχι: κάθε συσκευή έχει τις δικές της. */
export interface Work { programs: Program[]; codes: Record<string, string>; solved: string[]; appearance: Appearance }

const sorted = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1)))

/** Πάντα με την ίδια σειρά, ώστε ίδια δουλειά να δίνει ίδιο κείμενο. */
export const workOf = ({ programs, codes, solved }: Workspace, { base, own, fontSize, avatar }: Appearance): Work => ({
  programs: programs.map(({ id, title, changed }) => ({ id, title, changed })),
  codes: sorted(codes), solved: [...new Set(solved)].sort(), appearance: { base, own: sorted(own), fontSize, ...dressed(avatar) },
})
// Η αρχική εικόνα δεν γράφεται, όπως και όταν διαβάζεται από τον διακομιστή· αλλιώς οι δύο πλευρές δεν θα έβγαιναν ποτέ ίδιες
const dressed = (look?: AvatarLook) => { const avatar = parseAvatar(look); return avatar && { avatar } }

export const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export function parseWork(value: unknown): Work | null {
  if (!value) return null
  return workOf(parseWorkspace(value), parseAppearance((value as { appearance?: unknown }).appearance))
}

/** Αν ο μαθητής έχει γράψει κάτι που αξίζει να μεταφερθεί. */
export const hasWork = ({ programs, codes, solved }: Pick<Workspace, 'programs' | 'codes' | 'solved'>) =>
  solved.length > 0 || programs.length > 1 || Object.values(codes).some(code => code.trim())

/** Χωρίς το άδειο πρόγραμμα με το οποίο ξεκινά κάθε προφίλ, αν δεν το άγγιξε κανείς. */
const withoutUntouched = (work: Work): Work =>
  work.codes[FIRST_PROGRAM.id]?.trim() ? work : { ...work, programs: work.programs.filter(p => !isSame(p, FIRST_PROGRAM)) }

/** Η τιμή που άλλαξε από την τελευταία φορά· αν άλλαξαν και οι δύο, κερδίζει αυτή η συσκευή. */
const changed = <T,>(before: T, mine: T, theirs: T): T => (isSame(mine, before) ? theirs : mine)

/**
 * Ενώνει τη δουλειά αυτής της συσκευής με όσα έχει ο λογαριασμός. Το `before` είναι ό,τι είχαν κοινό την
 * τελευταία φορά: χωρίς αυτό δεν ξεχωρίζει ένα πρόγραμμα που σβήστηκε εδώ από ένα που γράφτηκε αλλού.
 * Αν το ίδιο αρχείο άλλαξε και στις δύο, κρατιούνται και τα δύο.
 */
export function mergeWork(before: Work | null, mine: Work, theirs: Work, now = Date.now()): Work {
  if (!before) [mine, theirs] = [withoutUntouched(mine), withoutUntouched(theirs)]
  const find = (work: Work | null, id: string) => work?.programs.find(p => p.id === id)
  const isKept = (one: Work, other: Work, id: string) => {
    if (!find(one, id)) return false
    if (find(other, id) || !find(before, id)) return true
    return one.codes[id] !== before?.codes[id] || find(one, id)?.title !== find(before, id)?.title   // σβήστηκε αλλού, αλλά άλλαξε εδώ
  }
  const ids = [...new Set([...theirs.programs, ...mine.programs].map(p => p.id))]
    .filter(id => isKept(mine, theirs, id) || isKept(theirs, mine, id))

  let result: Workspace = { programs: [], codes: {}, solved: [], open: [], active: '' }
  result.programs = ids.map(id => {
    const [m, t] = [find(mine, id), find(theirs, id)]
    if (!m || !t) return (m ?? t)!
    return { id, title: changed(find(before, id)?.title, m.title, t.title)!, changed: Math.max(m.changed, t.changed) }
  })

  const isProgram = (id: string) => id === FIRST_PROGRAM.id || id.startsWith(PROGRAM_ID)
  const extra: [string | undefined, string][] = []
  for (const id of new Set([...Object.keys(theirs.codes), ...Object.keys(mine.codes)])) {
    if (isProgram(id) && !ids.includes(id)) continue
    const [b, m, t] = [before?.codes[id], mine.codes[id], theirs.codes[id]]
    const onlyOne = isProgram(id) && !(find(mine, id) && find(theirs, id))
    const code = onlyOne ? (find(mine, id) ? m : t) : !m?.trim() && !before ? t : changed(b, m, t)
    if (code !== undefined) result.codes[id] = code
    if (!onlyOne && t?.trim() && code !== t && t !== b) extra.push([find(theirs, id)?.title, t])
  }
  for (const [title, code] of extra) {
    const id = PROGRAM_ID + newId(result.programs.map(p => p.id.slice(PROGRAM_ID.length)), now)
    result = { ...result, codes: { ...result.codes, [id]: code },
      programs: [...result.programs, { id, title: suggestTitle(result, title ?? 'Λύση από άλλη συσκευή'), changed: now }] }
  }
  result.solved = [...theirs.solved, ...mine.solved]
  if (!result.programs.length) result.programs = [FIRST_PROGRAM]
  return workOf(result, changed(before?.appearance ?? INITIAL_APPEARANCE, mine.appearance, theirs.appearance))
}

/** Η δουλειά του λογαριασμού μέσα στο περιβάλλον, με τα αρχεία που είναι ανοιχτά σε αυτή τη συσκευή. */
export const showWork = (w: Workspace, { programs, codes, solved }: Work): Workspace => adoptChanges(w, { ...w, programs, codes, solved })
