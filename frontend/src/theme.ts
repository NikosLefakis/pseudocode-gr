import type * as Monaco from 'monaco-editor'
import { parseAvatar, type AvatarLook } from './avatar.ts'
import { isRecord, profileKey, readStored, writeStored } from './storage.ts'

export type BaseTheme = 'dark' | 'light'

const THEMES = {
  dark: {
    edit: '#0f172a', side: '#0f1e34', bar: '#0a1628', term: '#060e1a', rule: '#1a3a5c', hover: '#152844',
    ink: '#dbeafe', mute: '#93c5fd', go: '#2563eb', kw: '#60a5fa', op: '#f472b6', num: '#fb923c',
    str: '#fbbf24', com: '#64748b', bad: '#f87171', ok: '#34d399',
  },
  light: {
    edit: '#ffffff', side: '#f1f5f9', bar: '#ffffff', term: '#f8fafc', rule: '#cbd5e1', hover: '#e2e8f0',
    ink: '#0f172a', mute: '#334155', go: '#2563eb', kw: '#1d4ed8', op: '#be185d', num: '#c2410c',
    str: '#b45309', com: '#94a3b8', bad: '#b91c1c', ok: '#047857',
  },
}
type ThemeColor = keyof typeof THEMES.dark
export type Colors = Record<ThemeColor | 'now' | 'on-go', string>

/** Τα χρώματα που διαλέγει ο χρήστης· τα υπόλοιπα υπολογίζονται από αυτά. */
export const PICKERS = {
  edit: 'Φόντο', ink: 'Γράμματα', go: 'Κουμπιά', kw: 'Εντολές',
  op: 'Τελεστές', num: 'Αριθμοί', str: 'Κείμενα', com: 'Σχόλια',
} as const
export type PickedColor = keyof typeof PICKERS

export const FONT_SIZES = { min: 12, max: 26, step: 2, initial: 16 }

export interface Appearance {
  base: BaseTheme
  own: Partial<Record<PickedColor, string>>
  fontSize: number
  avatar?: AvatarLook      // μόνο αν διάλεξε κάτι
}
export const INITIAL_APPEARANCE: Appearance = { base: 'dark', own: {}, fontSize: FONT_SIZES.initial }

const READABLE = 4.5   // ελάχιστη αντίθεση κειμένου κατά WCAG AA
const WHITE = '#ffffff', BLACK = '#000000'

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

