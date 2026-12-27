# -*- coding: utf-8 -*-
"""
Τα αιτήματα του λογαριασμού, κάτω από το /api/account. Ο λογαριασμός είναι προαιρετικός.

Η σύνδεση κρατιέται σε cookie HttpOnly με SameSite=Lax: δεν το διαβάζει κώδικας της σελίδας και δεν
στέλνεται όταν το αίτημα ξεκινά από άλλο site. Γι' αυτό το API πρέπει να είναι στο ίδιο domain με τη σελίδα.
"""

from __future__ import annotations
import json
import os
import re
import threading
import time
from collections import defaultdict
from typing import Any, Callable, Dict, List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import mailer
from .passwords import hash_password, is_correct, password_problem
from .store import SESSION_SECONDS, AccountStore, EmailTaken

COOKIE    = "glossa-session"
MAX_NAME  = 30
MAX_EMAIL = 254
MAX_DATA  = 1_000_000    # bytes
LOCAL     = {"localhost", "127.0.0.1", "testserver"}
_EMAIL    = re.compile(r"[^\s@]+@[^\s@]+\.[^\s@]{2,}")

WRONG_LOGIN    = "Το email ή ο κωδικός δεν είναι σωστά."
WRONG_PASSWORD = "Ο σημερινός κωδικός δεν είναι σωστός."
TAKEN          = "Υπάρχει ήδη λογαριασμός με αυτό το email. Συνδέσου ή άλλαξε τον κωδικό σου."
SIGNED_OUT     = "Η σύνδεσή σου έληξε. Συνδέσου ξανά."
TOO_MANY       = "Έγιναν πολλές προσπάθειες. Περίμενε λίγα λεπτά και δοκίμασε ξανά."
OLD_LINK       = "Ο σύνδεσμος έληξε ή χρησιμοποιήθηκε ήδη. Ζήτησε καινούριο."

RESET_MAIL = """Γεια σου {name},

για να βάλεις νέο κωδικό στο pseudocode.gr, άνοιξε αυτόν τον σύνδεσμο μέσα στην επόμενη ώρα:

{link}

Αν δεν το ζήτησες εσύ, αγνόησε αυτό το μήνυμα. Ο κωδικός σου δεν άλλαξε.
"""


