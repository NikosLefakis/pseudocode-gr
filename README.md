# ΓΛΩΣΣΑ Online — Διερμηνευτής Ψευδοκώδικα ΑΕΠΠ

Διαδικτυακό IDE για τον ψευδοκώδικα ΓΛΩΣΣΑ, ειδικά σχεδιασμένο για μαθητές Γ' Λυκείου που προετοιμάζονται για τις Πανελλήνιες εξετάσεις ΑΕΠΠ.

---

## Stack & Αρχιτεκτονική

| Επίπεδο | Τεχνολογία | Λόγος επιλογής |
|---------|-----------|----------------|
| **Frontend** | React 18 + TypeScript + Vite + Tailwind | Γρήγορο, type-safe, εξαιρετικό DX |
| **Editor** | Monaco Editor (VS Code engine) | Syntax highlighting + autocomplete για ΓΛΩΣΣΑ |
| **Backend** | Python FastAPI + Uvicorn | Ο interpreter είναι Python, φυσική επιλογή |
| **Interpreter** | Custom Python (lexer → parser → tree-walk) | Πλήρης υποστήριξη ΑΕΠΠ semantics |
| **Reverse Proxy** | nginx | Rate limiting, SSL termination, static files |
| **Container** | Docker Compose | Zero-config deployment |

## Αρχιτεκτονικό Διάγραμμα

```
┌─────────────────────────────────────────────────────┐
│  Browser                                            │
│  ┌─────────────────────────────────────────────┐   │
│  │  React App (Vite build)                     │   │
│  │  ├── Monaco Editor (ΓΛΩΣΣΑ syntax)          │   │
│  │  ├── Αρχεία, αναζήτηση, χρώματα             │   │
│  │  ├── Τερματικό, πίνακας τιμών, τεστ         │   │
│  │  ├── Διάγραμμα ροής, σύνδεσμος κοινοποίησης │   │
│  │  └── Βήμα βήμα, μεταβλητές                  │   │
│  └───────────────┬─────────────────────────────┘   │
└──────────────────┼──────────────────────────────────┘
                   │ HTTPS
┌──────────────────▼──────────────────────────────────┐
│  nginx (port 80/443)                                │
│  ├── /        → frontend:80 (static React)          │
│  ├── /api/*   → backend:8000 (FastAPI)              │
│  └── /ws/*    → backend:8000 (WebSocket)            │
└──────────┬──────────────────────────────────────────┘
           │
┌──────────▼──────────────────────────────────────────┐
│  FastAPI (Uvicorn, 4 workers)                       │
│  ├── WS   /ws/execute   → InteractiveSession        │
│  ├── POST /api/execute  → run_glossa()              │
│  ├── POST /api/validate → syntax check              │
│  ├── POST /api/flowchart → διαγράμματα ροής         │
│  ├── GET  /api/examples → bundled programs          │
│  └── GET  /api/health   → liveness probe            │
│                                                     │
│  Interpreter Pipeline:                              │
│  Source → Lexer → Token[] → Parser → AST           │
│                                    → Interpreter    │
│                                    → Output string  │
└─────────────────────────────────────────────────────┘
```

## ΓΛΩΣΣΑ — Υποστηριζόμενο Συντακτικό

