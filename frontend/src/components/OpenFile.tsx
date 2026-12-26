import { useRef, useState, type ReactNode } from 'react'

/** Κουμπί που διαβάζει ένα αρχείο του υπολογιστή. Το onFile σηκώνει Error όταν το αρχείο δεν κάνει. */
export function OpenFile({ onFile, className, children }: {
  onFile: (bytes: ArrayBuffer, fileName: string) => void; className: string; children: ReactNode
}) {
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState('')
  const read = async (file?: File) => {
    if (!file) return
    setProblem('')
    try { onFile(await file.arrayBuffer(), file.name) }
    catch (e) { setProblem(e instanceof Error ? e.message : 'Το αρχείο δεν διαβάστηκε.') }
  }
  return (
    <>
      {/* Χωρίς accept: κινητά και macOS δεν γνωρίζουν το .gls και θα το έδειχναν γκρίζο */}
      <input ref={input} type="file" hidden onChange={e => { void read(e.target.files?.[0]); e.target.value = '' }} />
      <button type="button" onClick={() => input.current?.click()} className={className}>{children}</button>
      {problem && <p role="alert" className="col-span-full text-sm text-bad">{problem}</p>}
    </>
  )
}
