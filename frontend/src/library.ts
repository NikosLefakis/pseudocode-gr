/** Ένα αρχείο που μπορεί να ανοίξει ο μαθητής: δικό του, άσκηση ή παράδειγμα. */
export interface GlossaFile {
  id: string
  kind: 'own' | 'exercise' | 'example'
  title: string
  category: string
  text: string
  starter: string
  fileName: string
  exerciseId?: string
  difficulty?: string
  testCount?: number
  inputs?: string[]
}

export type LibraryStatus = 'loading' | 'ready' | 'error'

interface ApiExercise {
  id: string; title: string; category: string; difficulty: string
  description: string; starter_code: string; test_count: number
}
interface ApiExample {
  id: string; title: string; category: string; description: string; code: string; inputs: string[]
}

export const OWN_FILE: GlossaFile = {
  id: 'own', kind: 'own', title: 'Ο κώδικάς μου', category: 'Δικά μου',
  text: 'Γράψε εδώ ό,τι πρόγραμμα θέλεις. Αποθηκεύεται αυτόματα σε αυτή τη συσκευή.',
  starter: '', fileName: 'κώδικας.gls',
}

const fileNameOf = (code: string) => `${code.match(/^\s*ΠΡΟΓΡΑΜΜΑ\s+([\p{L}\p{N}_]+)/u)?.[1] ?? 'πρόγραμμα'}.gls`

const fromExercise = (e: ApiExercise): GlossaFile => ({
  id: `exercise/${e.id}`, kind: 'exercise', exerciseId: e.id, title: e.title, category: e.category,
  difficulty: e.difficulty, text: e.description, starter: e.starter_code,
  fileName: fileNameOf(e.starter_code), testCount: e.test_count,
})
const fromExample = (e: ApiExample): GlossaFile => ({
  id: `example/${e.id}`, kind: 'example', title: e.title, category: e.category, text: e.description,
  starter: e.code, fileName: fileNameOf(e.code), inputs: e.inputs,
})

async function fetchJson(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

export async function fetchLibrary(api: string): Promise<GlossaFile[]> {
  const [{ exercises }, { examples }] = await Promise.all([
    fetchJson(`${api}/api/exercises`), fetchJson(`${api}/api/examples`),
  ])
  return [...exercises.map(fromExercise), ...examples.map(fromExample)]
}

/** Χωρίς τόνους και κεφαλαία, ώστε το «ψηφια» να βρίσκει το «Ψηφία». */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ς/g, 'σ')

export function groupByCategory(files: GlossaFile[]): { name: string; files: GlossaFile[] }[] {
  return [...new Set(files.map(f => f.category))]
    .map(name => ({ name, files: files.filter(f => f.category === name) }))
}
