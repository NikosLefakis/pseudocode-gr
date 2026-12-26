import { useId, useState, type FormEvent } from 'react'
import { nameProblem } from '../names'

interface NameFormProps {
  label: string
  action: string
  max: number
  taken: () => string[]        // διαβάζεται στην υποβολή: άλλη καρτέλα μπορεί να πρόσθεσε όνομα
  onSubmit: (name: string) => void
  initial?: string
  placeholder?: string
  help?: string
  focused?: boolean
}

export function NameForm({ label, action, max, taken, onSubmit, initial = '', placeholder, help, focused }: NameFormProps) {
  const id = useId()
  const [name, setName]       = useState(initial)
  const [problem, setProblem] = useState<string | null>(null)
  const note = problem ?? help
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = nameProblem(name, taken(), max)
    if (found) setProblem(found)
    else onSubmit(name)
  }
  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor={id} className="block pb-2 font-bold">{label}</label>
      <div className="flex gap-2">
        <input id={id} value={name} maxLength={max} autoComplete="off" spellCheck={false} placeholder={placeholder}
          autoFocus={focused} onFocus={e => { if (initial) e.target.select() }}
          onChange={e => { setName(e.target.value); setProblem(null) }}
          aria-invalid={Boolean(problem)} aria-describedby={note ? `${id}-note` : undefined}
          className="h-12 min-w-0 flex-1 rounded-[5px] border border-mute bg-term px-3 text-base placeholder:text-mute" />
        <button type="submit" className="cta min-h-[48px] shrink-0 px-5">{action}</button>
      </div>
      {note && <p id={`${id}-note`} role={problem ? 'alert' : undefined} className={`pt-2 text-sm ${problem ? 'text-bad' : 'text-mute'}`}>{note}</p>}
    </form>
  )
}
