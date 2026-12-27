export const CONNECTION_ERROR = 'Δεν υπάρχει σύνδεση. Δοκίμασε ξανά σε λίγο.'

/** Η απάντηση του διακομιστή. Σηκώνει Error με μήνυμα που μπορεί να δει ο μαθητής. */
export async function postJson(url: string, body: object, genericError: string): Promise<Record<string, unknown> | null> {
  let res: Response
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  } catch {
    throw new Error(CONNECTION_ERROR)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(typeof data?.detail === 'string' ? data.detail : genericError)
  return data
}
