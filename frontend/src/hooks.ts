import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { API, executeSocketUrl } from './config'
import { isGuest, loadProfiles, PROFILES_KEY, type Profile } from './profiles'
import { fetchLibrary, type GlossaFile, type LibraryStatus } from './library'
import { IDLE, runReducer, type ServerEvent } from './runState'
import { shortcutFor, type Shortcut } from './shortcuts'
import { colorsFor, loadAppearance, saveAppearance, type Appearance } from './theme'
import { adoptChanges, loadWorkspace, saveWorkspace, workspaceKey } from './workspace'
import { pageAt, PAGES, type InfoPage } from './pages'
import { isSharedLink, readShared, type Shared } from './share'

export function useMaxWidth(width: number): boolean {
  const query = `(max-width: ${width - 1}px)`
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setMatches(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return matches
}

/** Οι ασκήσεις και τα παραδείγματα του διακομιστή. */
export function useLibrary() {
  const [files, setFiles]   = useState<GlossaFile[]>([])
  const [status, setStatus] = useState<LibraryStatus>('loading')
  const load = useCallback(() => {
    setStatus('loading')
    fetchLibrary(API)
      .then(loaded => { setFiles(loaded); setStatus('ready') })
      .catch(() => setStatus('error'))
  }, [])
  useEffect(load, [load])
  return { files, status, load }
}
export type Library = ReturnType<typeof useLibrary>

/** Εφαρμόζει τα χρώματα στη σελίδα ως μεταβλητές CSS. */
export function useColors(appearance: Appearance) {
  const { colors, scheme } = useMemo(() => colorsFor(appearance), [appearance])
  useLayoutEffect(() => {
    const { style } = document.documentElement
    for (const [name, value] of Object.entries(colors)) style.setProperty(`--${name}`, value)
    style.colorScheme = scheme
  }, [colors, scheme])
  return { colors, scheme }
}

export function useAppearance(profileId: string) {
  const [appearance, setAppearance] = useState(() => loadAppearance(profileId))
  useEffect(() => { saveAppearance(appearance, profileId) }, [appearance, profileId])
  return { appearance, setAppearance, ...useColors(appearance) }
}

/** Τα αρχεία του προφίλ. Κάθε αλλαγή αποθηκεύεται αμέσως· το saved λέει αν τα κατάφερε. */
/** Το πρόγραμμα του συνδέσμου που άνοιξε κάποιος, ή null. Η `forget` το βγάζει και από τη διεύθυνση. */
export function useShared() {
  const [shared, setShared] = useState<Shared | 'broken' | null>(null)
  useEffect(() => {
    const read = () => {
      const { hash } = window.location
      if (isSharedLink(hash)) readShared(hash).then(found => setShared(found ?? 'broken'))
    }
    read()
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const forget = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname)
    setShared(null)
  }, [])
  return [shared, forget] as const
}

export function useWorkspace(profile: Profile, onProfileGone: () => void) {
  const [workspace, setWorkspace] = useState(() => loadWorkspace(profile.id))
  const [saved, setSaved] = useState(true)
  const stored = useRef(workspace)            // ό,τι υπάρχει ήδη στην αποθήκευση
  const latest = useRef({ workspace, onProfileGone })
  latest.current = { workspace, onProfileGone }

  useEffect(() => {
    if (workspace === stored.current) return
    stored.current = workspace
    setSaved(saveWorkspace(workspace, profile.id))
  }, [workspace, profile.id])

  // Το ίδιο προφίλ ανοιχτό σε δύο καρτέλες: χωρίς αυτό, η μία θα έσβηνε τα προγράμματα της άλλης
  useEffect(() => {
    const onStorage = ({ key }: StorageEvent) => {
      if (key === PROFILES_KEY && !isGuest(profile) && !loadProfiles().some(p => p.id === profile.id)) latest.current.onProfileGone()
      if (key !== workspaceKey(profile.id)) return
      stored.current = adoptChanges(latest.current.workspace, loadWorkspace(profile.id))
      setWorkspace(stored.current)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [profile])

  return { workspace, setWorkspace, saved }
}

export function useShortcuts(actions: Record<Shortcut, () => void>) {
  const latest = useRef(actions)
  latest.current = actions
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const shortcut = shortcutFor(e)
      if (!shortcut) return
      e.preventDefault()
      e.stopPropagation()
      if (!e.repeat || shortcut === 'step') latest.current[shortcut]()
    }
    // capture: πριν προλάβει ο Monaco, που έχει δικές του χρήσεις για τα ίδια πλήκτρα
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])
}