```
ΠΡΟΓΡΑΜΜΑ Όνομα
ΣΤΑΘΕΡΕΣ          ! Σταθερές
  PI = 3.14159
ΜΕΤΑΒΛΗΤΕΣ        ! Δήλωση μεταβλητών
  ΑΚΕΡΑΙΕΣ: x, y
  ΠΡΑΓΜΑΤΙΚΕΣ: a
  ΧΑΡΑΚΤΗΡΕΣ: s
  ΛΟΓΙΚΕΣ: flag
ΠΙΝΑΚΕΣ            ! Πίνακες (1-based, μέγεθος αριθμός ή σταθερά)
  A[10]: ΑΚΕΡΑΙΕΣ
  B[3,4]: ΠΡΑΓΜΑΤΙΚΕΣ

ΑΡΧΗ
  x ← 5            ! Ανάθεση (← ή <-)
  ΔΙΑΒΑΣΕ y        ! Είσοδος
  ΓΡΑΨΕ x + y      ! Έξοδος

  ΑΝ x > 3 ΤΟΤΕ   ! Εντολή απόφασης
    ΓΡΑΨΕ 'Μεγάλο'
  ΑΛΛΙΩΣ
    ΓΡΑΨΕ 'Μικρό'
  ΤΕΛΟΣ_ΑΝ

  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 10 ΜΕ_ΒΗΜΑ 2  ! For loop
    ΓΡΑΨΕ i
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ

  ΟΣΟ x > 0 ΕΠΑΝΑΛΑΒΕ  ! While loop
    x ← x - 1
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ

  ΑΡΧΗ_ΕΠΑΝΑΛΗΨΗΣ       ! Repeat-Until
    x ← x + 1
  ΜΕΧΡΙΣ_ΟΤΟΥ x = 5

  ΚΑΛΕΣΕ Διαδικασια(x)  ! Κλήση διαδικασίας
  y ← Συνάρτηση(x)      ! Κλήση συνάρτησης

ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ
```

### Πεζά και κεφαλαία
Οι λέξεις-κλειδιά και οι ενσωματωμένες συναρτήσεις γράφονται με κεφαλαία ή πεζά, με ή χωρίς τόνους:
`ΔΙΑΒΑΣΕ`, `διαβασε` και `διάβασε` είναι η ίδια εντολή. Αν το πρόγραμμα δηλώνει μια τονισμένη λέξη ως
όνομα (π.χ. `ΧΑΡΑΚΤΗΡΕΣ: από`), τότε μέσα σε αυτό μένει όνομα.

### Τελεστές
| Κατηγορία | Τελεστές |
|-----------|---------|
| Αριθμητικοί | `+  -  *  /  ^  DIV  MOD` |
| Σύγκρισης | `=  <>  <  >  <=  >=` (και `≠  ≤  ≥`) |
| Λογικοί | `ΚΑΙ  Η (ή Ή)  ΟΧΙ` |
| Αλφαριθμητικοί | `&` (συνένωση) |

### Ενσωματωμένες Συναρτήσεις
`Α_Τ` `Τ_Α` `ΑΠΟ_Τ` `ΤΥΧΑΙΟΣ` `ΗΜ` `ΣΥΝ` `ΕΦ` `Τ_Ρ` `ΑΡΣ` `Α_Μ` `ΛΟΓ` `Ε` `ΜΗΚΟΣ` `ΚΕΦΑΛΑΙΑ` `ΠΕΖΑ`

Οι `ΗΜ`, `ΣΥΝ` και `ΕΦ` δέχονται γωνία σε **μοίρες**.

### Συντακτικές λεπτομέρειες
- `ΠΕΡΙΠΤΩΣΗ 5`, `ΠΕΡΙΠΤΩΣΗ 1, 3..9`, `ΠΕΡΙΠΤΩΣΗ < 10`, `ΠΕΡΙΠΤΩΣΗ 'α'..'ω'` — η `:` στο τέλος είναι προαιρετική.
- Μια γραμμή που αρχίζει με `&` συνεχίζει την προηγούμενη εντολή.
- Σκέτο `ΓΡΑΨΕ` τυπώνει κενή γραμμή.

### Έλεγχοι πριν και κατά την εκτέλεση
Πριν τρέξει το πρόγραμμα ελέγχονται οι δηλώσεις, οι τύποι, οι σταθερές και οι κλήσεις υποπρογραμμάτων
(`backend/interpreter/checker.py`). Κάθε υποπρόγραμμα βλέπει μόνο τις δικές του μεταβλητές, και οι παράμετροι
δηλώνονται στις `ΜΕΤΑΒΛΗΤΕΣ` του. Στην εκτέλεση, η χρήση μεταβλητής που δεν έχει πάρει τιμή είναι σφάλμα.