class Limiter:
    """Πόσες φορές επιτρέπεται κάτι σε ένα διάστημα. Στη μνήμη: κάθε διεργασία μετρά χωριστά
    (στο Docker είναι 4) και ξεκινά από την αρχή σε κάθε επανεκκίνηση."""

    def __init__(self, times: int, seconds: int):
        self._times, self._seconds = times, seconds
        self._seen: Dict[str, List[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def check(self, key: str):
        now = time.time()
        with self._lock:
            if len(self._seen) > 10_000:
                self._seen = defaultdict(list, {k: v for k, v in self._seen.items() if now - v[-1] < self._seconds})
            recent = [t for t in self._seen[key] if now - t < self._seconds]
            if len(recent) >= self._times:
                raise HTTPException(429, TOO_MANY)
            self._seen[key] = [*recent, now]

    def forget(self, key: str):
        with self._lock:
            self._seen.pop(key, None)


class SignUp(BaseModel):
    email: str = Field(max_length=1000)
    name: str = Field(max_length=1000)
    password: str = Field(max_length=1000)
    remember: bool = True

class LogIn(BaseModel):
    email: str = Field(max_length=1000)
    password: str = Field(max_length=1000)
    remember: bool = True

class NewName(BaseModel):
    name: str = Field(max_length=1000)

class NewEmail(BaseModel):
    email: str = Field(max_length=1000)
    password: str = Field(max_length=1000)

class NewPassword(BaseModel):
    current: str = Field(max_length=1000)
    password: str = Field(max_length=1000)

class Confirm(BaseModel):
    password: str = Field(max_length=1000)

class Forgot(BaseModel):
    email: str = Field(max_length=1000)

class Reset(BaseModel):
    token: str = Field(max_length=200)
    password: str = Field(max_length=1000)


def clean_email(email: str) -> str:
    email = email.strip().lower()
    if len(email) > MAX_EMAIL or not _EMAIL.fullmatch(email):
        raise HTTPException(400, "Αυτό δεν μοιάζει με email.")
    return email


def clean_name(name: str) -> str:
    name = " ".join(name.split())
    if not name or len(name) > MAX_NAME:
        raise HTTPException(400, f"Γράψε ένα όνομα έως {MAX_NAME} χαρακτήρες.")
    return name


def checked_hash(password: str, email: str) -> str:
    problem = password_problem(password, email)
    if problem:
        raise HTTPException(400, problem)
    return hash_password(password)


def device_name(request: Request) -> str:
    """Browser και σύστημα, για να αναγνωρίζει ο μαθητής τις συνδέσεις του."""
    agent = request.headers.get("user-agent", "")
    first = lambda names: next((name for mark, name in names if mark in agent), None)
    browser = first([("Edg", "Edge"), ("OPR", "Opera"), ("Firefox", "Firefox"), ("Chrome", "Chrome"),
                     ("CriOS", "Chrome"), ("FxiOS", "Firefox"), ("Safari", "Safari")])
    system = first([("iPhone", "iPhone"), ("iPad", "iPad"), ("Android", "Android"), ("Windows", "Windows"),
                    ("Mac OS", "Mac"), ("Linux", "Linux")])
    return " σε ".join(filter(None, (browser, system))) or "Άγνωστη συσκευή"


def make_router(store: AccountStore, client_ip: Callable[[Request], str]) -> APIRouter:
    def no_store(response: Response):
        response.headers["Cache-Control"] = "no-store"

    router = APIRouter(prefix="/api/account", dependencies=[Depends(no_store)])
    per_ip    = Limiter(60, 600)    # χωράει μια τάξη πίσω από κοινή IP
    per_email = Limiter(10, 900)    # η IP αλλάζει εύκολα, ο λογαριασμός που δέχεται επίθεση όχι
    mails     = Limiter(3, 3600)

    def set_cookie(request: Request, response: Response, token: str, remember: bool):
        response.set_cookie(COOKIE, token, max_age=SESSION_SECONDS if remember else None, path="/api/account",
                            httponly=True, samesite="lax", secure=request.url.hostname not in LOCAL)

    def signed_in(request: Request) -> dict:
        account = store.by_session(request.cookies.get(COOKIE, ""))
        # Μια καρτέλα που έμεινε ανοιχτή δεν πρέπει να γράψει στον λογαριασμό όποιου συνδέθηκε μετά σε άλλη
        if not account or request.headers.get("x-account", account["id"]) != account["id"]:
            raise HTTPException(401, SIGNED_OUT)
        return account

    def confirm(account: dict, password: str, message: str = WRONG_PASSWORD):
        per_email.check(account["email"])
        if not is_correct(password, account["password"]):
            raise HTTPException(400, message)
        per_email.forget(account["email"])

    def public(account: Optional[dict]) -> dict:
        shown = account and {key: account[key] for key in ("id", "email", "name", "created")}
        return {"enabled": True, "can_reset": mailer.can_send(), "account": shown}

    @router.get("")
    def who(request: Request):
        token = request.cookies.get(COOKIE)
        return public(store.by_session(token) if token else None)

    @router.post("/signup")
    def sign_up(body: SignUp, request: Request, response: Response):
        per_ip.check(client_ip(request))
        email, name = clean_email(body.email), clean_name(body.name)
        try:
            account = store.create(email, name, checked_hash(body.password, email))
        except EmailTaken:
            raise HTTPException(409, TAKEN)
        set_cookie(request, response, store.open_session(account["id"], device_name(request)), body.remember)
        return public(account)

    @router.post("/login")
    def log_in(body: LogIn, request: Request, response: Response):
        per_ip.check(client_ip(request))
        email = body.email.strip().lower()[:MAX_EMAIL]
        per_email.check(email)
        account = store.by_email(email)
        if not is_correct(body.password, account and account["password"]):
            raise HTTPException(400, WRONG_LOGIN)
        per_email.forget(email)
        set_cookie(request, response, store.open_session(account["id"], device_name(request)), body.remember)
        return public(account)

    @router.post("/logout")
    def log_out(request: Request, response: Response):
        store.close_session(request.cookies.get(COOKIE, ""))
        response.delete_cookie(COOKIE, path="/api/account")
        return public(None)

    @router.get("/sessions")
    def sessions(request: Request, account: dict = Depends(signed_in)):
        return {"sessions": store.sessions(account["id"], request.cookies[COOKIE])}

    @router.post("/logout-others")
    def log_out_others(request: Request, account: dict = Depends(signed_in)):
        store.close_sessions(account["id"], keep=request.cookies[COOKIE])
        return {"ok": True}

    @router.post("/name")
    def rename(body: NewName, account: dict = Depends(signed_in)):
        name = clean_name(body.name)
        store.change(account["id"], name=name)
        return public({**account, "name": name})

    @router.post("/email")
    def change_email(body: NewEmail, account: dict = Depends(signed_in)):
        email = clean_email(body.email)
        confirm(account, body.password)
        try:
            store.change(account["id"], email=email)
        except EmailTaken:
            raise HTTPException(409, "Υπάρχει ήδη λογαριασμός με αυτό το email.")
        return public({**account, "email": email})

    @router.post("/password")
    def change_password(body: NewPassword, request: Request, account: dict = Depends(signed_in)):
        confirm(account, body.current)
        store.set_password(account["id"], checked_hash(body.password, account["email"]), request.cookies[COOKIE])
        return {"ok": True}

    @router.post("/delete")
    def remove(body: Confirm, response: Response, account: dict = Depends(signed_in)):
        confirm(account, body.password)
        store.remove(account["id"])
        response.delete_cookie(COOKIE, path="/api/account")
        return public(None)

    def mail_reset(email: str):
        account = store.by_email(email)
        if account:
            link = f"{os.environ['SITE_URL'].rstrip('/')}/#reset={store.open_reset(account['id'])}"
            mailer.send(email, "Νέος κωδικός για το pseudocode.gr", RESET_MAIL.format(name=account["name"], link=link))

    @router.post("/forgot")
    def forgot(body: Forgot, request: Request, tasks: BackgroundTasks):
        if not mailer.can_send():
            raise HTTPException(503, "Η αλλαγή κωδικού με email δεν είναι διαθέσιμη αυτή τη στιγμή.")
        per_ip.check(client_ip(request))
        email = clean_email(body.email)
        mails.check(email)
        # Μετά την απάντηση, που είναι ίδια είτε υπάρχει ο λογαριασμός είτε όχι
        tasks.add_task(mail_reset, email)
        return {"ok": True}

    @router.post("/reset")
    def reset(body: Reset, request: Request, response: Response):
        per_ip.check(client_ip(request))
        account = store.by_reset(body.token)
        if not account:
            raise HTTPException(400, OLD_LINK)
        store.set_password(account["id"], checked_hash(body.password, account["email"]))
        per_email.forget(account["email"])
        set_cookie(request, response, store.open_session(account["id"], device_name(request)), True)
        return public(account)

    def saved(account: dict) -> dict:
        return {"version": account["version"], "data": json.loads(account["data"]) if account["data"] else None}

    @router.get("/data")
    def load(account: dict = Depends(signed_in)):
        return saved(account)

    def store_data(request: Request, raw: bytes):
        account = signed_in(request)
        try:
            body: Any = json.loads(raw)
            version, data = body["version"], body["data"]
        except (ValueError, KeyError, TypeError, RecursionError):
            raise HTTPException(400, "Τα δεδομένα δεν έφτασαν σωστά.")
        # Η Postgres δεν δέχεται τον χαρακτήρα NUL μέσα σε κείμενο· το JSON τον κρατά γραμμένο ως \u0000
        if type(version) is not int or not isinstance(data, dict):
            raise HTTPException(400, "Τα δεδομένα δεν έφτασαν σωστά.")
        if store.save_data(account["id"], version, json.dumps(data)):
            return {"version": version + 1}
        # Αποθήκευσε άλλη συσκευή: παίρνει ό,τι υπάρχει, το ενώνει με το δικό της και ξαναδοκιμάζει
        return JSONResponse(saved(signed_in(request)), 409)

    @router.put("/data")
    async def save(request: Request):
        raw = bytearray()
        async for chunk in request.stream():
            raw += chunk
            if len(raw) > MAX_DATA:
                raise HTTPException(413, "Τα προγράμματά σου δεν χωράνε στον λογαριασμό. Σβήσε όσα δεν χρειάζεσαι.")
        return await run_in_threadpool(store_data, request, bytes(raw))

    return router
