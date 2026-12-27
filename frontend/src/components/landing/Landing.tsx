import { useState } from 'react'
import { APP_VERSION, DOWNLOADS } from '../../downloads'
import { PAGES, type InfoPage } from '../../pages'
import type { Profile } from '../../profiles'
import { INITIAL_APPEARANCE, loadAppearance, saveAppearance } from '../../theme'
import type { AuthMode } from '../AuthDialog'
import { Dialog } from '../Dialog'
import { Icon, Logo } from '../icons'
import { PageAnchor } from '../info/InfoScreen'
import { AccountButtons } from './AccountButtons'
import { Entry } from './Entry'
import { PiggyRun } from './PiggyRun'
import type { AccountEntry, Colors } from './Site'
import { Swatches } from './Swatches'

/** Η αρχική σελίδα σε μία οθόνη: ένα πρόγραμμα που τρέχει και οι λήψεις. */
export function Landing({ appearance, onAppearance, go, onEnter, ...account }: Colors & AccountEntry & { go: (page: InfoPage | null) => void; onEnter: (profile: Profile) => void }) {
  const [entering, setEntering] = useState(false)

  // Τα χρώματα της σελίδας περνούν σε όποιον δεν έχει ακόμη δικά του, και στο «Χωρίς προφίλ»
  const enter = (profile: Profile, isNew: boolean) => {
    if (isNew || loadAppearance(profile.id) === INITIAL_APPEARANCE) saveAppearance(appearance, profile.id)
    setEntering(false)      // κλείνει πριν από τη μετάβαση, για να φανεί το πλαίσιο που μεγαλώνει
    onEnter(profile)
  }
  const auth = (mode: AuthMode) => { setEntering(false); account.onAuth(mode, appearance) }   // ο νέος λογαριασμός κρατά αυτά τα χρώματα
  const hasDownload = DOWNLOADS.some(({ url }) => url)   // ως τότε, κύριο κουμπί είναι αυτό που δουλεύει ήδη
  return (
    <div lang="el" className="one-page">
      <header>
        <strong className="brand"><Logo />PseudocodeGR</strong>
        <div className="site-tools">
          <Swatches appearance={appearance} onAppearance={onAppearance} />
          <AccountButtons {...account} onAuth={auth} />
        </div>
      </header>
      <main className="home">
        <div className="intro">
          <h1 className="display">Γράψε ΓΛΩΣΣΑ. Δες τη να τρέχει.</h1>
          <p>Δωρεάν περιβάλλον προγραμματισμού για την ΑΕΠΠ, που σου εξηγεί κάθε λάθος στα ελληνικά.</p>
        </div>
        <PiggyRun light={appearance.base === 'light'} />
        <nav aria-label="Λήψη" className="get">
          {DOWNLOADS.map(({ id, name, detail, url }) => (
            url ? <a key={id} href={url} download data-pig="cheer" className="pill">{Icon.download}<Choice name={name} detail={detail} /></a>
                : <span key={id} className="pill pill-soon"><Choice name={name} detail="Ετοιμάζεται" /></span>
          ))}
          <button type="button" data-dense data-pig="look" onClick={() => setEntering(true)} className={`pill pill-open ${hasDownload ? '' : 'is-main'}`}><Choice name="Άνοιγμα στον browser" detail="Χωρίς εγκατάσταση" />{Icon.chevron}</button>
        </nav>
      </main>
      <footer>
        <p><strong>PseudocodeGR</strong> Έκδοση {APP_VERSION}</p>
        <nav aria-label="Πληροφορίες">{PAGES.map(({ id, name, path }) => <PageAnchor key={id} path={path} go={go}>{name}</PageAnchor>)}</nav>
      </footer>
      {entering && <Dialog title="Καλώς ήρθες" onClose={() => setEntering(false)}><Entry onEnter={enter} onAuth={account.accounts.enabled && !account.accounts.account ? auth : undefined} /></Dialog>}
    </div>
  )
}

const Choice = ({ name, detail }: { name: string; detail: string }) => <span><strong>{name}</strong><small>{detail}</small></span>
