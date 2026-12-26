import { useEffect, useState } from 'react'
import { API, IS_DESKTOP } from '../config'

const surface = 'var(--side)', surface2 = 'var(--edit)', border = 'var(--rule)'
const text = 'var(--ink)', text2 = 'var(--ink)', text3 = 'var(--mute)'

const PORTFOLIO = 'https://nikoslefakis.vercel.app'

export type InfoPage = 'terms' | 'privacy' | 'cookies' | 'credits' | 'contact'

interface FooterModalProps {
  which: InfoPage
  onClose: () => void
  onSwitchTo: (m: FooterModalProps['which']) => void
}

const FOOTER_CONTENT: Record<Exclude<FooterModalProps['which'], 'contact' | 'credits'>, { title: string; body: JSX.Element }> = {
  terms: {
    title: 'Όροι Χρήσης',
    body: (
      <div className="space-y-4 text-sm leading-relaxed">
        <p>Η πλατφόρμα <strong>ΓΛΩΣΣΑ Online</strong> είναι ένα δωρεάν εκπαιδευτικό εργαλείο που απευθύνεται σε μαθητές Λυκείου και υποψηφίους Πανελληνίων Εξετάσεων που επιθυμούν να εξασκηθούν στον ψευδοκώδικα της ΑΕΠΠ.</p>
        <h3 className="font-semibold text-sm">1. Αποδοχή Όρων</h3>
        <p>Η χρήση της πλατφόρμας συνεπάγεται την πλήρη αποδοχή των παρόντων Όρων Χρήσης. Εάν δεν συμφωνείτε, παρακαλούμε να απέχετε από τη χρήση της.</p>
        <h3 className="font-semibold text-sm">2. Εκπαιδευτικός Σκοπός</h3>
        <p>Η πλατφόρμα προορίζεται αποκλειστικά για εκπαιδευτικούς σκοπούς. Ο κώδικας που εκτελείται τρέχει σε απομονωμένο περιβάλλον (sandbox) και δεν αποθηκεύεται μόνιμα.</p>
        <h3 className="font-semibold text-sm">3. Αποποίηση Ευθύνης</h3>
        <p>Η πλατφόρμα παρέχεται «ως έχει» χωρίς καμία εγγύηση ακρίβειας ή αδιάλειπτης λειτουργίας. Ο δημιουργός δεν φέρει ευθύνη για τυχόν λάθη στα αποτελέσματα εκτέλεσης ή αξιολόγησης.</p>
        <h3 className="font-semibold text-sm">4. Πνευματική Ιδιοκτησία</h3>
        <p>Το σύνολο του λογισμικού, της σχεδίασης και του περιεχομένου αποτελεί πνευματική ιδιοκτησία του δημιουργού. Απαγορεύεται η αναπαραγωγή ή εμπορική εκμετάλλευση χωρίς γραπτή άδεια.</p>
        <h3 className="font-semibold text-sm">5. Τροποποίηση Όρων</h3>
        <p>Ο δημιουργός διατηρεί το δικαίωμα τροποποίησης των παρόντων όρων. Η συνέχιση χρήσης της πλατφόρμας μετά από τροποποίηση συνεπάγεται αποδοχή των νέων όρων.</p>
      </div>
    ),
  },
  privacy: {
    title: 'Πολιτική Απορρήτου',
    body: (
      <div className="space-y-4 text-sm leading-relaxed">
        <p>Η προστασία των προσωπικών σας δεδομένων αποτελεί προτεραιότητα. Η παρούσα Πολιτική Απορρήτου περιγράφει ποιες πληροφορίες συλλέγονται και πώς χρησιμοποιούνται, σε συμμόρφωση με τον <strong>Γενικό Κανονισμό Προστασίας Δεδομένων (GDPR — Κανονισμός ΕΕ 2016/679)</strong>.</p>
        <h3 className="font-semibold text-sm">1. Δεδομένα που συλλέγονται</h3>
        <p>Η πλατφόρμα <strong>δεν συλλέγει</strong> προσωπικά δεδομένα (ονόματα, e-mail, διευθύνσεις IP ή cookies τρίτων). Δεν απαιτείται εγγραφή ή σύνδεση.</p>
        <p>Τα προγράμματα, οι λυμένες ασκήσεις, τα χρώματά σας και το όνομα του προφίλ, αν φτιάξετε, αποθηκεύονται <strong>μόνο στον browser σας</strong>. Το όνομα του προφίλ δεν στέλνεται στον διακομιστή. Το προφίλ δεν έχει κωδικό, άρα μπορεί να το ανοίξει όποιος χρησιμοποιεί την ίδια συσκευή. Το διαγράφετε από το «Προφίλ». Τα αντίγραφα που κατεβάζετε μένουν όπου τα αποθηκεύσετε.</p>
        <h3 className="font-semibold text-sm">2. Κώδικας & Εκτέλεση</h3>
        <p>Ο κώδικας που υποβάλλεται για εκτέλεση ή αξιολόγηση επεξεργάζεται στιγμιαία στον διακομιστή και <strong>δεν αποθηκεύεται</strong> σε βάση δεδομένων ούτε κοινοποιείται σε τρίτους.</p>
        <h3 className="font-semibold text-sm">3. Τεχνικά Δεδομένα</h3>
        <p>Ενδέχεται να καταγράφονται ανώνυμα τεχνικά δεδομένα (π.χ. τύπος προγράμματος περιήγησης) αποκλειστικά για τη διασφάλιση της σωστής λειτουργίας της υπηρεσίας.</p>
        <h3 className="font-semibold text-sm">4. Δικαιώματά σας</h3>
        <p>Βάσει GDPR έχετε δικαίωμα πρόσβασης, διόρθωσης και διαγραφής δεδομένων. Δεδομένου ότι δεν αποθηκεύουμε προσωπικά δεδομένα, τα δικαιώματα αυτά ικανοποιούνται εκ προοιμίου.</p>
        <h3 className="font-semibold text-sm">5. Επικοινωνία</h3>
        <p>Για ερωτήματα σχετικά με το απόρρητο επικοινωνήστε με τον υπεύθυνο επεξεργασίας: <strong><a href={PORTFOLIO} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--kw)', textDecoration: 'underline' }}>Νίκος Λεφάκης</a></strong>.</p>
      </div>
    ),
  },
  cookies: {
    title: 'Πολιτική Cookies',
    body: (
      <div className="space-y-4 text-sm leading-relaxed">
        <p>Η παρούσα πολιτική εξηγεί τη χρήση cookies στην πλατφόρμα <strong>ΓΛΩΣΣΑ Online</strong>, σύμφωνα με την Οδηγία 2009/136/ΕΚ (ePrivacy) και τον GDPR.</p>
        <h3 className="font-semibold text-sm">1. Τι είναι τα Cookies</h3>
        <p>Τα cookies είναι μικρά αρχεία κειμένου που αποθηκεύονται στη συσκευή σας από το πρόγραμμα περιήγησης κατά την επίσκεψή σας σε έναν ιστότοπο.</p>
        <h3 className="font-semibold text-sm">2. Cookies που χρησιμοποιούμε</h3>
        <p>Χρησιμοποιούμε <strong>αποκλειστικά τεχνικά/λειτουργικά cookies</strong> που είναι απολύτως απαραίτητα για τη σωστή λειτουργία της πλατφόρμας (π.χ. αποθήκευση θέματος εμφάνισης, μεγέθους γραμματοσειράς). Αυτά τα cookies <strong>δεν απαιτούν τη συγκατάθεσή σας</strong> βάσει νόμου.</p>
        <p>Τα προφίλ και ο κώδικάς σας αποθηκεύονται στην τοπική μνήμη του browser (localStorage), όχι σε cookies.</p>
        <h3 className="font-semibold text-sm">3. Cookies Τρίτων</h3>
        <p>Η πλατφόρμα <strong>δεν χρησιμοποιεί</strong> cookies τρίτων, cookies διαφήμισης, cookies ανάλυσης συμπεριφοράς (analytics) ή cookies κοινωνικών δικτύων.</p>
        <h3 className="font-semibold text-sm">4. Διαχείριση Cookies</h3>
        <p>Μπορείτε να διαγράψετε ή να απενεργοποιήσετε τα cookies μέσω των ρυθμίσεων του προγράμματος περιήγησής σας. Ωστόσο, αυτό ενδέχεται να επηρεάσει ορισμένες λειτουργίες της πλατφόρμας.</p>
      </div>
    ),
  },
}

