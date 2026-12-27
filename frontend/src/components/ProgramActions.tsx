import type { Program } from '../workspace'
import { PanelButton } from './ui'

const when = new Intl.DateTimeFormat('el', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** Ό,τι μπορεί να κάνει ο μαθητής με ένα δικό του πρόγραμμα. */
export function ProgramActions({ program, onRename, onCopy, onDownload, onDelete }: {
  program: Program; onRename: () => void; onCopy: () => void; onDownload: () => void; onDelete: () => void
}) {
  return (
    <section aria-label="Ενέργειες προγράμματος" className="space-y-3">
      {program.changed > 0 && <p className="text-mute">Τελευταία αλλαγή: {when.format(program.changed)}</p>}
      <div className="grid grid-cols-2 gap-2">
        <PanelButton className="!px-2" onClick={onRename}>Μετονομασία</PanelButton>
        <PanelButton className="!px-2" onClick={onCopy}>Αντίγραφο</PanelButton>
        <PanelButton className="!px-2" onClick={onDownload}>Κατέβασμα</PanelButton>
        <PanelButton className="!border-transparent !bg-transparent !px-2 text-bad !shadow-none hover:!bg-hover" onClick={onDelete}>Διαγραφή</PanelButton>
      </div>
    </section>
  )
}
