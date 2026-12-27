import { useState } from 'react'
import { bringAccount, flushWork, forgetAccount, loadSynced, logOut, type AccountState } from './account'
import { useAccount, useResetToken } from './accountHooks'
import { AuthDialog, ResetDialog, type AuthMode } from './components/AuthDialog'
import { growInto } from './components/landing/motion'
import { Site } from './components/landing/Site'
import { Start } from './components/landing/Start'
import { SharedDialog } from './components/SharedDialog'
import { IS_DESKTOP } from './config'
import { useLibrary, usePage, useShared } from './hooks'
import { Ide } from './Ide'
import { accountProfile, deleteProfile, GUEST, isAccount, isGuest, loadActiveProfile, removeData, saveActiveProfile, type Profile } from './profiles'
import { addProgram, suggestTitle } from './programs'
import type { Shared } from './share'
import { INITIAL_APPEARANCE, loadAppearance, type Appearance } from './theme'
import { loadWorkspace, openFile, saveWorkspace } from './workspace'

/** Site ή περιβάλλον εργασίας, ανάλογα με τη διεύθυνση και το αν μπήκε κάποιος. */
export default function App() {
  const library = useLibrary()
  const [page, go] = usePage()
  const [profile, setProfile] = useState(loadActiveProfile)

  const [shared, forgetShared] = useShared()
  const [visit, setVisit] = useState(0)

  const enter = (next: Profile | null, fileId?: string) => {
    if (next && fileId) saveWorkspace(openFile(loadWorkspace(next.id), fileId), next.id)
    saveActiveProfile(next)
    const show = () => { setProfile(next); window.scrollTo(0, 0) }
    if (next && !profile && !page) growInto(show)
    else show()
  }

  /* ── λογαριασμός ────────────────────────────────────────────────────── */
  const [accounts, setAccounts] = useAccount()
  const [auth, setAuth] = useState<{ mode: AuthMode; appearance: Appearance } | null>(null)
  const [resetToken, forgetReset] = useResetToken()

  const askAuth = (mode: AuthMode, appearance = profile ? loadAppearance(profile.id) : INITIAL_APPEARANCE) => setAuth({ mode, appearance })

  /** Ανοίγει τον λογαριασμό που μόλις συνδέθηκε, μαζί με τη δουλειά του `from` αν το ζήτησε ο μαθητής. */
  const openAccount = async (state: AccountState, from: Profile | null) => {
    setAccounts(state)
    if (!state.account) return
    const next = accountProfile(state.account)
    await bringAccount(next, auth?.appearance ?? INITIAL_APPEARANCE, from)
    if (from && isGuest(from)) removeData(GUEST.id)   // όπως και στο νέο προφίλ: ό,τι μεταφέρθηκε φεύγει από το κοινό
    setAuth(null)
    forgetReset()
    setVisit(n => n + 1)
    enter(next)
  }
  /** Από την αρχική. Ό,τι υπάρχει ήδη εδώ ανοίγει αμέσως και συγχρονίζεται μετά. */
  const resumeAccount = async () => {
    if (!accounts.account) return
    const next = accountProfile(accounts.account)
    if (loadSynced(next).work) enter(next)
    else await openAccount(accounts, null)
  }
  const leaveAccount = async (state: AccountState) => {
    if (profile) forgetAccount(profile)
    setAccounts(state)
    enter(null)
  }
  const accountActions = {
    state: accounts, onAuth: askAuth, onDeleted: leaveAccount,
    onState: (state: AccountState) => { setAccounts(state); if (state.account) enter(accountProfile(state.account)) },
    onLogOut: async () => {
      if (profile) await flushWork(profile)
      await leaveAccount(await logOut())
    },
  }
  const local = profile && isAccount(profile) ? null : profile ?? GUEST

  const keepShared = (owner: Profile, { title, code }: Shared) => {
    const workspace = loadWorkspace(owner.id)
    if (!saveWorkspace(addProgram(workspace, suggestTitle(workspace, title), code), owner.id)) return false
    setVisit(n => n + 1)   // ένα ήδη ανοιχτό περιβάλλον πρέπει να ξαναδιαβάσει τα προγράμματα
    enter(owner)
    forgetShared()
    return true
  }

  return (
    <>
      {screen()}
      {auth && <AuthDialog initial={auth.mode} canReset={accounts.canReset} local={local} addByDefault={Boolean(profile)}
        onDone={openAccount} onClose={() => setAuth(null)} />}
      {resetToken && <ResetDialog token={resetToken} onDone={openAccount} onClose={forgetReset} />}
      {shared && <SharedDialog key={shared === 'broken' ? shared : shared.code} shared={shared} profile={profile} onKeep={keepShared} onClose={forgetShared} />}
    </>
  )

  function screen() {
    if (!IS_DESKTOP && (page || !profile)) return <Site page={page} go={go} profile={profile} onEnter={enter}
      accounts={accounts} onAuth={askAuth} onResume={resumeAccount} />
    if (!profile) return <Start onEnter={next => enter(next)} />
    return (
      <Ide key={`${profile.id}/${visit}`} profile={profile} library={library} account={accountActions} onProfile={enter} onLeave={() => enter(null)}
        onDelete={() => { deleteProfile(profile); enter(null) }} />
    )
  }
}
