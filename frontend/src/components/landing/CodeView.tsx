import { CodeText } from '../CodeText'

/** Κώδικας μόνο για ανάγνωση: η τρέχουσα γραμμή, η γραμμή με λάθος και ο δρομέας. */
export function CodeView({ code, line = 0, wrong = 0, caret }: { code: string; line?: number; wrong?: number; caret?: { line: number; column: number } }) {
  return (
    <ol className="code-view font-mono">
      {line > 0 && <li aria-hidden="true" className="now-bar" style={{ transform: `translateY(calc(${line - 1} * var(--line)))` }} />}
      {code.split('\n').map((text, i) => {
        const here = caret?.line === i + 1 ? caret.column : undefined
        return (
          <li key={i} data-line={i + 1} className={`code-line ${wrong === i + 1 ? 'is-wrong' : ''}`}>
            <CodeText text={text.slice(0, here)} />{here !== undefined && <><i className="caret" /><CodeText text={text.slice(here)} /></>}
          </li>
        )
      })}
    </ol>
  )
}
