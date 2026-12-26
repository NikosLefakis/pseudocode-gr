import { useEffect, useRef, useState } from 'react'
import { plain } from '../library'

export interface PaletteItem { name: string; hint: string; go: () => void }

export function Palette({ items, onClose }: { items: PaletteItem[]; onClose: () => void }) {
  const [query, setQuery]   = useState('')
  const [chosen, setChosen] = useState(0)
  const list = useRef<HTMLUListElement>(null)
  const found = items.filter(item => plain(`${item.name} ${item.hint}`).includes(plain(query.trim())))

  useEffect(() => { list.current?.children[chosen]?.scrollIntoView({ block: 'nearest' }) }, [chosen])
  useEffect(() => {
    const before = document.activeElement
    return () => { if (before instanceof HTMLElement) before.focus() }
  }, [])

  const pick = (item?: PaletteItem) => { if (item) { onClose(); item.go() } }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const actions: Record<string, () => void> = {
      Escape: onClose,
      Enter: () => pick(found[chosen]),
      ArrowDown: () => setChosen(i => Math.min(i + 1, found.length - 1)),
      ArrowUp: () => setChosen(i => Math.max(i - 1, 0)),
      Tab: () => {},   // η εστίαση μένει στο πεδίο όσο είναι ανοιχτό το παράθυρο
    }
    if (actions[e.key]) { e.preventDefault(); actions[e.key]() }
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/40" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Βρες αρχείο ή εντολή" onMouseDown={e => e.stopPropagation()}
        className="fade-in mx-auto mt-3 w-[min(560px,calc(100%-24px))] rounded-md border border-mute bg-bar p-2 shadow-xl">
        <input autoFocus role="combobox" aria-expanded="true" aria-controls="palette-list" aria-label="Αναζήτηση"
          aria-activedescendant={found.length ? `palette-${chosen}` : undefined}
          value={query} onChange={e => { setQuery(e.target.value); setChosen(0) }} onKeyDown={onKeyDown}
          autoComplete="off" spellCheck={false} placeholder="π.χ. ψηφία, εκτέλεση, χρώματα"
          className="h-11 w-full rounded border border-rule bg-edit px-3 text-base placeholder:text-mute" />
        <ul id="palette-list" role="listbox" aria-label="Αποτελέσματα" ref={list} className="max-h-[50vh] overflow-y-auto pt-1.5">
          {found.map((item, i) => (
            <li key={`${item.name}/${item.hint}`} id={`palette-${i}`} role="option" aria-selected={i === chosen}
              onClick={() => pick(item)} onMouseMove={() => setChosen(i)}
              className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-4 rounded px-3 ${i === chosen ? 'bg-hover' : ''}`}>
              {item.name}<span className="shrink-0 text-[13px] text-mute">{item.hint}</span>
            </li>
          ))}
        </ul>
        {!found.length && <p className="px-3 py-2.5">Δεν βρέθηκε κάτι. Δοκίμασε άλλη λέξη.</p>}
      </div>
    </div>
  )
}
