import { anyCase } from './letterCase.ts'
import type { Variable } from './runState.ts'

const NAME       = String.raw`[\p{L}_][\p{L}\p{N}_]*`
const TOKENS     = new RegExp(String.raw`'[^']*'|"[^"]*"|(${NAME})(\s*[(\[])?`, 'gu')
const CELL       = new RegExp(String.raw`'[^']*'|"[^"]*"|(${NAME})\s*\[\s*(\d+)\s*(?:,\s*(\d+)\s*)?\]`, 'gu')
const COMMENT    = /^((?:'[^']*'|"[^"]*"|[^'"!])*)!.*$/u
const ASSIGNMENT = new RegExp(String.raw`^(${NAME}\s*(?:\[.*?\])?)\s*(?:←|<-)\s*(.*)$`, 'u')
const CONDITION  = new RegExp(anyCase(String.raw`^(?:ΟΣΟ|ΑΝ|ΑΛΛΙΩΣ_ΑΝ|ΜΕΧΡΙΣ_ΟΤΟΥ)\s+(.*?)(?:\s+(?:ΕΠΑΝΑΛΑΒΕ|ΤΟΤΕ))?$`), 'u')
const OUTPUT     = new RegExp(anyCase(String.raw`^(ΓΡΑΨΕ_?|ΕΠΙΛΕΞΕ|ΕΠΙΣΤΡΕΦΕ)\s+(.*)$`), 'u')

const find = (variables: Variable[], name: string) =>
  variables.find(v => v.name.toUpperCase() === name.toUpperCase())

const shown = (value: string, type: string | null) =>
  type === 'CHAR' ? `'${value}'` : value.startsWith('-') ? `(${value})` : value

/** Βάζει τις τωρινές τιμές στη θέση των ονομάτων. Όσα δεν έχουν τιμή μένουν όπως είναι. */
function fillValues(text: string, variables: Variable[]): string {
  const named = text.replace(TOKENS, (token, name?: string, opening?: string) => {
    const variable = name && !opening ? find(variables, name) : undefined
    return variable?.value ? shown(variable.value, variable.type) : token
  })
  return named.replace(CELL, (token, name?: string, row?: string, column?: string) => {
    const array = name ? find(variables, name) : undefined
    const item  = array?.cells?.[Number(row) - 1]
    const value = column ? (Array.isArray(item) ? item[Number(column) - 1] : undefined) : item
    return typeof value === 'string' ? shown(value, array!.type) : token
  })
}

/** Τι πρόκειται να κάνει η γραμμή, με τις τιμές που έχουν τώρα οι μεταβλητές. */
export function explainLine(line: string, check: string | null, variables: Variable[]): string {
  if (check) return `Ισχύει ${check};`
  const text = line.replace(COMMENT, '$1').trim()

  const assignment = text.match(ASSIGNMENT)
  if (assignment) {
    const target = assignment[1].replace(/\[(.*)\]/, (_, index: string) => `[${fillValues(index, variables)}]`)
    return `${target.trim()} ← ${fillValues(assignment[2], variables)}`
  }
  const condition = text.match(CONDITION)
  if (condition) return `Ισχύει ${fillValues(condition[1], variables)};`
  const output = text.match(OUTPUT)
  return output ? `${output[1]} ${fillValues(output[2], variables)}` : text
}
