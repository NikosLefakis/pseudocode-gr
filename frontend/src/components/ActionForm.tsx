import { useRef, useState, type FormEvent, type ReactNode } from 'react'

/** Φόρμα που περιμένει τον διακομιστή: κλειδώνει όσο στέλνει και δείχνει το λάθος που σήκωσε το `onSubmit`. */
export function ActionForm({ action, busyText = 'Περίμενε…', danger, inline, disabled, onSubmit, children }: {
  action: string; busyText?: string; danger?: boolean; inline?: boolean; disabled?: boolean; onSubmit: () => Promise<unknown>; children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const sending = useRef(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (sending.current) return
    sending.current = true
    setBusy(true)
    setProblem('')
    try { await onSubmit() }
    catch (error) { setProblem(error instanceof Error ? error.message : 'Κάτι πήγε στραβά. Δοκίμασε ξανά.') }
    finally { sending.current = false; setBusy(false) }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {children}
      {problem && <p role="alert" className="notice notice-bad">{problem}</p>}
      <button type="submit" disabled={busy || disabled} className={`cta px-5 disabled:opacity-60 ${inline ? 'min-h-[40px]' : 'min-h-[46px] w-full'} ${danger ? 'cta-danger' : ''}`}>{busy ? busyText : action}</button>
    </form>
  )
}
