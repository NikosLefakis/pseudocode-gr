import type { CSSProperties } from 'react'
import { CodeText } from '../CodeText'

/** Κώδικας μόνο για ανάγνωση, με αριθμούς γραμμών και σημάδι στην τρέχουσα. */
export function CodeView({ code, line }: { code: string; line: number }) {
  return (
    <ol className="code-view font-mono">
      <li aria-hidden="true" className="now-bar" style={{ transform: `translateY(calc(${Math.max(line, 1) - 1} * var(--line)))`, opacity: line ? 1 : 0 }} />
      {code.split('\n').map((text, i) => (
        <li key={i} aria-current={line === i + 1 ? 'step' : undefined} data-line={i + 1} className="code-line" style={{ '--i': i } as CSSProperties}><CodeText text={text} /></li>
      ))}
    </ol>
  )
}
