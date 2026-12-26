import { useState } from 'react'
import { useColors } from '../../hooks'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE } from '../../theme'
import { InfoLinks } from '../Chrome'
import { FooterModal, type InfoPage } from '../FooterModal'
import { Logo } from '../icons'
import { Entry } from './Entry'

/** Η πρώτη οθόνη της εφαρμογής υπολογιστή: όποιος την εγκατέστησε θέλει να μπει, όχι να διαβάσει παρουσίαση. */
export function Start({ onEnter }: { onEnter: (profile: Profile) => void }) {
  const [infoPage, setInfoPage] = useState<InfoPage | null>(null)
  useColors(INITIAL_APPEARANCE)
  return (
    <div className="flex min-h-dvh flex-col bg-edit text-base text-ink">
      <main className="rise m-auto w-full max-w-[460px] px-6 py-10">
        <Logo />
        <h1 className="display pb-8 pt-5 text-[40px] font-extrabold leading-[1.05] tracking-[-0.03em]">Γράψε ΓΛΩΣΣΑ</h1>
        <Entry onEnter={onEnter} />
      </main>
      <InfoLinks onOpen={setInfoPage} className="justify-center pb-4" />
      {infoPage && <FooterModal which={infoPage} onClose={() => setInfoPage(null)} onSwitchTo={setInfoPage} />}
    </div>
  )
}
