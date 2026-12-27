import { MAX_CODE } from './files.ts'
import { cleanName } from './names.ts'

/** Ένα πρόγραμμα μέσα σε σύνδεσμο. Μπαίνει μετά το #, που ο browser δεν το στέλνει σε κανέναν διακομιστή. */
export interface Shared { title: string; code: string }

const MARK = '#p='
const MAX_LINK  = 8_000          // πιο μεγάλους συνδέσμους τους κόβουν οι εφαρμογές μηνυμάτων
const MAX_BYTES = MAX_CODE * 4   // όσα μπορεί να πιάσει σε UTF-8 ο μεγαλύτερος επιτρεπτός κώδικας
const MAX_SHARED_TITLE = 40

export const TOO_LONG = 'Το πρόγραμμα είναι πολύ μεγάλο για σύνδεσμο. Κατέβασέ το και στείλε το αρχείο.'
export const OLD_BROWSER = 'Ο browser σου είναι παλιός και δεν φτιάχνει συνδέσμους. Κατέβασε το πρόγραμμα και στείλε το αρχείο.'

export const isSharedLink = (hash: string) => hash.startsWith(MARK)

async function through(bytes: Uint8Array, transform: GenericTransformStream, limit: number): Promise<Uint8Array> {
  const reader = new Blob([bytes as BlobPart]).stream().pipeThrough(transform as ReadableWritablePair<Uint8Array, Uint8Array>).getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length
    // Λίγα συμπιεσμένα γράμματα μπορεί να ανοίγουν σε γίγα
    if (size > limit) { await reader.cancel(); throw new Error('too big') }
    chunks.push(part.value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) { all.set(chunk, at); at += chunk.length }
  return all
}

const toText = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const toBytes = (text: string) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), letter => letter.charCodeAt(0))

/** Σηκώνει Error με μήνυμα για τον μαθητή όταν το πρόγραμμα δεν χωρά. */
export async function shareLink(site: string, { title, code }: Shared): Promise<string> {
  if (typeof CompressionStream === 'undefined') throw new Error(OLD_BROWSER)
  const json = new TextEncoder().encode(JSON.stringify([title, code]))
  const link = `${site}/${MARK}${toText(await through(json, new CompressionStream('deflate-raw'), Infinity))}`
  if (link.length > MAX_LINK) throw new Error(TOO_LONG)
  return link
}

/** Το πρόγραμμα του συνδέσμου, ή null αν κόπηκε ή δεν είναι δικός μας. */
export async function readShared(hash: string): Promise<Shared | null> {
  try {
    const bytes = await through(toBytes(hash.slice(MARK.length)), new DecompressionStream('deflate-raw'), MAX_BYTES)
    const value: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!Array.isArray(value)) return null
    const [title, code] = value
    if (typeof title !== 'string' || typeof code !== 'string' || code.length > MAX_CODE || code.includes('\0')) return null
    return { title: [...cleanName(title)].slice(0, MAX_SHARED_TITLE).join(''), code: code.replace(/\r\n?/g, '\n') }
  } catch {
    return null
  }
}
