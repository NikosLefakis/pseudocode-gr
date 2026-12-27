# -*- coding: utf-8 -*-
"""
FastAPI backend for the ΓΛΩΣΣΑ online IDE.
POST /api/execute   – run pseudocode
POST /api/validate  – syntax-check only
POST /api/flowchart – boxes of the program's flowcharts
GET  /api/examples  – return example programs
GET  /api/health    – liveness probe
/api/account/*      – optional accounts, see accounts/api.py
"""

from __future__ import annotations
import asyncio
import concurrent.futures
import os
import time
import logging
from typing import List, Optional

from fastapi import FastAPI, Request, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.requests import HTTPConnection
from pydantic import BaseModel, Field

from interpreter import LexerError, ParseError, compile_glossa, run_glossa
from interactive import InteractiveSession, done_event
from exercises import EXERCISES
from flowchart import FlowchartTooBig, flowcharts

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("glossa")

app = FastAPI(
    title="ΓΛΩΣΣΑ Online IDE",
    description="Web interpreter for Greek high-school ΑΕΠΠ pseudocode",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://pseudocode.gr",
        "https://www.pseudocode.gr",
        # local dev
        "http://localhost:5173",
        "http://localhost:3000",
    ],
    allow_origin_regex=r"https://pseudocode-gr.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Simple in-memory rate limiter ──────────────────────────────────────────────
from collections import defaultdict
_rate: dict[str, list[float]] = defaultdict(list)
RATE_WINDOW   = 60   # seconds
RATE_MAX_REQS = 30   # per window per IP
MAX_CODE_LENGTH = 50_000

def _client_ip(conn: HTTPConnection) -> str:
    """Client address behind nginx (X-Real-IP) or Render (X-Forwarded-For).
    Without this, every user behind the proxy would share one rate limit."""
    forwarded = conn.headers.get("x-real-ip") or conn.headers.get("x-forwarded-for", "").split(",")[0]
    return forwarded.strip() or (conn.client.host if conn.client else "unknown")

def _check_rate(ip: str, max_reqs: Optional[int] = None):
    now = time.time()
    reqs = [t for t in _rate[ip] if now - t < RATE_WINDOW]
    if len(reqs) >= (max_reqs or RATE_MAX_REQS):
        raise HTTPException(status_code=429,
                            detail=f"Πάτησες πολλές φορές σε λίγη ώρα. Περίμενε {RATE_WINDOW} δευτερόλεπτα.")
    reqs.append(now)
    _rate[ip] = reqs


# ── Λογαριασμοί ────────────────────────────────────────────────────────────────
# Υπάρχουν μόνο όπου υπάρχει βάση. Στην εφαρμογή υπολογιστή δεν φορτώνεται καν ο κώδικάς τους.
if os.environ.get("DATABASE_URL"):
    from sqlalchemy.exc import OperationalError
    from accounts.api import make_router
    from accounts.store import AccountStore

    app.include_router(make_router(AccountStore(os.environ["DATABASE_URL"]), _client_ip))

    @app.exception_handler(OperationalError)
    def database_down(_request: Request, error: OperationalError):
        logger.error("database: %s", error.orig)
        return JSONResponse({"detail": "Ο λογαριασμός σου δεν είναι διαθέσιμος αυτή τη στιγμή. Δοκίμασε ξανά σε λίγο."}, 503)
else:
    @app.get("/api/account")
    def no_accounts():
        return {"enabled": False, "can_reset": False, "account": None}


# ── Schemas ────────────────────────────────────────────────────────────────────
class ExecuteRequest(BaseModel):
    code:   str   = Field(..., max_length=MAX_CODE_LENGTH)
    inputs: List[str] = Field(default_factory=list, max_length=200)

class ExecuteResponse(BaseModel):
    success:    bool
    output:     str
    error:      Optional[str]
    error_line: int
    time_ms:    float


# ── Endpoints ──────────────────────────────────────────────────────────────────
@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/execute", response_model=ExecuteResponse)
async def execute(req: ExecuteRequest, request: Request):
    ip = _client_ip(request)
    _check_rate(ip)

    t0 = time.perf_counter()
    result = run_glossa(req.code, req.inputs)
    elapsed = (time.perf_counter() - t0) * 1000

    logger.info("execute ip=%s success=%s time=%.1fms", ip, result["success"], elapsed)
    return ExecuteResponse(
        success    = result["success"],
        output     = result["output"],
        error      = result.get("error"),
        error_line = result.get("error_line", 0),
        time_ms    = round(elapsed, 1),
    )


