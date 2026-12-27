import type { AvatarLook } from '../avatar'

/** Το σήμα ή το αρχικό γράμμα του μαθητή σε κύκλο. */
export const Avatar = ({ name, look, large }: { name: string; look?: AvatarLook; large?: boolean }) => (
  <span aria-hidden="true" className={`avatar ${large ? 'avatar-large' : ''}`} style={look?.color ? { background: look.color, color: '#fff' } : undefined}>
    {look?.mark || (name ? Array.from(name)[0].toLocaleUpperCase('el') : (
      <svg viewBox="0 0 16 16" fill="currentColor" className="h-3/5 w-3/5"><circle cx="8" cy="5.200" r="2.900" /><path d="M2.500 14a5.500 5.500 0 0 1 11 0z" /></svg>
    ))}
  </span>
)