const DESKTOP_PRIVACY = (
  <div className="space-y-4 text-sm leading-relaxed">
    <p>Η εφαρμογή δουλεύει χωρίς σύνδεση στο ίντερνετ. Ο κώδικας εκτελείται και ελέγχεται <strong>στον υπολογιστή σας</strong> και δεν στέλνεται πουθενά.</p>
    <p>Τα προφίλ, ο κώδικας, οι λυμένες ασκήσεις και τα χρώματα αποθηκεύονται μόνο σε αυτόν τον υπολογιστή. Τα προφίλ δεν έχουν κωδικό, άρα μπορεί να τα ανοίξει όποιος τον χρησιμοποιεί. Τα διαγράφετε από το «Προφίλ». Τα αντίγραφα που κατεβάζετε μένουν όπου τα αποθηκεύσετε.</p>
  </div>
)

function ContactForm({ onClose }: Pick<FooterModalProps, 'onClose'>) {
  const [name, setName]       = useState('')
  const [email, setEmail]     = useState('')
  const [msg, setMsg]         = useState('')
  const [status, setStatus]   = useState<'idle'|'sending'|'ok'|'err'>('idle')

  const send = async () => {
    if (!name.trim() || !msg.trim()) return
    setStatus('sending')
    try {
      const r = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message: msg }),
      })
      setStatus(r.ok ? 'ok' : 'err')
    } catch { setStatus('err') }
  }

  if (status === 'ok') return (
    <div className="flex flex-col items-center gap-3 py-8 text-center">
      <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'var(--hover)', color: 'var(--ok)' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="w-6 h-6" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>
      </div>
      <p className="font-semibold" style={{ color: text }}>Το μήνυμά σου στάλθηκε!</p>
      <p className="text-sm" style={{ color: text3 }}>Θα επικοινωνήσω μαζί σου σύντομα.</p>
      <button onClick={onClose} className="mt-2 px-5 py-2 rounded-lg text-sm font-medium" style={{ background: 'var(--go)', color: 'var(--on-go)' }}>Κλείσιμο</button>
    </div>
  )

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: text3 }}>Όνομα *</label>
        <input value={name} onChange={e => setName(e.target.value)}
          placeholder="Το όνομά σου"
          className="w-full px-3 py-2 rounded-lg border text-sm outline-none transition-all"
          style={{ background: surface2, borderColor: border, color: text }}
          onFocus={e => (e.target.style.borderColor = 'var(--kw)')}
          onBlur={e => (e.target.style.borderColor = border)}
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: text3 }}>Email <span className="opacity-50">(προαιρετικό)</span></label>
        <input value={email} onChange={e => setEmail(e.target.value)}
          type="email" placeholder="email@example.com"
          className="w-full px-3 py-2 rounded-lg border text-sm outline-none transition-all"
          style={{ background: surface2, borderColor: border, color: text }}
          onFocus={e => (e.target.style.borderColor = 'var(--kw)')}
          onBlur={e => (e.target.style.borderColor = border)}
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1" style={{ color: text3 }}>Μήνυμα *</label>
        <textarea value={msg} onChange={e => setMsg(e.target.value)}
          rows={4} placeholder="Γράψε το μήνυμά σου..."
          className="w-full px-3 py-2 rounded-lg border text-sm outline-none transition-all resize-none"
          style={{ background: surface2, borderColor: border, color: text, fontFamily: 'inherit' }}
          onFocus={e => (e.target.style.borderColor = 'var(--kw)')}
          onBlur={e => (e.target.style.borderColor = border)}
        />
      </div>
      {status === 'err' && (
        <p className="text-xs" style={{ color: 'var(--bad)' }}>Κάτι πήγε στραβά. Δοκίμασε ξανά.</p>
      )}
      <div className="flex items-center justify-between pt-1">
        <p className="text-xs" style={{ color: text3 }}>
          Ή επικοινώνησε μέσω{' '}
          <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--kw)' }}>portfolio</a>
        </p>
        <button onClick={send} disabled={status === 'sending' || !name.trim() || !msg.trim()}
          className="px-5 py-2 rounded-lg text-sm font-medium transition-opacity disabled:opacity-40"
          style={{ background: 'var(--go)', color: 'var(--on-go)' }}>
          {status === 'sending' ? 'Αποστολή…' : 'Αποστολή'}
        </button>
      </div>
    </div>
  )
}

