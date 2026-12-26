import { useState } from 'react'
import { MISTAKES } from '../../landingContent'
import { CodeView } from './CodeView'

export function Mistakes() {
  const [chosen, setChosen] = useState(0)
  const { code, line, message } = MISTAKES[chosen]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
      <div role="group" aria-label="Συνηθισμένα λάθη" className="flex flex-col self-start border-t border-rule">
        {MISTAKES.map(({ title }, i) => (
          <button key={title} type="button" onClick={() => setChosen(i)} aria-pressed={i === chosen}
            className={`display min-h-[60px] border-b border-rule text-left text-[22px] font-bold leading-tight transition-[padding,color] duration-200 sm:min-h-[84px] sm:text-[30px]
              ${i === chosen ? 'pl-5 text-ink shadow-[inset_4px_0_0_var(--bad)]' : 'text-mute hover:pl-2 hover:text-ink'}`}>
            {title}
          </button>
        ))}
      </div>
      <div className="flex flex-col overflow-hidden rounded-lg border border-rule bg-edit">
        <CodeView code={code} problem={{ line, message }} className="flex-1 text-[14px] sm:text-[17px]" />
        <p key={chosen} aria-live="polite" className="rise min-h-[104px] border-t border-rule bg-term px-5 py-4 text-lg">
          <strong className="text-bad">Γραμμή {line}.</strong> {message}
        </p>
      </div>
    </div>
  )
}
