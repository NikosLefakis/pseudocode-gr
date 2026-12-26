export const API = import.meta.env.VITE_API_URL || ''

export function executeSocketUrl(): string {
  const base = API || window.location.origin
  return `${base.replace(/^http/, 'ws')}/ws/execute`
}
