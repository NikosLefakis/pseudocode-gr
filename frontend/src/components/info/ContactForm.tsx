import { useId, useRef, useState, type FormEvent } from 'react'
import { API } from '../../config'
import { CREATOR } from '../../infoContent'
import type { InfoPage } from '../../pages'
import { PageAnchor } from './InfoScreen'

// Τα όρια του διακομιστή (ContactRequest στο backend/contact.py)
const MAX = { name: 100, email: 200, message: 2000 }
type Field = keyof typeof MAX

export function ContactForm({ go }: { go: (page: InfoPage | null) => void }) {
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Record<Field, string>>({ name: '', email: '', message: '' })
  const [missing, setMissing] = useState<Field[]>([])
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  const change = (field: Field, value: string) => {
    setValues({ ...values, [field]: value })
    setMissing(missing.filter(name => name !== field))
  }
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (status === 'sending') return
    const empty = (['name', 'message'] as const).filter(field => !values[field].trim())
    setMissing(empty)
    if (empty.length) return (form.current?.elements.namedItem(empty[0]) as HTMLElement | null)?.focus()
    setStatus('sending')
    try {
      const response = await fetch(`${API}/api/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) })
      setStatus(response.ok ? 'sent' : 'failed')
    } catch { setStatus('failed') }
  }

  if (status === 'sent') return (
    <div role="status" className="sent">
      <h2>Το μήνυμα στάλθηκε.</h2>
      <p>{values.email.trim() ? `Αν χρειάζεται απάντηση, θα έρθει στο ${values.email.trim()}.` : 'Δεν άφησες email, οπότε δεν μπορεί να σταλεί απάντηση.'}</p>
      <button type="button" data-dense className="text-link" onClick={() => { setValues({ ...values, message: '' }); setStatus('idle') }}>Νέο μήνυμα</button>
    </div>
  )
  const props = (field: Field) => ({
    id: id + field, name: field, value: values[field], maxLength: MAX[field],
    'aria-invalid': missing.includes(field), 'aria-describedby': `${id}${field}-note`,
  })
  const note = (field: Field, hint: string, error: string) => (
    <small id={`${id}${field}-note`} className={missing.includes(field) ? 'is-bad' : ''}>{missing.includes(field) ? error : hint}</small>
  )
  return (
    <form ref={form} onSubmit={send} noValidate className="contact">
      <div className="contact-field">
        <label htmlFor={`${id}name`}>Όνομα</label>
        <input {...props('name')} autoComplete="name" onChange={e => change('name', e.target.value)} />
        {note('name', 'Αρκεί το μικρό σου όνομα.', 'Γράψε ένα όνομα.')}
      </div>
      <div className="contact-field">
        <label htmlFor={`${id}email`}>Email, προαιρετικό</label>
        <input {...props('email')} type="email" autoComplete="email" onChange={e => change('email', e.target.value)} />
        {note('email', 'Χρειάζεται μόνο αν θέλεις απάντηση.', '')}
      </div>
      <div className="contact-field is-wide">
        <label htmlFor={`${id}message`}>Μήνυμα</label>
        <textarea {...props('message')} rows={6} onChange={e => change('message', e.target.value)} />
        {note('message', 'Αν βρήκες λάθος, γράψε τι έκανες, τι περίμενες και τι έγινε.', 'Γράψε το μήνυμά σου.')}
      </div>
      {status === 'failed' && <p role="alert" className="is-bad is-wide">Το μήνυμα δεν στάλθηκε. Δοκίμασε ξανά σε λίγο ή γράψε από το <a href={CREATOR.site} target="_blank" rel="noopener noreferrer">nikoslefakis.vercel.app</a>.</p>}
      <div className="contact-end">
        <button type="submit" data-dense className="pill" disabled={status === 'sending'}><strong>{status === 'sending' ? 'Στέλνεται…' : 'Αποστολή'}</strong></button>
        <p>Πώς χρησιμοποιούνται τα στοιχεία σου: <PageAnchor path="/aporrito" go={go}>Απόρρητο</PageAnchor></p>
      </div>
    </form>
  )
}