function CreditsBody({ onReport }: { onReport: () => void }) {
  return (
    <div className="space-y-4 text-sm leading-relaxed">
      {/* Creator card */}
      <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer"
        className="flex items-center gap-3 p-3 rounded-xl border transition-opacity hover:opacity-80"
        style={{ borderColor: 'var(--rule)', background: 'var(--hover)', textDecoration: 'none' }}>
        <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold shrink-0" style={{ background: 'var(--hover)', color: 'var(--kw)' }}>Ν</div>
        <div className="flex-1">
          <div className="font-semibold" style={{ color: 'var(--kw)' }}>Νίκος Λεφάκης</div>
          <div className="text-xs opacity-70">Δημιουργός & Προγραμματιστής</div>
        </div>
        <svg viewBox="0 0 24 24" fill="none" stroke="var(--kw)" strokeWidth="2" strokeLinecap="round" className="w-4 h-4 opacity-60" aria-hidden="true">
          <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>
        </svg>
      </a>

      <p style={{ color: text3 }}>Η πλατφόρμα <strong style={{ color: text }}>pseudocode.gr</strong> αναπτύχθηκε εθελοντικά για κάθε μαθητή που προετοιμάζεται για τις Πανελλήνιες ΑΕΠΠ — δωρεάν, χωρίς διαφημίσεις.</p>

      <a href={PORTFOLIO} target="_blank" rel="noopener noreferrer"
        className="flex items-center gap-2 text-sm transition-opacity hover:opacity-80"
        style={{ color: 'var(--kw)' }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
          <circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20"/>
        </svg>
        nikoslefakis.vercel.app
      </a>

      {/* Report bug section */}
      <div className="rounded-xl border p-3" style={{ borderColor: border, background: surface2 }}>
        <div className="text-xs font-semibold uppercase tracking-wider opacity-50 mb-2" style={{ color: text }}>Αναφορά Τεχνικού Προβλήματος</div>
        <p className="text-xs mb-3" style={{ color: text3 }}>Εντόπισες κάποιο σφάλμα ή έχεις πρόταση βελτίωσης; {IS_DESKTOP ? 'Θα με βρεις στη σελίδα μου, στον σύνδεσμο από πάνω.' : 'Στείλε μήνυμα και θα το εξετάσω άμεσα.'}</p>
        {!IS_DESKTOP && <button onClick={onReport}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
          style={{ background: 'var(--hover)', color: 'var(--kw)', border: '1px solid var(--rule)' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          Αναφορά Προβλήματος
        </button>}
      </div>

      <p className="text-xs opacity-30 pt-1">© {new Date().getFullYear()} pseudocode.gr</p>
    </div>
  )
}

export function FooterModal({ which, onClose, onSwitchTo }: FooterModalProps) {
  const isContact = which === 'contact'
  const isCredits = which === 'credits'
  const content   = (!isContact && !isCredits) ? FOOTER_CONTENT[which as Exclude<typeof which, 'contact'|'credits'>] : null
  const title     = isContact ? 'Επικοινωνία' : isCredits ? 'Αναφορά' : content!.title

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  return (
    <div
      role="dialog" aria-modal="true" aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="fade-in rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl border overflow-hidden"
        style={{ background: surface, borderColor: border }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b shrink-0" style={{ borderColor: border, background: surface2 }}>
          <h2 className="text-sm font-bold" style={{ color: text }}>{title}</h2>
          <button onClick={onClose} aria-label="Κλείσιμο"
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-opacity hover:opacity-70"
            style={{ background: 'var(--hover)', color: text3 }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="w-3.5 h-3.5" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-5 py-4" style={{ color: text2 }}>
          {isContact
            ? <ContactForm onClose={onClose} />
            : isCredits
              ? <CreditsBody onReport={() => onSwitchTo('contact')} />
              : IS_DESKTOP ? DESKTOP_PRIVACY : content!.body
          }
        </div>

        {/* Footer (only for non-contact modals) */}
        {!isContact && (
          <div className="px-5 py-3 border-t shrink-0 flex justify-end" style={{ borderColor: border, background: surface2 }}>
            <button onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-sm font-medium transition-opacity hover:opacity-80"
              style={{ background: 'var(--go)', color: 'var(--on-go)' }}>
              Κατανοώ
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
