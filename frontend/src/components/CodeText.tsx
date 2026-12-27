import { memo } from 'react'
import { highlight } from '../highlight'

// Τα ίδια χρώματα που δίνει στον Monaco το theme.ts
const STYLES: Record<string, string> = {
  keyword: 'font-bold text-kw', 'keyword.operator': 'font-bold text-op', predefined: 'text-ok', string: 'text-str',
  number: 'text-num', 'number.float': 'text-num', comment: 'italic text-com', delimiter: 'text-mute',
}

/** Μια γραμμή κώδικα με χρώματα, για όπου δεν υπάρχει ο Monaco. */
export const CodeText = memo(({ text }: { text: string }) => (
  <>{highlight(text).map((piece, i) => <span key={i} className={STYLES[piece.kind]}>{piece.text}</span>)}</>
))
