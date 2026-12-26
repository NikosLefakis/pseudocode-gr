import { useState, type ReactNode } from 'react'
import { useColors, type Library } from '../../hooks'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE, saveAppearance } from '../../theme'
import { InfoLinks } from '../Chrome'
import { FooterModal, type InfoPage } from '../FooterModal'
import { Logo } from '../icons'
import { ArrayRun } from './ArrayRun'
import { ColorStrips } from './ColorStrips'
import { Entry } from './Entry'
import { Exercises } from './Exercises'
import { HeroRun } from './HeroRun'
import { Mistakes } from './Mistakes'

const WRAP = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8'
const LINKS = [['lathi', 'Λάθη'], ['pinakes', 'Πίνακες'], ['xromata', 'Χρώματα'], ['askiseis', 'Ασκήσεις']]

export function Landing({ library, onEnter }: {
  library: Library; onEnter: (profile: Profile, fileId?: string) => void
}) {
  const [appearance, setAppearance] = useState(INITIAL_APPEARANCE)
  const [infoPage, setInfoPage]     = useState<InfoPage | null>(null)
  useColors(appearance)

  // Τα χρώματα που διάλεξε εδώ τα βρίσκει στο νέο του προφίλ· ένα παλιό προφίλ κρατά τα δικά του
  const enter = (profile: Profile, isNew: boolean, fileId?: string) => {
    if (isNew) saveAppearance(appearance, profile.id)
    onEnter(profile, fileId)
  }
  const count = library.files.filter(f => f.kind === 'exercise').length
  return (
    <div lang="el" className="min-h-dvh bg-edit text-base leading-normal text-ink">
      <header className={`${WRAP} flex min-h-[72px] items-center gap-3`}>
        <Logo /><strong className="text-lg">pseudocode.gr</strong>
        <nav aria-label="Ενότητες" className="ml-auto hidden gap-1 md:flex">
          {LINKS.map(([id, name]) => (
            <a key={id} href={`#${id}`} className="flex min-h-[44px] items-center px-3 font-semibold text-mute underline-offset-8 hover:text-ink hover:underline">{name}</a>
          ))}
        </nav>
      </header>
      <main>
        <div className={`${WRAP} pb-16 pt-4 lg:pb-20 lg:pt-8`}>
          <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-8 pb-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
            <div className="rise lg:self-start">
              <h1 className="display text-[33px] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-[60px] lg:text-[clamp(46px,4.7vw,68px)]">
                <span className="block">Η ΓΛΩΣΣΑ της ΑΕΠΠ,</span> <span className="block">μία εντολή τη φορά</span>
              </h1>
              <p className="max-w-[52ch] pt-5 text-lg text-mute lg:text-xl">
                Γράψε το πρόγραμμά σου, τρέξε το στον browser και δες πώς αλλάζει κάθε μεταβλητή. Δωρεάν, για τη Γ΄ Λυκείου.
              </p>
            </div>
            <div className="rise [animation-delay:90ms]"><Entry onEnter={enter} /></div>
          </div>
          <div className="rise [animation-delay:180ms]"><HeroRun /></div>
        </div>

        <Section id="lathi" title="Βλέπεις το λάθος στη γραμμή που έγινε" className="border-t border-rule bg-side"
          text="Το μήνυμα είναι στα ελληνικά. Διάλεξε ένα λάθος που κάνουν πολλοί."><Mistakes /></Section>
        <Section id="pinakes" title="Οι πίνακες γεμίζουν μπροστά σου" className="bg-go text-on-go"
          text="Ένα άθροισμα κατά γραμμές. Κάθε κελί φωτίζεται τη στιγμή που το διαβάζει το πρόγραμμα."><ArrayRun /></Section>
        <Section id="xromata" title="Βάλε τα χρώματα που θέλεις"
          text="Διάλεξε μια λωρίδα και αλλάζει όλη η σελίδα. Το νέο σου προφίλ θα ξεκινήσει με αυτά."><ColorStrips appearance={appearance} onChange={setAppearance} /></Section>
        <Section id="askiseis" title={`${count || 'Οι'} ασκήσεις, με έλεγχο λύσης`} className="border-t border-rule"
          text="Διάλεξε από πού θα ξεκινήσεις. Η λύση σου τρέχει με διαφορετικά δεδομένα και βλέπεις ποια τεστ πέρασε."><Exercises library={library} onEnter={enter} /></Section>
      </main>
      <footer className="border-t border-rule bg-bar py-4">
        <InfoLinks onOpen={setInfoPage} className={`${WRAP} flex-wrap !px-3 sm:!px-6`} />
      </footer>
      {infoPage && <FooterModal which={infoPage} onClose={() => setInfoPage(null)} onSwitchTo={setInfoPage} />}
    </div>
  )
}

const Section = ({ id, title, text, className = '', children }: {
  id: string; title: string; text: string; className?: string; children: ReactNode
}) => (
  <section id={id} aria-labelledby={`${id}-title`} className={`flex flex-col justify-center py-16 lg:min-h-[min(100dvh,920px)] ${className}`}>
    <div className={WRAP}>
      <h2 id={`${id}-title`} className="display text-balance text-[clamp(30px,4.2vw,56px)] font-extrabold leading-[1.05] tracking-[-0.025em]">{title}</h2>
      <p className={`max-w-[58ch] pb-8 pt-4 text-lg ${className.includes('bg-go') ? '' : 'text-mute'}`}>{text}</p>
      {children}
    </div>
  </section>
)
