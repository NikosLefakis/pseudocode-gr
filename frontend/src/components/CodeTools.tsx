import { PanelButton } from './ui'

/** Ό,τι γίνεται με τον κώδικα οποιουδήποτε αρχείου, δικού του ή έτοιμου. */
export const CodeTools = ({ onFlowchart, onShare }: { onFlowchart: () => void; onShare: () => void }) => (
  <section aria-label="Εργαλεία κώδικα" className="space-y-2">
    <PanelButton className="w-full" onClick={onFlowchart}>Διάγραμμα ροής</PanelButton>
    <PanelButton className="w-full" onClick={onShare}>Κοινοποίηση με σύνδεσμο</PanelButton>
  </section>
)