@app.post("/api/validate")
async def validate(req: ExecuteRequest, request: Request):
    """Check syntax, declarations and types — does not execute."""
    try:
        compile_glossa(req.code)
        return {"valid": True, "error": None, "error_line": 0}
    except (LexerError, ParseError) as e:
        return {"valid": False, "error": e.greek_message, "error_line": e.line}


@app.get("/api/examples")
def examples():
    return {"examples": EXAMPLES}


@app.get("/api/exercises")
def get_exercises():
    """Return all exercises (without test case expected outputs — keep them hidden)."""
    public = []
    for ex in EXERCISES:
        public.append({
            "id":          ex["id"],
            "title":       ex["title"],
            "category":    ex["category"],
            "difficulty":  ex["difficulty"],
            "description": ex["description"],
            "starter_code": ex["starter_code"],
            "test_count":  len(ex["test_cases"]),
        })
    return {"exercises": public}


class CodeRequest(BaseModel):
    code: str = Field(..., max_length=MAX_CODE_LENGTH)


@app.post("/api/flowchart")
def flowchart(req: CodeRequest, request: Request):
    """Flowcharts of the main program and its subprograms, or what is wrong with the code."""
    _check_rate(_client_ip(request))
    try:
        # JSONResponse: ο έλεγχος του FastAPI ξαναμπαίνει σε κάθε επίπεδο και δεν αντέχει πολλά ΑΛΛΙΩΣ_ΑΝ
        return JSONResponse({"charts": flowcharts(compile_glossa(req.code)), "error": None, "error_line": 0})
    except (LexerError, ParseError) as e:
        return {"charts": [], "error": e.greek_message, "error_line": e.line}
    except FlowchartTooBig as e:
        return {"charts": [], "error": str(e), "error_line": 0}


class GradeRequest(BaseModel):
    exercise_id: str
    code: str = Field(..., max_length=MAX_CODE_LENGTH)

class TestResult(BaseModel):
    index: int
    passed: bool
    output: str
    expected: str

class GradeResponse(BaseModel):
    passed: int
    total: int
    results: List[TestResult]

def explain(result: dict) -> str:
    """Το λάθος μαζί με τη γραμμή του, για τον πίνακα των τεστ που δεν έχει δική της στήλη."""
    line = result["error_line"]
    return f"Γραμμή {line}: {result['error']}" if line else result["error"]


@app.post("/api/grade", response_model=GradeResponse)
async def grade(req: GradeRequest, request: Request):
    """Run code against exercise test cases and return pass/fail per test."""
    ip = _client_ip(request)
    _check_rate(ip)

    # Find the exercise
    exercise = next((e for e in EXERCISES if e["id"] == req.exercise_id), None)
    if not exercise:
        raise HTTPException(status_code=404, detail="Αυτή η άσκηση δεν υπάρχει.")

    results = []
    passed = 0

    for i, tc in enumerate(exercise["test_cases"]):
        result = run_glossa(req.code, tc["inputs"])
        # Normalize: strip each line, remove trailing empty lines
        def normalize(s: str) -> str:
            lines = [l.rstrip() for l in s.rstrip("\n").split("\n")]
            return "\n".join(lines)

        got      = normalize(result.get("output", ""))
        expected = normalize(tc["expected"])

        ok = result["success"] and got == expected
        if ok:
            passed += 1

        results.append(TestResult(
            index=i,
            passed=ok,
            output=got if result["success"] else explain(result),
            expected=expected,
        ))

    logger.info("grade exercise=%s ip=%s passed=%d/%d",
                req.exercise_id, ip, passed, len(results))

    return GradeResponse(passed=passed, total=len(results), results=results)


# ── Contact form ──────────────────────────────────────────────────────────────
import json as _json
from pathlib import Path as _Path
from datetime import datetime as _dt

class ContactRequest(BaseModel):
    name:    str = Field(..., min_length=1, max_length=100)
    email:   str = Field("", max_length=200)
    message: str = Field(..., min_length=1, max_length=2000)

