import { useState } from 'react'
import { DOWNLOADS, visitorSystem, type System } from '../../downloads'
import { useColors, type Library } from '../../hooks'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE, saveAppearance } from '../../theme'
import { InfoLinks } from '../Chrome'
import { Dialog } from '../Dialog'
import { FooterModal, type InfoPage } from '../FooterModal'
import { Icon, Logo } from '../icons'
import { Entry } from './Entry'
import { Features } from './Features'
import { Pig } from './Pig'
import { PiggyRun } from './PiggyRun'

const WRAP = 'mx-auto w-full max-w-[1200px] px-5 sm:px-8'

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
    <button type="button" onClick={() => setEntering(true)} className="big-button border-2 border-current">Άνοιξέ το στον browser</button>
  )
  return (
    <div lang="el" className="min-h-dvh overflow-x-clip bg-edit text-base leading-normal text-ink transition-colors duration-300">
      <header className={`${WRAP} flex min-h-[76px] items-center justify-between gap-3`}>
        <strong className="flex items-center gap-2.5 text-base sm:gap-3 sm:text-lg"><Logo />pseudocode.gr</strong>
        <a href="#lipsi" className="flex min-h-[44px] items-center whitespace-nowrap font-bold text-kw underline decoration-2 underline-offset-8">Κατέβασέ το</a>
      </header>
      <main>
        <div className={`${WRAP} grid grid-cols-[minmax(0,1fr)] items-center gap-10 pb-16 pt-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:pb-24 lg:pt-2`}>
          <div className="rise">
            <h1 className="display text-[clamp(40px,12.4vw,84px)] font-bold leading-[.95] lg:text-[clamp(56px,5.8vw,84px)]">
              <span className="block whitespace-nowrap">Γράψε ΓΛΩΣΣΑ</span> και δες την <span className="whitespace-nowrap">να τρέχει</span>
            </h1>
            <p className="max-w-[34ch] pt-6 text-xl text-mute sm:text-2xl">Για την ΑΕΠΠ της Γ΄ Λυκείου. Βλέπεις τι κάνει κάθε εντολή, μία μία.</p>
            <div className="flex flex-wrap gap-3 pt-8">
              <DownloadButton />{openInBrowser}
            </div>
          </div>
          <PiggyRun />
        </div>

        <div className={WRAP}>
          <Features exercises={library.files.filter(f => f.kind === 'exercise').length} appearance={appearance} onAppearance={setAppearance} />
        </div>

        <section id="lipsi" aria-labelledby="lipsi-title" className="mt-48 bg-go text-on-go sm:mt-56">
          <div className={`${WRAP} relative pb-16 pt-14 lg:pb-20 lg:pt-20`}>
            <Pig amount={100} happy className="absolute bottom-full right-6 -mb-4 w-[190px] sm:right-16 sm:w-[250px]" />
            <h2 id="lipsi-title" className="display text-[clamp(44px,7vw,92px)] font-bold leading-[.95]">Πάρ’ το στον υπολογιστή σου</h2>
            <p className="max-w-[46ch] pt-5 text-xl sm:text-2xl">Είναι δωρεάν, δεν ζητά λογαριασμό και δουλεύει χωρίς ίντερνετ.</p>
            <ul className="flex flex-wrap gap-3 pt-9">
              {DOWNLOADS.map(system => <li key={system.id}><DownloadLink system={system} /></li>)}
            </ul>
            <p className="max-w-[62ch] pt-6">
              Στο Mac, την πρώτη φορά, επίτρεψε το άνοιγμα από τις Ρυθμίσεις, στο «Απόρρητο και ασφάλεια». Από κινητό ή tablet, άνοιξέ το στον browser.
            </p>
            <div className="pt-6">{openInBrowser}</div>
          </div>
        </section>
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

const DownloadLink = ({ system: { name, detail, url } }: { system: System }) => {
  const text = <span className="text-left leading-tight"><span className="block">{name}</span><span className="block text-sm font-medium">{url ? detail : 'Ετοιμάζεται'}</span></span>
  return url
    ? <a href={url} download className="big-button min-w-[210px] bg-on-go text-go">{Icon.download}{text}</a>
    : <span className="flex min-h-[64px] min-w-[170px] items-center rounded-[18px] border-2 border-dashed border-current px-6 text-lg font-bold">{text}</span>
}
