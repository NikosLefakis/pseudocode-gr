import { Fragment } from 'react'
import { toggleLine, type CodeEditorProps } from './CodeEditor'
import { CodeText } from './CodeText'

const PLACEHOLDER = 'ΠΡΟΓΡΑΜΜΑ Ονομα\nΜΕΤΑΒΛΗΤΕΣ\n  ΑΚΕΡΑΙΕΣ: x\nΑΡΧΗ\n  ΔΙΑΒΑΣΕ x\n  ΓΡΑΨΕ x\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ'

// Ίδια γραμματοσειρά, περιθώρια και αναδίπλωση στα δύο στρώματα, αλλιώς τα χρώματα δεν πέφτουν πάνω στα γράμματα
const LAYER = 'm-0 whitespace-pre-wrap break-words border-0 px-4 py-3 font-mono leading-relaxed'

/** Ο Monaco δεν δουλεύει καλά με το πληκτρολόγιο του κινητού: εδώ γράφεις σε απλό πεδίο με διάφανα γράμματα,
 *  πάνω από τον ίδιο κώδικα με χρώματα. Σε παύση βλέπεις τις γραμμές με την τρέχουσα τονισμένη. */
export function PhoneEditor({ code, readOnly, breakpoints, pausedLine, fontSize, onChange, onBreakpoints }: CodeEditorProps) {
  if (!pausedLine) return (
    <div className="h-full overflow-y-auto bg-edit" style={{ fontSize: Math.max(16, fontSize) /* κάτω από 16px το iOS μεγεθύνει τη σελίδα */ }}>
      <div className="relative min-h-full">
        <pre aria-hidden="true" className={LAYER}>
          {code.split('\n').map((text, i) => <Fragment key={i}><CodeText text={text} />{'\n'}</Fragment>)}
        </pre>
        <textarea value={code} readOnly={readOnly} onChange={e => onChange(e.target.value)}
          spellCheck={false} autoCapitalize="none" autoCorrect="off" autoComplete="off"
          className={`phone-code absolute inset-0 h-full w-full resize-none overflow-hidden bg-transparent text-transparent outline-none placeholder:text-mute ${LAYER}`}
          placeholder={PLACEHOLDER} aria-label="Επεξεργαστής κώδικα ΓΛΩΣΣΑ" />
      </div>
    </div>
  )
  return (
    <ol className="h-full overflow-auto bg-edit py-2 font-mono" style={{ fontSize }} aria-label="Κώδικας σε παύση">
      {code.split('\n').map((text, i) => {
        const line = i + 1, now = line === pausedLine, stops = breakpoints.includes(line)
        return (
          <li key={line} className={`flex min-w-max items-center ${now ? 'bg-now' : ''}`} aria-current={now ? 'step' : undefined}
            ref={now ? element => element?.scrollIntoView({ block: 'nearest' }) : undefined}>
            <button type="button" data-dense onClick={() => onBreakpoints(toggleLine(breakpoints, line))} aria-pressed={stops}
              aria-label={`Σημείο διακοπής στη γραμμή ${line}`}
              className="flex min-h-[32px] w-14 shrink-0 items-center justify-between px-2 text-[13px] text-mute">
              <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${stops ? 'bg-bad' : ''}`} />{line}
            </button>
            <span className="whitespace-pre pr-4"><CodeText text={text} /></span>
          </li>
        )
      })}
    </ol>
  )
}
