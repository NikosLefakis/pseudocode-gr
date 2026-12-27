import { BUILTINS, COMMANDS } from './glossaLanguage.ts'
import { highlight } from './highlight.ts'
import { plainUpper } from './letterCase.ts'

const INDENT = '  '
const HEADERS  = new Set(['ΠΡΟΓΡΑΜΜΑ', 'ΣΥΝΑΡΤΗΣΗ', 'ΔΙΑΔΙΚΑΣΙΑ'])
const SECTIONS = new Set(['ΣΤΑΘΕΡΕΣ', 'ΜΕΤΑΒΛΗΤΕΣ', 'ΠΙΝΑΚΕΣ', 'ΑΡΧΗ'])
const UNIT_ENDS = new Set(['ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ', 'ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ', 'ΤΕΛΟΣ_ΔΙΑΔΙΚΑΣΙΑΣ'])
const TYPES = /^(ΑΚΕΡΑΙ|ΠΡΑΓΜΑΤΙΚ|ΧΑΡΑΚΤΗΡ|ΛΟΓΙΚ)/
// Πόσο πιο μέσα γράφεται ό,τι έχει κάθε εντολή· στην ΕΠΙΛΕΞΕ μεσολαβεί η ΠΕΡΙΠΤΩΣΗ
const OPENERS: Record<string, number> = { ΑΝ: 1, ΓΙΑ: 1, ΟΣΟ: 1, ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ: 1, ΕΠΙΛΕΞΕ: 2 }
const CLOSERS = new Set(['ΤΕΛΟΣ_ΑΝ', 'ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ', 'ΜΕΧΡΙΣ_ΟΤΟΥ', 'ΤΕΛΟΣ_ΕΠΙΛΟΓΩΝ'])
const BRANCHES = new Set(['ΑΛΛΙΩΣ', 'ΑΛΛΙΩΣ_ΑΝ', 'ΠΕΡΙΠΤΩΣΗ'])

interface Word { text: string; command: string; at: number }   // command: κενό αν είναι όνομα

const isWord = (kind: string, text: string) => /^[\p{L}_]/u.test(text) && kind !== 'comment' && kind !== 'string'

/** Όσα τονισμένα δηλώνει το πρόγραμμα ως ονόματα, π.χ. «από». Ο ίδιος κανόνας με το backend/interpreter/lexer.py. */
function declaredNames(code: string): Set<string> {
  const names = new Set<string>()
  for (const line of code.split('\n')) {
    const pieces = highlight(line).filter(({ kind }) => kind !== 'white' && kind !== 'comment')
    const [first, second] = pieces
    if (!first) continue
    const isDeclaration = TYPES.test(plainUpper(first.text)) && second?.text === ':'
    const isSubprogram  = ['ΣΥΝΑΡΤΗΣΗ', 'ΔΙΑΔΙΚΑΣΙΑ'].includes(plainUpper(first.text))
    const found = isDeclaration ? pieces.slice(2) : isSubprogram && second ? [second] : second?.text === '=' ? [first] : []
    for (const { text, kind } of found) if (isWord(kind, text)) names.add(text.toUpperCase())
  }
  return names
}

function wordsOf(line: string, names: Set<string>): Word[] {
  const words: Word[] = []
  let at = 0
  for (const { text, kind } of highlight(line)) {
    if (isWord(kind, text)) {
      const plain = plainUpper(text), before = words[words.length - 1]?.command
      const accented = !COMMANDS.has(text.toUpperCase())
      const isName = !COMMANDS.has(plain) || (accented && (names.has(text.toUpperCase()) || HEADERS.has(before)))
      words.push({ text, command: isName ? '' : plain, at })
    }
    at += text.length
  }
  return words
}

/** Διορθώνει τα κενά στην αρχή κάθε γραμμής. Οι γραμμές μένουν στη θέση τους. */
export function indentCode(code: string): string {
  const names = declaredNames(code)
  let base = 0                    // 1 μέσα σε τμήμα δηλώσεων ή εντολών
  let blocks: number[] = []
  const inside = () => base + blocks.reduce((sum, width) => sum + width, 0)

  return code.split('\n').map(raw => {
    const line = raw.trim()
    if (!line) return ''
    const commands = wordsOf(line, names).map(word => word.command)
    const [first] = commands
    const startsWithWord = /^[\p{L}_]/u.test(line)

    if (startsWithWord && (HEADERS.has(first) || SECTIONS.has(first) || UNIT_ENDS.has(first))) {
      base = SECTIONS.has(first) ? 1 : 0
      blocks = []
      return line
    }
    if (startsWithWord && CLOSERS.has(first)) blocks.pop()
    const back = startsWithWord && BRANCHES.has(first) && blocks.length ? 1 : 0
    const depth = inside() - back + (line.startsWith('&') ? 1 : 0)

    commands.forEach((command, i) => {
      if (OPENERS[command]) blocks.push(OPENERS[command])
      else if (i > 0 && CLOSERS.has(command)) blocks.pop()
    })
    return INDENT.repeat(Math.max(0, depth)) + line
  }).join('\n')
}

/** Γράφει με κεφαλαία τις εντολές και τις έτοιμες συναρτήσεις. Ονόματα, κείμενα και σχόλια δεν αλλάζουν. */
export function upperCommands(code: string): string {
  const names = declaredNames(code)
  return code.split('\n').map(line => {
    let result = '', end = 0
    for (const { text, command, at } of wordsOf(line, names)) {
      const isCall = BUILTINS.includes(plainUpper(text)) && !names.has(text.toUpperCase()) && /^\s*\(/.test(line.slice(at + text.length))
      const shown = text.toLowerCase() === 'ή' ? 'Ή' : command || (isCall ? plainUpper(text) : text)
      result += line.slice(end, at) + shown
      end = at + text.length
    }
    return result + line.slice(end)
  }).join('\n')
}