_CONTACT_FILE = _Path(__file__).parent / "contacts.jsonl"

@app.post("/api/contact")
async def contact(req: ContactRequest):
    entry = {
        "ts":      _dt.utcnow().isoformat(),
        "name":    req.name,
        "email":   req.email,
        "message": req.message,
    }
    try:
        with _CONTACT_FILE.open("a", encoding="utf-8") as f:
            f.write(_json.dumps(entry, ensure_ascii=False) + "\n")
    except Exception as e:
        logger.error("contact write error: %s", e)
        raise HTTPException(status_code=500, detail="Το μήνυμα δεν στάλθηκε. Δοκίμασε ξανά.")
    logger.info("contact from=%s email=%s", req.name, req.email)
    return {"ok": True}


# ── WebSocket interactive execution ────────────────────────────────────────────
MAX_SESSIONS        = 100   # ταυτόχρονες εκτελέσεις· κάθε μία κρατά ένα thread
MAX_SESSIONS_PER_IP = 40    # χωράει μια σχολική τάξη πίσω από κοινή IP
WS_RATE_MAX_REQS    = 120   # ανά RATE_WINDOW ανά IP
START_TIMEOUT       = 10    # δευτερόλεπτα αναμονής για το πρώτο μήνυμα

_ws_executor = concurrent.futures.ThreadPoolExecutor(max_workers=MAX_SESSIONS)
_active_sessions: dict[str, int] = defaultdict(int)


def _session_rejection(ip: str, code: object) -> Optional[str]:
    """Greek reason why this run must not start, or None if it may."""
    if not isinstance(code, str):
        return "Ο κώδικας δεν έφτασε σωστά. Δοκίμασε ξανά."
    if len(code) > MAX_CODE_LENGTH:
        return f"Ο κώδικας είναι πολύ μεγάλος (το όριο είναι {MAX_CODE_LENGTH} χαρακτήρες)."
    if (sum(_active_sessions.values()) >= MAX_SESSIONS
            or _active_sessions.get(ip, 0) >= MAX_SESSIONS_PER_IP):
        return "Τρέχουν πολλά προγράμματα αυτή τη στιγμή. Δοκίμασε ξανά σε λίγο."
    try:
        _check_rate(f"ws:{ip}", WS_RATE_MAX_REQS)
    except HTTPException as e:
        return e.detail
    return None


def _line_numbers(value: object) -> set[int]:
    return {n for n in value if type(n) is int} if isinstance(value, list) else set()


async def _relay_commands(websocket: WebSocket, session: InteractiveSession):
    """Forward the user's input and step commands until the client goes away."""
    while True:
        msg = await websocket.receive_json()
        if msg.get("type") == "input":
            session.provide_input(str(msg.get("value", "")))
        elif msg.get("type") in ("step", "continue"):
            session.resume(msg["type"] == "step", _line_numbers(msg.get("breakpoints")))


async def _relay_events(websocket: WebSocket, events: asyncio.Queue):
    """Send program events in order; "done" is always the last one."""
    while True:
        event = await events.get()
        await websocket.send_json(event)
        if event["type"] == "done":
            return


async def _run_session(websocket: WebSocket, code: str, breakpoints: set[int], stepping: bool):
    loop   = asyncio.get_running_loop()
    events: asyncio.Queue[dict] = asyncio.Queue()
    session = InteractiveSession(
        code, emit=lambda event: loop.call_soon_threadsafe(events.put_nowait, event),
        breakpoints=breakpoints, stepping=stepping)

    program = loop.run_in_executor(_ws_executor, session.run)
    relays  = [asyncio.create_task(_relay_events(websocket, events)),
               asyncio.create_task(_relay_commands(websocket, session))]
    try:
        finished, _ = await asyncio.wait(relays, return_when=asyncio.FIRST_COMPLETED)
        for task in finished:
            task.result()
    finally:
        session.cancel()
        for task in relays:
            task.cancel()
        await asyncio.gather(*relays, return_exceptions=True)
        await program   # η θέση ελευθερώνεται μόνο όταν τελειώσει το thread


