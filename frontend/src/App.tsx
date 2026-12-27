import { useState } from 'react'
import { Site } from './components/landing/Site'
import { Start } from './components/landing/Start'
import { SharedDialog } from './components/SharedDialog'
import { IS_DESKTOP } from './config'
import { useLibrary, usePage, useShared } from './hooks'
import { Ide } from './Ide'
import { deleteProfile, loadActiveProfile, saveActiveProfile, type Profile } from './profiles'
import { addProgram, suggestTitle } from './programs'
import type { Shared } from './share'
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
    setProfile(next)
    window.scrollTo(0, 0)
  }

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
      {shared && <SharedDialog key={shared === 'broken' ? shared : shared.code} shared={shared} profile={profile} onKeep={keepShared} onClose={forgetShared} />}
    </>
  )

  function screen() {
    if (!IS_DESKTOP && (page || !profile)) return <Site page={page} go={go} profile={profile} onEnter={enter} />
    if (!profile) return <Start onEnter={next => enter(next)} />
    return (
      <Ide key={`${profile.id}/${visit}`} profile={profile} library={library} onProfile={enter} onLeave={() => enter(null)}
        onDelete={() => { deleteProfile(profile); enter(null) }} />
    )
  }
}
