# -*- coding: utf-8 -*-
"""Όρια για ό,τι έρχεται από έξω: πόσο συχνά, από ποιον και πόσο μεγάλο."""

from __future__ import annotations
import os
import threading
import time
from collections import defaultdict
from typing import Dict, List

from fastapi import HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.requests import HTTPConnection
from fastapi.responses import JSONResponse

MAX_BODY = 2_000_000    # bytes· τα δεδομένα ενός λογαριασμού έχουν δικό τους, μικρότερο όριο
MAX_KEYS = 10_000
TOO_BIG  = "Αυτά που έστειλες είναι πάρα πολλά."
WRONG    = "Τα στοιχεία δεν έφτασαν σωστά."


def refuse_invalid(_request: Request, _error: RequestValidationError) -> JSONResponse:
    """Η απάντηση του FastAPI θα επαναλάμβανε ό,τι στάλθηκε, ακόμη και τον κωδικό."""
    return JSONResponse({"detail": WRONG}, 422)


class Limiter:
    """Πόσες φορές επιτρέπεται κάτι σε ένα διάστημα. Στη μνήμη: κάθε διεργασία μετρά χωριστά
    (στο Docker είναι 4) και ξεκινά από την αρχή σε κάθε επανεκκίνηση."""

    def __init__(self, times: int, seconds: int, message: str):
        self.times, self._seconds, self._message = times, seconds, message
        self._seen: Dict[str, List[float]] = defaultdict(list)
        self._lock = threading.Lock()

    def check(self, key: str):
        now = time.time()
        with self._lock:
            if len(self._seen) > MAX_KEYS:
                self._seen = defaultdict(list, {k: v for k, v in self._seen.items() if now - v[-1] < self._seconds})
            recent = [t for t in self._seen[key] if now - t < self._seconds]
            if len(recent) >= self.times:
                raise HTTPException(429, self._message)
            self._seen[key] = [*recent, now]

    def forget(self, key: str):
        with self._lock:
            self._seen.pop(key, None)

    def clear(self):
        with self._lock:
            self._seen.clear()


def client_ip(conn: HTTPConnection) -> str:
    """Ποιος συνδέθηκε, από την επικεφαλίδα που γράφει ο δικός μας proxy και δεν μπορεί να πλαστογραφήσει ο επισκέπτης.
    Στο Render είναι η Cloudflare. Αλλού το nginx.conf, που γράφει πάντα από πάνω το X-Real-IP."""
    header = "cf-connecting-ip" if os.environ.get("RENDER") else "x-real-ip"
    return conn.headers.get(header, "").strip() or (conn.client.host if conn.client else "unknown")


def claimed_ip(conn: HTTPConnection) -> str:
    """Ο επισκέπτης πίσω από τη Vercel. Όποιος καλεί κατευθείαν το API γράφει εδώ ό,τι θέλει, γι' αυτό
    χρησιμοποιείται μόνο μαζί με ένα όριο για την `client_ip`."""
    return conn.headers.get("x-forwarded-for", "").split(",")[0].strip()[:64] or client_ip(conn)


class BodyLimit:
    """Κόβει τα τεράστια αιτήματα πριν μαζευτούν στη μνήμη."""

    def __init__(self, app, limit: int = MAX_BODY):
        self._app, self._limit = app, limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self._app(scope, receive, send)
        declared = dict(scope["headers"]).get(b"content-length", b"")
        if declared.isdigit() and int(declared) > self._limit:
            return await JSONResponse({"detail": TOO_BIG}, 413)(scope, receive, send)
        size = 0

        async def counted():
            nonlocal size
            message = await receive()
            size += len(message.get("body", b""))
            if size > self._limit:
                raise HTTPException(413, TOO_BIG)
            return message

        await self._app(scope, counted, send)
