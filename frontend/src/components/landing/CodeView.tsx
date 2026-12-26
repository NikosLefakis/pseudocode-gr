import type { Problem } from '../CodeEditor'

const TOKEN = /('[^']*'|<-|\d+(?:\.\d+)?|[Α-Ω_]{3,}|ΑΝ)/
const color = (token: string) =>
  token.startsWith("'") ? 'text-str'
  : token === '<-' ? 'font-semibold text-op'
  : /^\d/.test(token) ? 'text-num'
  : /^([Α-Ω_]{3,}|ΑΝ)$/.test(token) ? 'font-semibold text-kw' : ''

export const Tokens = ({ text }: { text: string }) => (
  <>{text.split(TOKEN).map((token, i) => <span key={i} className={color(token)}>{token}</span>)}</>
)

/** Κώδικας μόνο για ανάγνωση, με την τρέχουσα γραμμή ή ένα λάθος σημειωμένα. */
export function CodeView({ code, line = 0, problem, className = '' }: {
  code: string; line?: number; problem?: Problem; className?: string
}) {
  return (
    <ol className={`code-view relative overflow-x-auto py-4 font-mono ${className}`}>
      {line > 0 && <li aria-hidden="true" className="now-bar" style={{ transform: `translateY(calc(${line - 1} * var(--line)))` }} />}
      {code.split('\n').map((text, i) => {
        const wrong = problem?.line === i + 1
        return (
          <li key={i} aria-current={line === i + 1 ? 'step' : undefined} className="relative flex pr-4">
            <span aria-hidden="true" className={`w-12 shrink-0 pr-4 text-right ${wrong ? 'font-semibold text-bad' : 'text-mute'}`}>{i + 1}</span>
            <span className="whitespace-pre">{text.slice(0, text.length - text.trimStart().length)}</span>
            <span className={`whitespace-pre ${wrong ? 'underline decoration-bad decoration-wavy decoration-1 underline-offset-[5px]' : ''}`}>
              <Tokens text={text.trimStart()} />
            </span>
          </li>
        )
      })}
    </ol>
  )
}
