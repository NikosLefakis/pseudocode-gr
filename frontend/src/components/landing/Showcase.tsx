import { useEffect, useState } from 'react'
import { SCENES } from '../../demo'
import { AppWindow } from './AppWindow'
import { reducedMotion, useOnScreen } from './motion'

const lastOf = (scene: number) => SCENES[scene].moments.length - 1

/** Τρεις αληθινές χρήσεις της εφαρμογής. Παίζουν μία φορά η καθεμία, μέχρι να διαλέξει ο επισκέπτης. */
export function Showcase() {
  const [ref, visible] = useOnScreen<HTMLElement>(0.25)
  const [still] = useState(reducedMotion)
  const [scene, setScene] = useState(0)
  const [at, setAt] = useState(() => (still ? lastOf(0) : 0))
  const [playing, setPlaying] = useState(!still)
  const [tour, setTour] = useState(true)            // περνά μόνη της στην επόμενη σκηνή
  const ended = at === lastOf(scene)
  const moment = SCENES[scene].moments[at]

  useEffect(() => {
    if (!playing || !visible) return
    const timer = setTimeout(() => {
      if (!ended) setAt(at + 1)
      else if (tour && scene < SCENES.length - 1) { setScene(scene + 1); setAt(0) }
      else setPlaying(false)
    }, moment.ms)
    return () => clearTimeout(timer)
  }, [playing, visible, ended, tour, scene, at, moment])

  const choose = (next: number) => {
    setTour(false)
    setScene(next)
    setAt(still ? lastOf(next) : 0)
    setPlaying(!still)
  }
  const toggle = () => {
    if (!playing && ended) setAt(0)
    setPlaying(!playing)
  }
  return (
    <section ref={ref} aria-label="Η εφαρμογή σε χρήση">
      <div className="scenes">
        {SCENES.map(({ id, name }, i) => <button key={id} type="button" data-dense aria-pressed={i === scene} onClick={() => choose(i)}>{name}</button>)}
        <button type="button" data-dense className="scenes-play" onClick={toggle}>{playing ? 'Παύση' : ended ? 'Ξανά' : 'Συνέχεια'}</button>
      </div>
      <AppWindow scene={SCENES[scene]} moment={moment} />
    </section>
  )
}
