import { useEffect, useRef } from 'react'
import type { GlossaFile } from '../library'
import { Icon } from './icons'
import { IconButton } from './ui'

export function FileTabs({ files, active, onOpen, onClose }: {
  files: GlossaFile[]; active: string; onOpen: (id: string) => void; onClose: (id: string) => void
}) {
  const activeTab = useRef<HTMLDivElement>(null)
  useEffect(() => { activeTab.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [active, files.length])
  return (
    <div role="group" aria-label="Ανοιχτά αρχεία" className="flex shrink-0 overflow-x-auto border-b border-rule bg-side">
      {files.map(({ id, title, fileName }) => {
        const isActive = id === active
        return (
          <div key={id} ref={isActive ? activeTab : undefined} className={`flex shrink-0 items-center border-b-2 border-r border-r-rule pr-1 ${isActive ? 'border-b-kw bg-edit' : 'border-b-transparent'}`}>
            <button type="button" onClick={() => onOpen(id)} aria-pressed={isActive} title={title}
              className={`min-h-[40px] whitespace-nowrap pl-4 pr-1 ${isActive ? 'font-semibold' : 'text-mute hover:text-ink'}`}>{fileName}</button>
            <IconButton label={`Κλείσιμο: ${title}`} onClick={() => onClose(id)}>{Icon.close}</IconButton>
          </div>
        )
      })}
    </div>
  )
}

export const FilePath = ({ file, notice, saved, onIndent, onUpper, onCopy, onReset }: {
  file: GlossaFile; notice: string; saved: boolean; onIndent: () => void; onUpper: () => void; onCopy: () => void; onReset: () => void
}) => (
  <div className="flex shrink-0 items-center bg-edit pl-5 pr-2 text-[13px] text-mute">
    <p className="min-w-0 flex-1 truncate">{file.category} / {file.kind !== 'own' && `${file.title} / `}{file.fileName}</p>
    <span role="status" className={`shrink-0 px-2 ${saved ? '' : 'font-semibold text-bad'}`}>
      {notice || (saved ? 'Αποθηκευμένο' : 'Δεν αποθηκεύεται')}
    </span>
    <IconButton label="Αυτόματη στοίχιση" onClick={onIndent}>{Icon.indent}</IconButton>
    <IconButton label="Εντολές με κεφαλαία" onClick={onUpper}>{Icon.upper}</IconButton>
    <IconButton label="Αντιγραφή κώδικα" onClick={onCopy}>{Icon.copy}</IconButton>
    <IconButton label={file.kind === 'own' ? 'Καθαρισμός κώδικα' : 'Επαναφορά αρχικού κώδικα'} onClick={onReset}>{Icon.reset}</IconButton>
  </div>
)
