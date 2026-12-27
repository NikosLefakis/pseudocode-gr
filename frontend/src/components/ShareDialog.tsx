import { useEffect, useState } from 'react'
import { SITE } from '../config'
import { shareLink } from '../share'
import { Dialog } from './Dialog'
import { PanelButton } from './ui'

export function ShareDialog({ title, code, onClose }: { title: string; code: string; onClose: () => void }) {
  const [link, setLink]     = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    shareLink(SITE, { title, code }).then(setLink, e => setNotice(e instanceof Error ? e.message : 'Ο σύνδεσμος δεν φτιάχτηκε.'))
  }, [title, code])

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setNotice('Αντιγράφηκε') }
    catch { setNotice('Δεν αντιγράφηκε. Διάλεξε τον σύνδεσμο και αντίγραψέ τον.') }
  }
  return (
    <Dialog title="Κοινοποίηση με σύνδεσμο" onClose={onClose}>
      <p>Όποιος ανοίξει τον σύνδεσμο παίρνει ένα αντίγραφο του «{title}», όπως είναι τώρα. Ο κώδικας βρίσκεται μέσα στον σύνδεσμο και δεν αποθηκεύεται σε διακομιστή.</p>
      {link && (
        <div className="flex gap-2">
          <input readOnly value={link} aria-label="Σύνδεσμος" onFocus={e => e.target.select()}
            className="h-10 min-w-0 flex-1 rounded border border-mute bg-edit px-2.5 font-mono text-[14px]" />
          <PanelButton onClick={copy}>Αντιγραφή</PanelButton>
        </div>
      )}
      <p role="status" className="text-mute">{notice}</p>
    </Dialog>
  )
}
