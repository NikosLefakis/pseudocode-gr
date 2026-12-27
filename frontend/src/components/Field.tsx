import { useId, useState, type InputHTMLAttributes } from 'react'

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string; value: string; onChange: (value: string) => void; note?: string; problem?: string
}

/** Πεδίο φόρμας με ετικέτα, βοήθεια ή λάθος από κάτω και, στους κωδικούς, κουμπί που τους δείχνει. */
export function Field({ label, note, problem, type = 'text', onChange, ...input }: FieldProps) {
  const id = useId()
  const [shown, setShown] = useState(false)
  const isPassword = type === 'password'
  const under = problem || note
  return (
    <div>
      <label htmlFor={id} className="block pb-1.5 font-semibold">{label}</label>
      <div className="relative">
        <input id={id} type={isPassword && shown ? 'text' : type} spellCheck={false} autoCapitalize="none" data-autofocus={input.autoFocus || undefined} {...input}
          onChange={e => onChange(e.target.value)} aria-invalid={Boolean(problem)} aria-describedby={under ? `${id}-note` : undefined}
          className={`field ${isPassword ? 'pr-[92px]' : ''}`} />
        {isPassword && (
          <button type="button" data-dense onClick={() => setShown(!shown)} aria-pressed={shown} aria-label={shown ? 'Απόκρυψη κωδικού' : 'Εμφάνιση κωδικού'}
            className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-semibold text-mute hover:bg-hover hover:text-ink">{shown ? 'Απόκρυψη' : 'Εμφάνιση'}</button>
        )}
      </div>
      {under && <p id={`${id}-note`} role={problem ? 'alert' : undefined} className={`pt-1.5 text-sm ${problem ? 'text-bad' : 'text-mute'}`}>{under}</p>}
    </div>
  )
}
