import { TOKEN_RULES } from './glossaLanguage.ts'

export interface Piece { text: string; kind: string }

const RULES = TOKEN_RULES.map(([rule, kind]) => [new RegExp(rule.source, 'y'), kind] as const)

/** Μια γραμμή κώδικα σε κομμάτια, με τους ίδιους κανόνες που χρωματίζει ο Monaco. */
export function highlight(line: string): Piece[] {
  const pieces: Piece[] = []
  for (let at = 0; at < line.length;) {
    let text = line[at], kind = ''
    for (const [rule, name] of RULES) {
      rule.lastIndex = at
      const found = rule.exec(line)
      if (found) { [text] = found; kind = name; break }
    }
    pieces.push({ text, kind })
    at += text.length
  }
  return pieces
}