const RETRY_SECONDS = 5
const MAX_RETRIES   = 12   // ο διακομιστής μπορεί να θέλει ως και ένα λεπτό για να ξυπνήσει

export interface RunOptions { stepping: boolean; breakpoints: number[] }

/** Μία εκτέλεση στον διακομιστή, από την έναρξη ως το τέλος της. */
export function useRun() {
  const [run, dispatch] = useReducer(runReducer, IDLE)
  const socket = useRef<WebSocket | null>(null)
  const retry  = useRef<ReturnType<typeof setTimeout>>()

  const disconnect = () => {
    clearTimeout(retry.current)
    const current = socket.current
    socket.current = null       // ό,τι φτάσει από εδώ και πέρα αγνοείται
    current?.close()
  }
  useEffect(() => disconnect, [])

  const connect = (code: string, options: RunOptions, retries: number) => {
    const ws = new WebSocket(executeSocketUrl())
    let opened = false
    socket.current = ws
    ws.onopen = () => {
      opened = true
      dispatch({ type: 'connected' })
      ws.send(JSON.stringify({ code, ...options }))
    }
    ws.onmessage = ({ data }) => {
      if (socket.current !== ws) return
      const event: ServerEvent = JSON.parse(data)
      dispatch(event)
      if (event.type === 'done') disconnect()
    }
    ws.onclose = () => {
      if (socket.current !== ws) return
      if (opened) {
        dispatch({ type: 'unreachable', note: 'Χάθηκε η σύνδεση και το πρόγραμμα σταμάτησε. Πάτα ξανά «Εκτέλεση».' })
      } else if (retries < MAX_RETRIES) {
        const waited = (retries + 1) * RETRY_SECONDS
        dispatch({ type: 'waking', note: `Ο διακομιστής ξεκινά, περίμενε λίγο (${waited}/${MAX_RETRIES * RETRY_SECONDS} δευτ.)` })
        retry.current = setTimeout(() => connect(code, options, retries + 1), RETRY_SECONDS * 1000)
      } else {
        dispatch({ type: 'unreachable', note: 'Δεν υπάρχει σύνδεση. Το λάθος δεν είναι στον κώδικά σου. Δοκίμασε ξανά σε λίγο.' })
      }
    }
  }

  const send = (message: object) => socket.current?.send(JSON.stringify(message))

  return {
    run,
    start(fileId: string, code: string, options: RunOptions) {
      disconnect()
      dispatch({ type: 'started', fileId })
      connect(code, options, 0)
    },
    resume({ stepping, breakpoints }: RunOptions) {
      send({ type: stepping ? 'step' : 'continue', breakpoints })
      dispatch({ type: 'resumed', stepping })
    },
    sendInput(value: string) {
      send({ type: 'input', value })
      dispatch({ type: 'input_sent', value })
    },
    stop() {
      disconnect()
      dispatch({ type: 'stopped' })
    },
    clear: () => dispatch({ type: 'cleared' }),
  }
}

/** Η σελίδα πληροφοριών που δείχνει η διεύθυνση, ή null για την αρχική. */
export function usePage() {
  const [page, setPage] = useState(() => pageAt(window.location.pathname))
  useEffect(() => {
    const onMove = () => setPage(pageAt(window.location.pathname))
    window.addEventListener('popstate', onMove)
    return () => window.removeEventListener('popstate', onMove)
  }, [])
  const go = useCallback((next: InfoPage | null) => {
    window.history.pushState(null, '', PAGES.find(({ id }) => id === next)?.path ?? '/')
    setPage(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  return [page, go] as const
}