@app.websocket("/ws/execute")
async def ws_execute(websocket: WebSocket):
    await websocket.accept()
    ip = _client_ip(websocket)
    try:
        data = await asyncio.wait_for(websocket.receive_json(), START_TIMEOUT)
        code = data.get("code", "")
        rejection = _session_rejection(ip, code)
        if rejection:
            await websocket.send_json(done_event(error=rejection))
        else:
            _active_sessions[ip] += 1
            try:
                await _run_session(websocket, code, _line_numbers(data.get("breakpoints")),
                                   data.get("stepping") is True)
            finally:
                _active_sessions[ip] -= 1
                if not _active_sessions[ip]:
                    del _active_sessions[ip]
        await websocket.close()
    except (WebSocketDisconnect, asyncio.TimeoutError):
        pass
    except Exception as e:
        logger.error("ws_execute error: %s", e)


# ── Bundled examples ───────────────────────────────────────────────────────────
EXAMPLES = [
    {
        "id": "temp_convert",
        "title": "Μετατροπή Θερμοκρασίας",
        "category": "Βασικά",
        "description": "Μετατρέπει βαθμούς Celsius σε Fahrenheit.",
        "inputs": ["100"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΜετατροπηΘερμοκρασιας
ΜΕΤΑΒΛΗΤΕΣ
  ΠΡΑΓΜΑΤΙΚΕΣ: celsius, fahrenheit
ΑΡΧΗ
  ΔΙΑΒΑΣΕ celsius
  fahrenheit ← celsius * 9 / 5 + 32
  ΓΡΑΨΕ celsius, ' °C =', fahrenheit, ' °F'
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "bmi",
        "title": "Υπολογισμός ΔΜΣ (BMI)",
        "category": "Βασικά",
        "description": "Υπολογίζει τον Δείκτη Μάζας Σώματος και χαρακτηρίζει το αποτέλεσμα.",
        "inputs": ["70", "1.75"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΥπολογισμοςBMI
ΜΕΤΑΒΛΗΤΕΣ
  ΠΡΑΓΜΑΤΙΚΕΣ: βαρος, υψος, bmi
ΑΡΧΗ
  ΔΙΑΒΑΣΕ βαρος
  ΔΙΑΒΑΣΕ υψος
  bmi ← βαρος / (υψος * υψος)
  ΓΡΑΨΕ 'ΔΜΣ:', bmi
  ΑΝ bmi < 18.5 ΤΟΤΕ
    ΓΡΑΨΕ 'Λιποβαρής'
  ΑΛΛΙΩΣ_ΑΝ bmi < 25 ΤΟΤΕ
    ΓΡΑΨΕ 'Κανονικό βάρος'
  ΑΛΛΙΩΣ_ΑΝ bmi < 30 ΤΟΤΕ
    ΓΡΑΨΕ 'Υπέρβαρος'
  ΑΛΛΙΩΣ
    ΓΡΑΨΕ 'Παχυσαρκία'
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "gcd",
        "title": "ΜΚΔ — Αλγόριθμος Ευκλείδη",
        "category": "Αποφάσεις",
        "description": "Βρίσκει τον Μέγιστο Κοινό Διαιρέτη δύο αριθμών.",
        "inputs": ["48", "18"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΜεγιστοςΚοινοςΔιαιρετης
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: a, b, temp
ΑΡΧΗ
  ΔΙΑΒΑΣΕ a
  ΔΙΑΒΑΣΕ b
  ΟΣΟ b <> 0 ΕΠΑΝΑΛΑΒΕ
    temp ← b
    b ← a MOD b
    a ← temp
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΓΡΑΨΕ 'ΜΚΔ:', a
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "multiplication_table",
        "title": "Πίνακας Πολλαπλασιασμού",
        "category": "Βρόχοι",
        "description": "Εκτυπώνει τον πίνακα πολλαπλασιασμού για έναν αριθμό (1 έως 10).",
        "inputs": ["7"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΠινακαςΠολλαπλασιασμου
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: n, i
ΑΡΧΗ
  ΔΙΑΒΑΣΕ n
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 10
    ΓΡΑΨΕ n, 'x', i, '=', n * i
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "capital_growth",
        "title": "Ανάπτυξη Κεφαλαίου",
        "category": "Βρόχοι",
        "description": "Υπολογίζει πόσα χρόνια χρειάζεται κεφάλαιο να διπλασιαστεί με επιτόκιο 5%.",
        "inputs": ["1000"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΑναπτυξηΚεφαλαιου
ΜΕΤΑΒΛΗΤΕΣ
  ΠΡΑΓΜΑΤΙΚΕΣ: kefalio, stoxos
  ΑΚΕΡΑΙΕΣ: xronia
ΑΡΧΗ
  ΔΙΑΒΑΣΕ kefalio
  stoxos ← kefalio * 2
  xronia ← 0
  ΟΣΟ kefalio < stoxos ΕΠΑΝΑΛΑΒΕ
    kefalio ← kefalio * 1.05
    xronia ← xronia + 1
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΓΡΑΨΕ 'Χρόνια για διπλασιασμό:', xronia
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "array_search",
        "title": "Σειριακή Αναζήτηση",
        "category": "Πίνακες",
        "description": "Αναζητά μια τιμή σε πίνακα 6 στοιχείων και εκτυπώνει τη θέση της.",
        "inputs": ["10", "20", "30", "40", "50", "60", "30"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΣειριακηΑναζητηση
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: i, target, thesi
  ΛΟΓΙΚΕΣ: vrethike
ΠΙΝΑΚΕΣ
  A[6]: ΑΚΕΡΑΙΕΣ
ΑΡΧΗ
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 6
    ΔΙΑΒΑΣΕ A[i]
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΔΙΑΒΑΣΕ target
  vrethike ← ΨΕΥΔΗΣ
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 6
    ΑΝ A[i] = target ΤΟΤΕ
      vrethike ← ΑΛΗΘΗΣ
      thesi ← i
    ΤΕΛΟΣ_ΑΝ
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΑΝ vrethike ΤΟΤΕ
    ΓΡΑΨΕ 'Βρέθηκε στη θέση:', thesi
  ΑΛΛΙΩΣ
    ΓΡΑΨΕ 'Δεν βρέθηκε'
  ΤΕΛΟΣ_ΑΝ
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "array_avg",
        "title": "Μέσος Όρος Πίνακα",
        "category": "Πίνακες",
        "description": "Διαβάζει Ν αριθμούς, υπολογίζει τον μέσο όρο και μετράει πόσοι υπερβαίνουν τον ΜΟ.",
        "inputs": ["5", "80", "65", "90", "70", "55"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ ΜεσοςΟροςΠινακα
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: n, i, plithos
  ΠΡΑΓΜΑΤΙΚΕΣ: athroisma, mesos
ΠΙΝΑΚΕΣ
  A[100]: ΠΡΑΓΜΑΤΙΚΕΣ
ΑΡΧΗ
  ΔΙΑΒΑΣΕ n
  athroisma ← 0
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n
    ΔΙΑΒΑΣΕ A[i]
    athroisma ← athroisma + A[i]
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  mesos ← athroisma / n
  ΓΡΑΨΕ 'Μέσος Όρος:', mesos
  plithos ← 0
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n
    ΑΝ A[i] > mesos ΤΟΤΕ
      plithos ← plithos + 1
    ΤΕΛΟΣ_ΑΝ
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  ΓΡΑΨΕ 'Πάνω από ΜΟ:', plithos
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
    {
        "id": "func_example",
        "title": "Συνάρτηση: Δύναμη",
        "category": "Συναρτήσεις",
        "description": "Υπολογίζει b^n με επαναληπτική συνάρτηση.",
        "inputs": ["2", "10"],
        "code": """\
ΠΡΟΓΡΑΜΜΑ Δυναμη
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: baση, exponent

ΣΥΝΑΡΤΗΣΗ Dynamh(b, n): ΑΚΕΡΑΙΑ
ΜΕΤΑΒΛΗΤΕΣ
  ΑΚΕΡΑΙΕΣ: b, n, i, result
ΑΡΧΗ
  result ← 1
  ΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ n
    result ← result * b
  ΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ
  Dynamh ← result
ΤΕΛΟΣ_ΣΥΝΑΡΤΗΣΗΣ

ΑΡΧΗ
  ΔΙΑΒΑΣΕ baση
  ΔΙΑΒΑΣΕ exponent
  ΓΡΑΨΕ Dynamh(baση, exponent)
ΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ""",
    },
]
