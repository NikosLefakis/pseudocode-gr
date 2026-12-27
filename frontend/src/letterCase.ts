import { plain } from './library.ts'

const ACCENTED: Record<string, string> = { Α: 'Άά', Ε: 'Έέ', Η: 'Ήή', Ι: 'ΊίΪϊΐ', Ο: 'Όό', Υ: 'ΎύΫϋΰ', Ω: 'Ώώ', Σ: 'ς' }

export const NAME_CHAR = 'Α-ΩA-Zα-ωa-z0-9_Ά-Ώά-ώ'

/** Κεφαλαία χωρίς τόνους, όπως συγκρίνει τις λέξεις-κλειδιά και ο lexer του backend. */
export const plainUpper = (text: string) => plain(text).toUpperCase()

/** Κάνει τα κεφαλαία ενός regex να ταιριάζουν και με πεζά ή τονισμένα: ΑΝ → [ΑαΆά][Νν]. */
export const anyCase = (pattern: string) =>
  pattern.replace(/[Α-ΩA-Z]/g, letter => `[${letter}${letter.toLowerCase()}${ACCENTED[letter] ?? ''}]`)

/** Ολόκληρη μία από τις λέξεις, όχι η αρχή μιας μεγαλύτερης. */
export const anyWord = (words: string[]) => `(?:${anyCase(words.join('|'))})(?![${NAME_CHAR}])`

const isLowerCase = (text: string) => text !== text.toUpperCase() && text === text.toLowerCase()

/** Η πρόταση ακολουθεί τα γράμματα του μαθητή: «γρ» → «γραψε», «ΓΡ» → «ΓΡΑΨΕ». */
export const likeTyped = (typed: string, text: string) => isLowerCase(typed) ? text.toLowerCase() : text
