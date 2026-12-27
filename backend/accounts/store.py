# -*- coding: utf-8 -*-
"""Λογαριασμοί, συνδέσεις, δουλειά των μαθητών και μηνύματα επικοινωνίας στη βάση δεδομένων."""

from __future__ import annotations
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import (Column, DateTime, Engine, Float, ForeignKey, Integer, MetaData, String, Table, Text, create_engine,
                        delete, insert, select, update)
from sqlalchemy.exc import IntegrityError, ProgrammingError

from .passwords import fingerprint, new_token

SESSION_SECONDS = 60 * 24 * 3600
RESET_SECONDS   = 3600

_metadata = MetaData()
_accounts = Table(
    "accounts", _metadata,
    Column("id", String(32), primary_key=True),
    Column("email", String(254), nullable=False, unique=True),
    Column("name", String(30), nullable=False),
    Column("password", String(200), nullable=False),
    Column("created", Float, nullable=False),
    Column("data", Text),                                  # JSON· τη μορφή του την ξέρει μόνο το frontend
    Column("version", Integer, nullable=False),  # ανεβαίνει σε κάθε αποθήκευση
)
_sessions = Table(
    "sessions", _metadata,
    Column("token", String(64), primary_key=True),         # αποτύπωμα, όχι το ίδιο το μυστικό
    Column("account", String(32), ForeignKey("accounts.id"), nullable=False, index=True),
    Column("device", String(80), nullable=False),
    Column("used", Float, nullable=False),
    Column("expires", Float, nullable=False),
)
_resets = Table(
    "resets", _metadata,
    Column("token", String(64), primary_key=True),
    Column("account", String(32), ForeignKey("accounts.id"), nullable=False, index=True),
    Column("expires", Float, nullable=False),
)
_messages = Table(
    "messages", _metadata,
    Column("id", String(32), primary_key=True),
    Column("created", DateTime(timezone=True), nullable=False),   # διαβάζεται με το μάτι, στον πίνακα της βάσης
    Column("name", String(100), nullable=False),
    Column("email", String(200), nullable=False),
    Column("message", Text, nullable=False),
)


class EmailTaken(Exception):
    pass


def _engine_for(url: str) -> Engine:
    # Οι υπηρεσίες δίνουν postgres://, που η SQLAlchemy δεν το αναγνωρίζει
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
    # hide_parameters: αλλιώς ένα σφάλμα θα έγραφε στα logs emails, μηνύματα και αποτυπώματα κωδικών
    # pool_pre_ping: οι δωρεάν βάσεις κλείνουν τις συνδέσεις όταν δεν χρησιμοποιούνται
    return create_engine(url, pool_pre_ping=True, hide_parameters=True)


