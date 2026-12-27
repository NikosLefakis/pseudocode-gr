import { groupByCategory, nextExercise, type GlossaFile } from '../../library'
import { Icon } from '../icons'
import { Bar, Group, Ring } from './parts'

/** Πόσες ασκήσεις έλυσε και ποια είναι η επόμενη. Κάθε κατηγορία ανοίγει την πρώτη άλυτη άσκησή της. */
export function ProgressTab({ exercises, solved, onOpen }: { exercises: GlossaFile[]; solved: string[]; onOpen: (id: string) => void }) {
  if (!exercises.length) return <p className="text-mute">Οι ασκήσεις δεν έχουν φορτώσει ακόμη.</p>
  const countSolved = (files: GlossaFile[]) => files.filter(f => solved.includes(f.id)).length
  const done = countSolved(exercises), next = nextExercise(exercises, solved)
  return (
    <>
      <div className="me">
        <Ring share={done / exercises.length}><b className="text-xl tabular-nums">{Math.floor((100 * done) / exercises.length)}%</b></Ring>
        <div className="min-w-0 space-y-2">
          <p className="me-name">Έλυσες {done} από {exercises.length}</p>
          {next ? <button type="button" onClick={() => onOpen(next.id)} className="cta min-h-[40px] max-w-full px-4"><span className="truncate">{done ? 'Επόμενη' : 'Ξεκίνα'}: {next.title}</span>{Icon.chevron}</button>
                : <p className="text-ok">Τις έλυσες όλες.</p>}
        </div>
      </div>
      <Group title="Ανά κατηγορία">
        {groupByCategory(exercises).map(({ name, files }) => {
          const target = nextExercise(files, solved) ?? files[0]
          return (
            <button key={name} type="button" onClick={() => onOpen(target.id)} title={`Άνοιγμα: ${target.title}`} className="set-row set-link">
              <span className="min-w-0 flex-1 space-y-2">
                <span className="flex justify-between gap-4"><span className="truncate font-semibold">{name}</span><span className="tabular-nums text-mute">{countSolved(files)}/{files.length}</span></span>
                <Bar value={countSolved(files)} max={files.length} />
              </span>
              {Icon.chevron}
            </button>
          )
        })}
      </Group>
    </>
  )
}