function mix(from: string, to: string, share: number): string {
  const target = rgb(to)
  return '#' + rgb(from).map((v, i) => Math.round(v + (target[i] - v) * share).toString(16).padStart(2, '0')).join('')
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map(v => v / 255).map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

const isReadable = (color: string, background: string) => contrast(color, background) >= READABLE

/** Σπρώχνει το χρώμα προς το `toward` όσο χρειάζεται για να διαβάζεται σε κάθε φόντο. */
function makeReadable(color: string, backgrounds: string[], toward: string): string {
  for (let i = 0; i < 20; i++) {
    const candidate = mix(color, toward, i / 20)
    if (backgrounds.every(bg => isReadable(candidate, bg))) return candidate
  }
  return toward
}

export function colorsFor({ base, own }: Pick<Appearance, 'base' | 'own'>): { colors: Colors; scheme: BaseTheme } {
  const edit    = own.edit ?? THEMES[base].edit
  const scheme  = own.edit ? (contrast(WHITE, edit) >= contrast(BLACK, edit) ? 'dark' : 'light') : base
  const extreme = scheme === 'dark' ? WHITE : BLACK
  const theme   = THEMES[scheme]

  const surfaces: Partial<Colors> = {}
  if (own.edit) {
    // Σε μεσαίους τόνους οι επιφάνειες απομακρύνονται από το χρώμα των γραμμάτων, αλλιώς χάνεται η αντίθεση
    const toward = isReadable(extreme, mix(edit, extreme, 0.13)) ? extreme : scheme === 'dark' ? BLACK : WHITE
    Object.assign(surfaces, {
      side: mix(edit, toward, 0.05), bar: mix(edit, toward, 0.09), term: mix(edit, toward, 0.03),
      hover: mix(edit, toward, 0.13), rule: mix(edit, extreme, 0.25), mute: mix(edit, extreme, 0.75),
    })
  }

  const go  = own.go ?? theme.go
  const now = [0.24, 0.16, 0.08].map(share => mix(edit, go, share)).find(bg => isReadable(extreme, bg)) ?? edit
  const colors: Colors = {
    ...theme, ...surfaces, ...own, now,
    'on-go': contrast(WHITE, go) >= READABLE ? WHITE : contrast(BLACK, go) > contrast(WHITE, go) ? BLACK : WHITE,
  }
  const backgrounds = [edit, now, colors.hover, colors.bar]
  for (const key of ['ink', 'mute', 'kw', 'op', 'num', 'str', 'com', 'bad', 'ok'] as const) {
    const picked = (own as Partial<Record<ThemeColor, string>>)[key]
    if (!picked) colors[key] = makeReadable(colors[key], backgrounds, extreme)
  }
  return { colors, scheme }
}

const TEXT_PICKERS: PickedColor[] = ['ink', 'kw', 'op', 'num', 'str', 'com']

/** Ποια από τα χρώματα κειμένου δεν διαβάζονται άνετα πάνω στο φόντο. */
export const faintColors = (colors: Colors): PickedColor[] =>
  TEXT_PICKERS.filter(key => !isReadable(colors[key], colors.edit))

export function monacoTheme(colors: Colors, scheme: BaseTheme): Monaco.editor.IStandaloneThemeData {
  const token = (name: string, color: string, fontStyle?: string) =>
    ({ token: name, foreground: color.slice(1), ...(fontStyle && { fontStyle }) })
  return {
    base: scheme === 'dark' ? 'vs-dark' : 'vs', inherit: true,
    rules: [
      token('keyword', colors.kw, 'bold'), token('keyword.operator', colors.op, 'bold'),
      token('predefined', colors.ok), token('string', colors.str),
      token('number', colors.num), token('number.float', colors.num),
      token('comment', colors.com, 'italic'), token('operator', colors.ink),
      token('identifier', colors.ink), token('delimiter', colors.mute),
    ],
    colors: {
      'editor.background': colors.edit, 'editor.foreground': colors.ink,
      'editor.lineHighlightBackground': colors.hover + '80', 'editor.lineHighlightBorder': '#00000000',
      'editorLineNumber.foreground': colors.mute, 'editorLineNumber.activeForeground': colors.ink,
      'editorCursor.foreground': colors.kw, 'editor.selectionBackground': colors.go + '66',
      'editorIndentGuide.background1': colors.rule, 'focusBorder': '#00000000',
      'editorWidget.background': colors.bar, 'editorWidget.border': colors.rule, 'editorWidget.foreground': colors.ink,
      'editorSuggestWidget.background': colors.bar, 'editorSuggestWidget.border': colors.rule,
      'editorSuggestWidget.foreground': colors.ink, 'editorSuggestWidget.selectedBackground': colors.hover,
      'editorSuggestWidget.selectedForeground': colors.ink, 'editorSuggestWidget.highlightForeground': colors.kw,
      'editorSuggestWidget.focusHighlightForeground': colors.kw,
      'editorHoverWidget.background': colors.bar, 'editorHoverWidget.border': colors.rule,
      'editorHoverWidget.foreground': colors.ink, 'editorError.foreground': colors.bad,
      // Μία απόχρωση για όλες τις αγκύλες, αλλιώς ο Monaco βάζει δικά του χρώματα
      ...Object.fromEntries([1, 2, 3, 4, 5, 6].map(level => [`editorBracketHighlight.foreground${level}`, colors.mute])),
      'editorBracketHighlight.unexpectedBracket.foreground': colors.bad,
    },
  }
}

export const APPEARANCE_KEY = 'glossa-appearance'
const HEX = /^#[0-9a-f]{6}$/i

export const loadAppearance = (profileId = '') => parseAppearance(readStored(profileKey(APPEARANCE_KEY, profileId)))

export function parseAppearance(saved: unknown): Appearance {
  if (!isRecord(saved)) return INITIAL_APPEARANCE
  const own = isRecord(saved.own) ? saved.own : {}, avatar = parseAvatar(saved.avatar)
  return {
    base: saved.base === 'light' ? 'light' : 'dark',
    own: Object.fromEntries(Object.entries(own).filter(([key, value]) => key in PICKERS && HEX.test(String(value)))),
    fontSize: clampFontSize(Number(saved.fontSize)),
    ...(avatar && { avatar }),
  }
}

export const saveAppearance = (appearance: Appearance, profileId = '') =>
  writeStored(profileKey(APPEARANCE_KEY, profileId), appearance)

export const clampFontSize = (size: number) =>
  Number.isFinite(size) && size ? Math.min(FONT_SIZES.max, Math.max(FONT_SIZES.min, size)) : FONT_SIZES.initial
