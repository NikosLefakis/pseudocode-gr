export type Shortcut = 'run' | 'step' | 'stop' | 'breakpoint' | 'palette' | 'sidebar' | 'save'

type Keys = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>

export function shortcutFor(e: Keys): Shortcut | null {
  if (e.altKey) return null
  if (e.ctrlKey || e.metaKey) {
    // code και όχι key, γιατί με ελληνικό πληκτρολόγιο το K γράφει Κ
    if (e.key === 'Enter') return 'run'
    if (e.code === 'KeyK') return 'palette'
    if (e.code === 'KeyB') return 'sidebar'
    if (e.code === 'KeyS') return 'save'
    return null
  }
  if (e.key === 'F5')  return e.shiftKey ? 'stop' : 'run'
  if (e.key === 'F9')  return 'breakpoint'
  if (e.key === 'F10') return 'step'
  return null
}