Κάθε μήνυμα λάθους λέει τι δεν πάει καλά και τι να γράψει ο μαθητής, χωρίς να επαναλαμβάνει τη γραμμή του: τη δείχνει η εφαρμογή.

## Εφαρμογή για υπολογιστή (`desktop/`)

Το ίδιο IDE σε δικό του παράθυρο ([pywebview](https://pywebview.flowrl.com)), για macOS και Windows.
Δουλεύει χωρίς ίντερνετ: έχει μέσα Python, τον διερμηνευτή του `backend/`, τον editor και τις γραμματοσειρές.
Το πακέτο φτιάχνεται από τα `frontend/` και `backend/`, δεν υπάρχει δεύτερο αντίγραφο του κώδικα.

| Αρχείο | Τι κάνει |
|--------|----------|
| `app.py` | Το παράθυρο και τα ελληνικά του μενού |
| `server.py` | Σελίδα και API στο `127.0.0.1:27813`, κλειστά σε άλλες ιστοσελίδες |
| `scripts/build-renderer.js` | Χτίζει το `frontend/` για χρήση χωρίς ίντερνετ |
| `pseudocode.spec` | Το πακέτο (PyInstaller) |

Χρειάζονται Node 22 και [uv](https://docs.astral.sh/uv/). Από τον φάκελο `desktop/`:

```bash
node scripts/build-renderer.js
uv run app.py                                      # άνοιγμα χωρίς πακέτο
uv run pytest tests
uv run pyinstaller pseudocode.spec --noconfirm     # dist/Pseudocode.app, ή φάκελος dist/Pseudocode
```

Το PyInstaller φτιάχνει πακέτο μόνο για το σύστημα όπου τρέχει. Και για τα δύο μαζί υπάρχει το
`.github/workflows/desktop.yml` (GitHub → Actions → Desktop app → Run workflow).
Τα πακέτα δεν έχουν ψηφιακή υπογραφή εκδότη, άρα macOS και Windows προειδοποιούν στο πρώτο άνοιγμα.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/execute` | Εκτέλεση κώδικα ΓΛΩΣΣΑ |
| `POST` | `/api/validate` | Έλεγχος σύνταξης, δηλώσεων και τύπων (χωρίς εκτέλεση) |
| `GET` | `/api/examples` | Βιβλιοθήκη παραδειγμάτων |
| `GET` | `/api/health` | Liveness probe |
| `WS` | `/ws/execute` | Διαδραστική εκτέλεση, βήμα βήμα και με σημεία διακοπής |

### POST /api/execute
```json
// Request
{ "code": "ΠΡΟΓΡΑΜΜΑ...", "inputs": ["5", "10"] }

// Response
{ "success": true, "output": "15\n", "error": null, "error_line": 0, "time_ms": 2.3 }
```

### WS /ws/execute
```json
// Πρώτο μήνυμα (τα breakpoints και stepping είναι προαιρετικά)
{ "code": "ΠΡΟΓΡΑΜΜΑ...", "breakpoints": [7], "stepping": false }

// Από τον browser όσο τρέχει
{ "type": "input", "value": "5" }
{ "type": "step", "breakpoints": [7] }      // μία εντολή
{ "type": "continue", "breakpoints": [7] }  // ως το επόμενο σημείο διακοπής

// Από τον διακομιστή
{ "type": "output", "text": "15\n" }
{ "type": "input_request", "line": 6 }
{ "type": "paused", "line": 7, "check": "1 <= 5", "scope": "", "variables": [{ "name": "x", "type": "INT", "value": "5" }] }
{ "type": "done", "success": true, "scope": "", "variables": [] }
```

## Εκκίνηση (Development)

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend (νέο terminal)
cd frontend
npm ci
npm run dev      # http://localhost:5173
```

### Δομή του frontend
- `src/App.tsx`: αρχική σελίδα ή περιβάλλον εργασίας (`src/Ide.tsx`)· `src/components/`: η εμφάνιση.
- `src/profiles.ts`: προφίλ μαθητών στο `localStorage`, χωρίς κωδικό και χωρίς διακομιστή. Χωρίς προφίλ όλα δουλεύουν το ίδιο.
- `src/programs.ts`: τα προγράμματα κάθε μαθητή· `src/files.ts`: κατέβασμα και άνοιγμα `.gls`· `src/backup.ts`: ολόκληρο προφίλ σε αρχείο.
- `src/theme.ts`, `workspace.ts`, `runState.ts`, `explain.ts`, `shortcuts.ts`: λογική χωρίς React, με τεστ στο `tests/`.
- `src/downloads.ts`: τα κουμπιά λήψης της αρχικής σελίδας. Οι διευθύνσεις έρχονται από το `.env`, στα `VITE_DOWNLOAD_MAC`
  και `VITE_DOWNLOAD_WINDOWS`. Όποιο λείπει γράφει «Ετοιμάζεται».
- `src/hooks.ts`: WebSocket, χρώματα και συντομεύσεις μέσα στο React.

## Tests

```bash
# Backend
cd backend
pip install -r requirements-dev.txt
python -m pytest

# Frontend (Node 22.18+)
cd frontend
npm test
```

## Deploy (Production)

```bash
docker compose up -d --build
# Η εφαρμογή εκτελείται στο http://localhost:80
```

Για HTTPS, τοποθέτησε τα πιστοποιητικά SSL στον φάκελο `ssl/` και
ενημέρωσε το `nginx.conf` αναλόγως.

### Λογαριασμοί (προαιρετικό)

Χωρίς `DATABASE_URL` όλα δουλεύουν όπως πριν και η σύνδεση δεν εμφανίζεται πουθενά. Οι μεταβλητές μπαίνουν στο περιβάλλον
του backend, ποτέ στον κώδικα:

| Μεταβλητή | Τι είναι |
|---|---|
| `DATABASE_URL` | Διεύθυνση PostgreSQL. Οι πίνακες φτιάχνονται μόνοι τους στην πρώτη χρήση. |
| `RESEND_API_KEY`, `MAIL_FROM`, `SITE_URL` | Για το «Ξέχασα τον κωδικό»: κλειδί του [Resend](https://resend.com), αποστολέας από δικό σου domain, διεύθυνση του site. Αν λείπει κάποια, η επιλογή δεν εμφανίζεται. |

Το cookie της σύνδεσης πρέπει να ανήκει στο ίδιο domain με τη σελίδα. Στο Vercel το κάνει ο κανόνας `/api/account` του
`frontend/vercel.json`: αν αλλάξει η διεύθυνση του backend, άλλαξέ την κι εκεί.

Τοπικά, με SQLite:

```bash
cd backend && DATABASE_URL=sqlite:////tmp/pseudocode-dev.db uvicorn main:app --port 8000
```

Τα tests τρέχουν σε SQLite. Για PostgreSQL δώσε `TEST_DATABASE_URL` με μια **άδεια** βάση, γιατί σβήνουν τους πίνακές της.

## Ασφάλεια Production

- **Rate limiting:** 30 αιτήσεις/λεπτό ανά IP, 120 εκτελέσεις/λεπτό από τον editor (`backend/guards.py`)
- **Timeout:** Εκτέλεση τερματίζεται μετά από 200.000 βήματα ή 5 δευτερόλεπτα επεξεργαστή
- **Max output:** 5.000 χαρακτήρες εξόδου
- **CORS:** Μόνο το `https://pseudocode-gr.vercel.app`. Σε άλλο domain άλλαξε το `allow_origins` στο `backend/main.py`
- **CSP:** Στο `frontend/vercel.json`. Κάθε νέα εξωτερική διεύθυνση (API, fonts, scripts) πρέπει να προστεθεί εκεί, αλλιώς ο browser την μπλοκάρει
- **IP επισκέπτη:** Από την `CF-Connecting-IP` στο Render και την `X-Real-IP` πίσω από το `nginx.conf`. Με άλλον proxy άλλαξε το `client_ip` στο `backend/guards.py`
- **Input validation:** Pydantic + max_length σε όλα τα fields
