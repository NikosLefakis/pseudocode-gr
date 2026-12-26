export interface TestResult { index: number; passed: boolean; output: string; expected: string }
export interface GradeResponse { passed: number; total: number; results: TestResult[] }

const GENERIC_ERROR    = 'Ο έλεγχος απέτυχε. Δοκίμασε ξανά σε λίγο.'
const CONNECTION_ERROR = 'Αδυναμία σύνδεσης με τον διακομιστή. Δοκίμασε ξανά σε λίγο.'

/** Grades a solution. Rejects with a message that can be shown to the student. */
export async function gradeSolution(api: string, exerciseId: string, code: string): Promise<GradeResponse> {
  let res: Response
  try {
    res = await fetch(`${api}/api/grade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ exercise_id: exerciseId, code }),
    })
  } catch {
    throw new Error(CONNECTION_ERROR)
  }

  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : GENERIC_ERROR)
  if (!Array.isArray(data?.results)) throw new Error(GENERIC_ERROR)
  return data
}
