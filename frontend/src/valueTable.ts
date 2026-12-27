/** Μία εντολή που άλλαξε κάτι, όπως τη στέλνει το backend/value_table.py. */
export interface TableRow { line: number; scope: string; values: Record<string, string | null>; output: string }
export interface TableColumn { scope: string; name: string }

/** Οι στήλες με τη σειρά που πήραν τιμή, πρώτα του υποπρογράμματος που ξεκίνησε πρώτο. */
export function columnsOf(rows: TableRow[]): TableColumn[] {
  const scopes = new Map<string, Set<string>>()
  for (const { scope, values } of rows) {
    if (!scopes.has(scope)) scopes.set(scope, new Set())
    for (const name of Object.keys(values)) scopes.get(scope)!.add(name)
  }
  return [...scopes].flatMap(([scope, names]) => [...names].map(name => ({ scope, name })))
}
