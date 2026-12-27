import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { AccountError, fetchAccount, loadSynced, NO_ACCOUNTS, pullWork, pushWork, saveSynced, type Synced } from './account'
import { IS_DESKTOP } from './config'
import { isSame, mergeWork, showWork, workOf } from './merge'
import { isAccount, type Profile } from './profiles'
import type { Appearance } from './theme'
import type { Workspace } from './workspace'

/** Ποιος είναι συνδεδεμένος. Η εφαρμογή υπολογιστή δεν έχει λογαριασμούς και δεν ρωτά κανέναν. */
export function useAccount() {
  const [state, setState] = useState(NO_ACCOUNTS)
  useEffect(() => { if (!IS_DESKTOP) fetchAccount().then(setState).catch(() => { /* χωρίς σύνδεση όλα δουλεύουν τοπικά */ }) }, [])
  return [state, setState] as const
}

const RESET = '#reset='
/** Το μυστικό του συνδέσμου που ήρθε με email. Φεύγει αμέσως από τη διεύθυνση, για να μη μείνει στο ιστορικό. */
export function useResetToken() {
  const [token, setToken] = useState('')
  useEffect(() => {
    const read = () => {
      const { hash, pathname } = window.location
      if (!hash.startsWith(RESET)) return
      setToken(hash.slice(RESET.length))
      window.history.replaceState(null, '', pathname)
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  return [token, () => setToken('')] as const
}

const PAUSE_MS = 4_000    // αφού σταματήσει να γράφει
const RETRY_MS = 30_000
export type SyncStatus = 'saved' | 'saving' | 'offline' | 'signed-out' | 'refused'
export interface Sync { status: SyncStatus; problem: string }

/** Κρατά ίδια τη δουλειά σε αυτή τη συσκευή και στον λογαριασμό. Ό,τι γράφει ο μαθητής μένει πάντα πρώτα εδώ. */
export function useSync(profile: Profile, workspace: Workspace, appearance: Appearance,
  setWorkspace: Dispatch<SetStateAction<Workspace>>, setAppearance: Dispatch<SetStateAction<Appearance>>): Sync | null {
  const active = isAccount(profile)
  const [sync, setSync] = useState<Sync>({ status: 'saving', problem: '' })
  const [round, setRound] = useState(0)
  const busy   = useRef(false)
  const alive  = useRef(true)   // μετά την αποσύνδεση, μια απάντηση που άργησε δεν πρέπει να ξαναγράψει τίποτα εδώ
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const latest = useRef({ workspace, appearance })
  latest.current = { workspace, appearance }

  const adopt = useCallback((theirs: Synced) => {
    const before = loadSynced(profile), now = Date.now()
    saveSynced(profile, theirs)
    if (!theirs.work || theirs.version === before.version) return
    const { work } = theirs
    setWorkspace(w => showWork(w, mergeWork(before.work, workOf(w, latest.current.appearance), work, now)))
    setAppearance(a => mergeWork(before.work, workOf(latest.current.workspace, a), work, now).appearance)
  }, [profile, setWorkspace, setAppearance])

  const talk = useCallback(async <T,>(request: () => Promise<T>, onReply: (reply: T) => void) => {
    if (busy.current) return
    busy.current = true
    try {
      const reply = await request()
      if (!alive.current) return
      onReply(reply)
      setSync(s => (s.status === 'saved' ? s : { status: 'saving', problem: '' }))
      setRound(n => n + 1)   // ό,τι γράφτηκε στο μεταξύ φεύγει στον επόμενο γύρο
    } catch (e) {
      const { status, message } = e instanceof AccountError ? e : { status: 0, message: '' }
      setSync({ status: status === 401 ? 'signed-out' : status === 413 || status === 400 ? 'refused' : 'offline', problem: message })
      if (status !== 401 && status !== 413 && status !== 400) setRound(n => n + 1)   // ξαναδοκιμάζει
    } finally { busy.current = false }
  }, [])

  // Στην αρχή και κάθε φορά που επιστρέφει στην καρτέλα: μπορεί να έγραψε σε άλλη συσκευή
  useEffect(() => {
    if (!active) return
    const pull = () => { if (!document.hidden) void talk(() => pullWork(profile), adopt) }
    pull()
    document.addEventListener('visibilitychange', pull)
    window.addEventListener('online', pull)
    return () => { document.removeEventListener('visibilitychange', pull); window.removeEventListener('online', pull) }
  }, [active, profile, adopt, talk])

  useEffect(() => {
    if (!active || sync.status === 'signed-out') return
    const { version, work } = loadSynced(profile)
    const mine = workOf(workspace, appearance)
    if (isSame(work, mine)) { setSync({ status: 'saved', problem: '' }); return }
    if (sync.status === 'saved') setSync({ status: 'saving', problem: '' })
    const timer = setTimeout(() => void talk(() => pushWork(profile, version, mine), result => {
      if ('newer' in result) adopt(result.newer)
      else saveSynced(profile, result.synced)
    }), sync.status === 'offline' ? RETRY_MS : PAUSE_MS)
    return () => clearTimeout(timer)
  }, [active, profile, workspace, appearance, round, sync.status, adopt, talk])

  return active ? sync : null
}