class AccountStore:
    def __init__(self, url: str):
        self._db = _engine_for(url)
        self._ready = False
        self._lock = threading.Lock()

    def _begin(self):
        """Οι πίνακες φτιάχνονται στην πρώτη χρήση: με κλειστή βάση ο διερμηνευτής πρέπει να ξεκινά κανονικά."""
        with self._lock:
            if not self._ready:
                try:
                    _metadata.create_all(self._db)
                except (IntegrityError, ProgrammingError):   # τους έφτιαχνε την ίδια στιγμή άλλη διεργασία
                    _metadata.create_all(self._db)
                self._ready = True
        return self._db.begin()

    # ── Λογαριασμοί ────────────────────────────────────────────────────────────
    def create(self, email: str, name: str, password: str) -> dict:
        row = {"id": uuid.uuid4().hex, "email": email, "name": name, "password": password, "created": time.time(),
               "data": None, "version": 0}
        try:
            with self._begin() as db:
                db.execute(insert(_accounts).values(row))
        except IntegrityError:
            raise EmailTaken
        return row

    def by_email(self, email: str) -> Optional[dict]:
        with self._begin() as db:
            return _one(db.execute(select(_accounts).where(_accounts.c.email == email)))

    def change(self, account: str, **values):
        try:
            with self._begin() as db:
                db.execute(update(_accounts).where(_accounts.c.id == account).values(values))
        except IntegrityError:
            raise EmailTaken

    def change_email(self, account: str, email: str):
        """Οι σύνδεσμοι επαναφοράς που πήγαν στο παλιό email παύουν να ισχύουν."""
        self.change(account, email=email)
        with self._begin() as db:
            db.execute(delete(_resets).where(_resets.c.account == account))

    def remove(self, account: str):
        with self._begin() as db:
            for table in (_sessions, _resets):
                db.execute(delete(table).where(table.c.account == account))
            db.execute(delete(_accounts).where(_accounts.c.id == account))

    # ── Συνδέσεις ──────────────────────────────────────────────────────────────
    def open_session(self, account: str, device: str) -> str:
        token, now = new_token(), time.time()
        with self._begin() as db:
            db.execute(delete(_sessions).where(_sessions.c.expires < now))
            db.execute(insert(_sessions).values(token=fingerprint(token), account=account, device=device,
                                                used=now, expires=now + SESSION_SECONDS))
        return token

    def by_session(self, token: str) -> Optional[dict]:
        """Ο λογαριασμός μιας σύνδεσης που ισχύει. Κάθε χρήση παρατείνει τη σύνδεση."""
        now, key = time.time(), fingerprint(token)
        with self._begin() as db:
            found = _one(db.execute(select(_accounts, _sessions.c.used).join(_sessions)
                                    .where(_sessions.c.token == key, _sessions.c.expires > now)))
            if found and now - found.pop("used") > 3600:   # όχι μια εγγραφή στη βάση για κάθε αίτημα
                db.execute(update(_sessions).where(_sessions.c.token == key)
                           .values(used=now, expires=now + SESSION_SECONDS))
        return found

    def sessions(self, account: str, current: str) -> List[dict]:
        with self._begin() as db:
            rows = db.execute(select(_sessions).order_by(_sessions.c.used.desc())
                              .where(_sessions.c.account == account, _sessions.c.expires > time.time())).mappings()
            return [{"device": row["device"], "used": row["used"], "current": row["token"] == fingerprint(current)}
                    for row in rows]

    def close_session(self, token: str):
        with self._begin() as db:
            db.execute(delete(_sessions).where(_sessions.c.token == fingerprint(token)))

    def close_sessions(self, account: str, keep: str = ""):
        with self._begin() as db:
            db.execute(delete(_sessions).where(_sessions.c.account == account, _sessions.c.token != fingerprint(keep)))

    # ── Επαναφορά κωδικού ──────────────────────────────────────────────────────
    def open_reset(self, account: str) -> str:
        token = new_token()
        with self._begin() as db:
            db.execute(delete(_resets).where(_resets.c.account == account))
            db.execute(insert(_resets).values(token=fingerprint(token), account=account,
                                              expires=time.time() + RESET_SECONDS))
        return token

    def by_reset(self, token: str) -> Optional[dict]:
        with self._begin() as db:
            return _one(db.execute(select(_accounts).join(_resets)
                                   .where(_resets.c.token == fingerprint(token), _resets.c.expires > time.time())))

    def set_password(self, account: str, password: str, keep_session: str = ""):
        """Νέος κωδικός: όποιος είχε τον παλιό αποσυνδέεται και οι σύνδεσμοι επαναφοράς παύουν να ισχύουν."""
        with self._begin() as db:
            db.execute(update(_accounts).where(_accounts.c.id == account).values(password=password))
            db.execute(delete(_resets).where(_resets.c.account == account))
            db.execute(delete(_sessions).where(_sessions.c.account == account,
                                               _sessions.c.token != fingerprint(keep_session)))

    # ── Η δουλειά του μαθητή ───────────────────────────────────────────────────
    def save_data(self, account: str, version: int, data: str) -> bool:
        """False αν στο μεταξύ αποθήκευσε άλλη συσκευή: τότε δεν γράφεται τίποτα από πάνω."""
        with self._begin() as db:
            return db.execute(update(_accounts).where(_accounts.c.id == account, _accounts.c.version == version)
                              .values(data=data, version=version + 1)).rowcount == 1

    # ── Επικοινωνία ────────────────────────────────────────────────────────────
    def add_message(self, name: str, email: str, message: str):
        with self._begin() as db:
            db.execute(insert(_messages).values(id=uuid.uuid4().hex, created=datetime.now(timezone.utc),
                                                name=name, email=email, message=message))


def _one(result) -> Optional[dict]:
    row = result.mappings().first()
    return dict(row) if row else None
