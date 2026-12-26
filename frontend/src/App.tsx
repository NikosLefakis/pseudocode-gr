import { useState } from 'react'
import { Landing } from './components/landing/Landing'
import { Start } from './components/landing/Start'
import { IS_DESKTOP } from './config'
import { useLibrary } from './hooks'
import { Ide } from './Ide'
import { deleteProfile, loadActiveProfile, saveActiveProfile, type Profile } from './profiles'
import { loadWorkspace, openFile, saveWorkspace } from './workspace'

/** Αρχική σελίδα ή περιβάλλον εργασίας, ανάλογα με το αν μπήκε κάποιος. */
export default function App() {
  const library = useLibrary()
  const [profile, setProfile] = useState(loadActiveProfile)

  const enter = (next: Profile | null, fileId?: string) => {
    if (next && fileId) saveWorkspace(openFile(loadWorkspace(next.id), fileId), next.id)
    saveActiveProfile(next)
    setProfile(next)
    window.scrollTo(0, 0)
  }

  if (!profile) return IS_DESKTOP ? <Start onEnter={next => enter(next)} /> : <Landing library={library} onEnter={enter} />
  return (
    <Ide key={profile.id} profile={profile} library={library} onProfile={enter} onLeave={() => enter(null)}
      onDelete={() => { deleteProfile(profile); enter(null) }} />
  )
}
