import { postJson } from './api.ts'

export interface TestResult { index: number; passed: boolean; output: string; expected: string }
export interface GradeResponse { passed: number; total: number; results: TestResult[] }

const GENERIC_ERROR = 'Ο έλεγχος δεν ολοκληρώθηκε. Δοκίμασε ξανά σε λίγο.'

/** Grades a solution. Rejects with a message that can be shown to the student. */
export async function gradeSolution(api: string, exerciseId: string, code: string): Promise<GradeResponse> {
  const data = await postJson(`${api}/api/grade`, { exercise_id: exerciseId, code }, GENERIC_ERROR)
  if (!Array.isArray(data?.results)) throw new Error(GENERIC_ERROR)
  return data as unknown as GradeResponse
}
