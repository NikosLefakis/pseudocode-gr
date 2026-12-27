import type { RunState } from '../runState'
import { columnsOf } from '../valueTable'

const CELL = 'border-b border-r border-rule first:border-l px-2.5 py-1 text-left align-middle font-mono text-[14px]'
const HEAD = `${CELL} sticky top-0 bg-term font-semibold`

/** Ο πίνακας τιμών της εκτέλεσης: κάθε γραμμή δείχνει μόνο ό,τι άλλαξε. */
export function ValueTable({ run: { table, tableFull }, onGoTo }: { run: RunState; onGoTo: (line: number) => void }) {
  if (!table.length) return <p className="text-mute">Εκτέλεσε το πρόγραμμα για να δεις πώς αλλάζουν οι μεταβλητές, εντολή προς εντολή.</p>
  const columns = columnsOf(table)
  const hasOutput = table.some(row => row.output)
  return (
    <>
      <table className="border-separate border-spacing-0" aria-label="Πίνακας τιμών">
        <thead>
          <tr>
            <th scope="col" className={`${HEAD} font-sans`}>Γραμμή</th>
            {columns.map(({ scope, name }) => (
              <th key={`${scope}/${name}`} scope="col" className={HEAD}>
                {scope && <span className="block text-[12px] font-normal text-mute">{scope}</span>}{name}
              </th>
            ))}
            {hasOutput && <th scope="col" className={`${HEAD} font-sans`}>Οθόνη</th>}
          </tr>
        </thead>
        <tbody>
          {table.map((row, i) => (
            <tr key={i} className="hover:bg-hover">
              <td className={`${CELL} !p-0`}>
                <button type="button" onClick={() => onGoTo(row.line)} aria-label={`Μετάβαση στη γραμμή ${row.line}`}
                  className="min-h-[30px] w-full px-2.5 text-left text-kw underline-offset-4 hover:underline">{row.line}</button>
              </td>
              {columns.map(({ scope, name }) => (
                <td key={`${scope}/${name}`} className={`${CELL} whitespace-pre`}>{row.scope === scope ? row.values[name] : ''}</td>
              ))}
              {hasOutput && <td className={`${CELL} whitespace-pre`}>{row.output.replace(/\n$/, '')}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {tableFull && <p className="pt-2 text-mute">Το πρόγραμμα έκανε περισσότερα βήματα από όσα χωρά ο πίνακας. Φαίνονται τα πρώτα.</p>}
    </>
  )
}
