import type { ReactNode } from 'react'
import { EXERCISE, MISTAKE, PRESETS, type Preset } from '../../landingContent'
import type { Appearance } from '../../theme'
import { Icon } from '../icons'
import { CodeView } from './CodeView'
import { Frame } from './Frame'
import { spreadFrom, useMiddle, useSeen } from './motion'

const ownOf = ({ edit, go }: Preset): Appearance['own'] => ({ ...(edit && { edit }), ...(go && { go }) })

const CHECK = <span className="check shrink-0">{Icon.check}</span>

interface Colors { appearance: Appearance; onAppearance: (appearance: Appearance) => void }

/** Τρία πράγματα που κάνει η εφαρμογή. Σε μεγάλη οθόνη το παράθυρο μένει στη θέση του και αλλάζει σκηνή καθώς διαβάζεις. */
export function Story({ exercises, ...colors }: Colors & { exercises: number }) {
  const chapters: { title: string; text: string; scene: ReactNode }[] = [
    { title: 'Εξηγεί το λάθος στα ελληνικά', text: 'Βλέπεις σε ποια γραμμή είναι, τι φταίει και τι να γράψεις για να το διορθώσεις.', scene: <MistakeScene /> },
    { title: 'Διορθώνει τις ασκήσεις σου αμέσως', text: `Κάθε λύση δοκιμάζεται με διαφορετικές τιμές.${exercises ? ` Οι ${exercises} ασκήσεις ξεκινούν από τα βασικά και φτάνουν ως την ταξινόμηση πίνακα.` : ''}`, scene: <TestsScene /> },
    { title: 'Παίρνει τα χρώματα που σου αρέσουν', text: 'Πάτησε ένα χρώμα και θα αλλάξει όλη η σελίδα. Στην εφαρμογή ορίζεις και δικό σου.', scene: <ColorsScene {...colors} /> },
  ]
  const [current, chapterRef] = useMiddle(chapters.length)
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20">
      <div>
        {chapters.map(({ title, text, scene }, i) => (
          <section key={title} ref={chapterRef(i)} data-current={i === current} className="chapter flex flex-col justify-center py-12 lg:min-h-screen lg:py-0">
            <h2 className="display text-balance text-[clamp(34px,4.4vw,60px)] leading-[1.04]">{title}</h2>
            <p className="max-w-[36ch] pt-5 text-lg text-mute sm:text-xl">{text}</p>
            <div className="pt-8 lg:hidden"><OnSight>{scene}</OnSight></div>
          </section>
        ))}
      </div>
      <div className="hidden lg:block">
        <div className="sticky top-0 grid h-screen items-center">
          {chapters.map(({ title, scene }, i) => (
            <div key={title} className={`slide col-start-1 row-start-1 ${i === current ? 'scene-on' : i < current ? 'scene-off slide-past' : 'scene-off slide-next'}`}>{scene}</div>
          ))}
        </div>
      </div>
    </div>
  )
}

function OnSight({ children }: { children: ReactNode }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.4)
  return <div ref={ref} className={seen ? 'scene-on' : 'scene-off'}>{children}</div>
}

const MistakeScene = () => (
  <Frame file="Ταμείο.gls">
    <CodeView code={MISTAKE.code} wrong={MISTAKE.line} className="text-[14px] sm:text-[18px] lg:py-7" />
    <p className="wipe-late border-t border-rule bg-side px-5 py-5 text-[17px] sm:px-7 sm:text-xl">
      <strong className="text-bad">Γραμμή {MISTAKE.line}.</strong> {MISTAKE.message}
    </p>
  </Frame>
)

const TestsScene = () => (
  <Frame file={EXERCISE.title}>
    <table className="w-full text-left text-[14px] sm:text-lg">
      <thead className="text-mute"><tr>{['Βαθμός', 'Βγήκε', 'Έλεγχος'].map(name => <th key={name} scope="col" className="px-3 pb-3 pt-5 first:pl-5 font-medium sm:px-7">{name}</th>)}</tr></thead>
      <tbody>
        {EXERCISE.tests.map(([input, output], i) => (
          <tr key={input} className="border-t border-rule">
            <td className="px-3 py-3.5 first:pl-5 font-mono sm:px-7">{input}</td>
            <td className="px-3 py-3.5 first:pl-5 font-mono sm:px-7">{output}</td>
            <td className="px-3 py-3.5 first:pl-5 font-semibold text-ok sm:px-7"><span className="tick inline-flex items-center gap-2" style={{ animationDelay: `${250 + i * 140}ms` }}>{CHECK}Σωστό</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  </Frame>
)

const ColorsScene = ({ appearance, onAppearance }: Colors) => (
  <div role="group" aria-label="Χρώματα" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
    {PRESETS.map(preset => {
      const own = ownOf(preset), [ground, accent] = preset.swatch
      const chosen = appearance.base === preset.base && appearance.own.edit === own.edit && appearance.own.go === own.go
      return (
        <button key={preset.name} type="button" aria-pressed={chosen}
          onClick={event => spreadFrom(event.currentTarget, () => onAppearance({ ...appearance, base: preset.base, own }))}
          className="swatch group text-left font-semibold">
          <span className="swatch-face relative block aspect-[4/3] overflow-hidden rounded-xl border border-rule" style={{ background: ground }}>
            <span className="swatch-accent absolute inset-x-0 bottom-0 h-1/3" style={{ background: accent }} />
          </span>
          <span className="flex min-h-[40px] items-center gap-2">{preset.name}{chosen && CHECK}</span>
        </button>
      )
    })}
  </div>
)
