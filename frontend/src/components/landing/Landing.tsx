import { useState, type ReactNode } from 'react'
import { DOWNLOADS, visitorSystem, type System } from '../../downloads'
import { useColors, type Library } from '../../hooks'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE, saveAppearance } from '../../theme'
import { InfoLinks } from '../Chrome'
import { Dialog } from '../Dialog'
import { FooterModal, type InfoPage } from '../FooterModal'
import { Icon, Logo } from '../icons'
import { Entry } from './Entry'
import { Pig } from './Pig'
import { PiggyRun } from './PiggyRun'
import { Story } from './Story'
import { useSeen } from './motion'

const WRAP = 'mx-auto w-full max-w-[1360px] px-5 sm:px-10'

export function Landing({ library, onEnter }: { library: Library; onEnter: (profile: Profile) => void }) {
  const [appearance, setAppearance] = useState(INITIAL_APPEARANCE)
  const [infoPage, setInfoPage]     = useState<InfoPage | null>(null)
  const [entering, setEntering]     = useState(false)
  useColors(appearance)

  // Τα χρώματα που διάλεξε εδώ τα βρίσκει στο νέο του προφίλ· ένα παλιό προφίλ κρατά τα δικά του
  const enter = (profile: Profile, isNew: boolean) => {
    if (isNew) saveAppearance(appearance, profile.id)
    onEnter(profile)
  }
  const openInBrowser = (
    <button type="button" onClick={() => setEntering(true)} className="big-button border border-current">Άνοιξέ το στον browser</button>
  )
  return (
    <div lang="el" className="min-h-dvh overflow-x-clip bg-edit text-base leading-normal text-ink">
      <header className={`${WRAP} flex min-h-[80px] items-center justify-between gap-3`}>
        <strong className="flex items-center gap-2.5 text-base sm:gap-3 sm:text-lg"><Logo />pseudocode.gr</strong>
        <a href="#lipsi" className="flex min-h-[44px] items-center rounded-lg bg-ink px-5 font-bold text-edit">Κατέβασμα</a>
      </header>
      <main>
        <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-8 pb-10 pt-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:items-end lg:pb-14 lg:pt-12`}>
          <h1 className="display text-[clamp(44px,12.2vw,108px)] leading-[.98] lg:text-[clamp(64px,7.4vw,108px)]">
            {['Δες τον', 'κώδικά σου', 'να τρέχει'].map((text, i) => (
              <span key={text} className="line"><span style={{ animationDelay: `${i * 90}ms` }}>{text}</span></span>
            ))}
          </h1>
          <div className="rise">
            <p className="max-w-[38ch] text-lg text-mute sm:text-xl">Η ΓΛΩΣΣΑ της ΑΕΠΠ, εντολή προς εντολή. Βλέπεις ποια γραμμή εκτελείται και πώς αλλάζει κάθε μεταβλητή.</p>
            <div className="flex flex-wrap gap-3 pt-7"><DownloadButton />{openInBrowser}</div>
          </div>
        </div>
        <div className={`${WRAP} window-in`}><PiggyRun /></div>

        <div className={`${WRAP} pt-20 lg:pt-10`}>
          <Story exercises={library.files.filter(f => f.kind === 'exercise').length} appearance={appearance} onAppearance={setAppearance} />
        </div>

        <Download>{openInBrowser}</Download>
      </main>
      <footer className="bg-bar py-4"><InfoLinks onOpen={setInfoPage} className={`${WRAP} flex-wrap !px-3 sm:!px-6`} /></footer>
      {entering && <Dialog title="Καλώς ήρθες" onClose={() => setEntering(false)}><Entry onEnter={enter} /></Dialog>}
      {infoPage && <FooterModal which={infoPage} onClose={() => setInfoPage(null)} onSwitchTo={setInfoPage} />}
    </div>
  )
}

/** Στην πρώτη οθόνη μόνο το πακέτο που τρέχει στον υπολογιστή του επισκέπτη, αν υπάρχει. */
function DownloadButton() {
  const system = DOWNLOADS.find(({ id }) => id === visitorSystem())
  return system?.url ? <a href={system.url} download className="big-button bg-go text-on-go">{Icon.download}Κατέβασέ το για {system.name}</a> : null
}

function Download({ children }: { children: ReactNode }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.5)
  return (
    <section id="lipsi" aria-labelledby="lipsi-title" className="mt-20 bg-go text-on-go lg:mt-0">
      <div className={`${WRAP} py-16 lg:py-24`}>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-2">
          <h2 id="lipsi-title" className="display text-[clamp(44px,9.4vw,128px)] leading-[.98]">Κατέβασέ το<br />δωρεάν</h2>
          <div ref={ref} className="w-[200px] sm:w-[280px]"><Pig amount={seen ? 100 : 0} happy={seen} /></div>
        </div>
        <ul className="mt-10 border-t border-current">
          {DOWNLOADS.map(system => <li key={system.id} className="border-b border-current"><DownloadRow system={system} /></li>)}
        </ul>
        <div className="grid gap-8 pt-10 text-lg lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
          <p className="max-w-[62ch]">
            Δουλεύει χωρίς ίντερνετ και χωρίς λογαριασμό. Στο πρώτο άνοιγμα ο υπολογιστής θα σε προειδοποιήσει, γιατί η εφαρμογή δεν έχει ακόμα ψηφιακή υπογραφή.
            Στο Mac, επίτρεψέ την από τις Ρυθμίσεις, στο «Απόρρητο και ασφάλεια».
          </p>
          {children}
        </div>
      </div>
    </section>
  )
}

const DownloadRow = ({ system: { name, detail, url } }: { system: System }) => {
  const text = <><span className="display text-[clamp(30px,4.6vw,60px)] leading-none">{name}</span><span className="ml-auto text-right text-base sm:text-xl">{url ? detail : 'Ετοιμάζεται'}</span></>
  const row = 'flex min-h-[92px] items-center justify-between gap-5 py-5 sm:min-h-[124px]'
  return url ? <a href={url} download className={`download-row ${row}`}>{text}<span className="download-arrow">{Icon.download}</span></a> : <div className={row}>{text}</div>
}
