import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Icon } from './icons'
import { IconButton } from './ui'

/** Παράθυρο πάνω από τη σελίδα. Κλείνει με το κουμπί, το Escape ή κλικ έξω από αυτό. */
export function Dialog({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => { dialog.current?.showModal() }, [])
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby={id}
      onMouseDown={e => { if (e.target === dialog.current) dialog.current.close() }}
      className={`${wide ? 'w-[min(960px,calc(100%-24px))]' : 'w-[min(440px,calc(100%-24px))]'} rounded-md border border-mute bg-side p-0 text-ink backdrop:bg-black/50`}>
      <div className="space-y-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={id} className="min-w-0 break-words text-xl font-bold">{title}</h2>
          <IconButton label="Κλείσιμο" onClick={() => dialog.current?.close()}>{Icon.close}</IconButton>
        </div>
        {children}
      </div>
    </dialog>
  )
}
