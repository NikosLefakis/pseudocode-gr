import { useState } from 'react'
import { DOWNLOADS } from '../../downloads'
import { PAGES, type InfoPage } from '../../pages'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE, loadAppearance, saveAppearance } from '../../theme'
import type { AuthMode } from '../AuthDialog'
import { Dialog } from '../Dialog'
import { Icon, Logo } from '../icons'
import { PageAnchor } from '../info/InfoScreen'
import { AccountButtons } from './AccountButtons'
import { Entry } from './Entry'
import { Showcase } from './Showcase'
import type { AccountEntry, Colors } from './Site'
import { Swatches } from './Swatches'

/** Η αρχική σελίδα: τι είναι, οι λήψεις και η ίδια η εφαρμογή σε χρήση. */
export function Landing({ appearance, onAppearance, go, onEnter, ...account }: Colors & AccountEntry & { go: (page: InfoPage | null) => void; onEnter: (profile: Profile) => void }) {
  const [entering, setEntering] = useState(false)

  // Τα χρώματα της σελίδας περνούν σε όποιον δεν έχει ακόμη δικά του, και στο «Χωρίς προφίλ»
  const enter = (profile: Profile, isNew: boolean) => {
    if (isNew || loadAppearance(profile.id) === INITIAL_APPEARANCE) saveAppearance(appearance, profile.id)
    onEnter(profile)
  }
  const auth = (mode: AuthMode) => { setEntering(false); account.onAuth(mode, appearance) }   // ο νέος λογαριασμός κρατά αυτά τα χρώματα
  const hasDownload = DOWNLOADS.some(({ url }) => url)   // ως τότε, κύριο κουμπί είναι αυτό που δουλεύει ήδη
  return (
    <div lang="el" className="one-page">
      <header>
        <strong className="brand"><Logo />pseudocode.gr</strong>
        <div className="site-tools">
          <Swatches appearance={appearance} onAppearance={onAppearance} />
          <AccountButtons {...account} onAuth={auth} />
        </div>
      </header>
      <main className="home">
        <h1 className="display">Γράψε και τρέξε ΓΛΩΣΣΑ στον υπολογιστή σου</h1>
        <p className="home-lead">Δωρεάν για την ΑΕΠΠ της Γ΄ Λυκείου. Όταν ένα πρόγραμμα δεν τρέχει, σου λέει στα ελληνικά ποια γραμμή φταίει και τι να αλλάξεις.</p>
        <nav aria-label="Λήψη" className="get">
          {DOWNLOADS.map(({ id, name, url }) => (
            url ? <a key={id} href={url} download className="pill">{Icon.download}Λήψη για {name}</a>
                : <span key={id} className="pill pill-soon">{name}: ετοιμάζεται</span>
          ))}
          <button type="button" data-dense onClick={() => setEntering(true)} className={`pill pill-open ${hasDownload ? '' : 'is-main'}`}>Άνοιγμα στον browser</button>
          <p className="get-note">{DOWNLOADS.map(({ name, detail }) => `${name}: ${detail}`).join('. ')}. Στον υπολογιστή δουλεύει και χωρίς ίντερνετ.</p>
        </nav>
        <Showcase />
      </main>
      <footer>{PAGES.map(({ id, name, path }) => <PageAnchor key={id} path={path} go={go}>{name}</PageAnchor>)}</footer>
      {entering && <Dialog title="Καλώς ήρθες" onClose={() => setEntering(false)}><Entry onEnter={enter} onAuth={account.accounts.enabled && !account.accounts.account ? auth : undefined} /></Dialog>}
    </div>
  )
}
