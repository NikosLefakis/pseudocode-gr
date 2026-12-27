import { useState, type ReactNode } from 'react'
import { PanelButton } from '../ui'

/** Ομάδα ρυθμίσεων: τίτλος και από κάτω μια κάρτα με γραμμές. */
export const Group = ({ title, note, children }: { title?: string; note?: string; children: ReactNode }) => (
  <section className="set-group">
    {title && <h3>{title}</h3>}
    <div className="set-card">{children}</div>
    {note && <p className="set-note">{note}</p>}
  </section>
)

/** Γραμμή με την τιμή της και, δεξιά, ό,τι κάνει. */
export const Row = ({ title, value, children }: { title: string; value?: ReactNode; children?: ReactNode }) => (
  <div className="set-row">
    <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p>{value && <p className="break-words text-mute">{value}</p>}</div>
    {children}
  </div>
)

/** Γραμμή που ανοίγει τη φόρμα της από κάτω. Η φόρμα παίρνει το `close` για όταν τελειώσει. */
export function EditRow({ title, value, action = 'Αλλαγή', done, danger, children }: {
  title: string; value?: ReactNode; action?: string; done?: string; danger?: boolean; children: (close: () => void) => ReactNode
}) {
  const [state, setState] = useState<'closed' | 'open' | 'done'>('closed')
  const open = state === 'open'
  return (
    <div>
      <Row title={title} value={value}>
        <PanelButton aria-expanded={open} aria-label={open ? `Άκυρο: ${title}` : `${action}: ${title}`} className={danger && !open ? '!border-bad text-bad' : ''}
          onClick={() => setState(open ? 'closed' : 'open')}>{open ? 'Άκυρο' : action}</PanelButton>
      </Row>
      {open && <div className="set-form">{children(() => setState('done'))}</div>}
      {state === 'done' && done && <p role="status" className="notice notice-ok mx-4 mb-4">{done}</p>}
    </div>
  )
}

export const Bar = ({ value, max }: { value: number; max: number }) => (
  <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, var(--ink) 14%, transparent)' }}>
    <div className={`h-full rounded-full transition-[width] duration-500 ${value === max ? 'bg-ok' : 'bg-go'}`} style={{ width: `${(100 * value) / max}%` }} />
  </div>
)

/** Δαχτυλίδι προόδου γύρω από ό,τι του δώσουν. share από 0 ως 1. */
export const Ring = ({ share, children }: { share: number; children: ReactNode }) => (
  <div className="ring-box">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" />
      <circle cx="50" cy="50" r="47" pathLength="1" strokeDasharray={`${share} 1`} className={share === 1 ? 'is-full' : 'is-on'} opacity={share ? 1 : 0} />
    </svg>
    {children}
  </div>
)
