# -*- coding: utf-8 -*-
"""Κωδικοί και μυστικά. Στη βάση μπαίνουν μόνο αποτυπώματα, ποτέ οι ίδιοι."""

from __future__ import annotations
import base64
import hashlib
import hmac
import secrets
import threading

# Οι τιμές που προτείνει το OWASP για το scrypt με 16 MB μνήμη ανά υπολογισμό
_N, _R, _P = 2 ** 14, 8, 5
_at_once = threading.Semaphore(2)   # ανά διεργασία· αλλιώς πολλές συνδέσεις μαζί θα γέμιζαν τη μνήμη

MIN_PASSWORD, MAX_PASSWORD = 8, 200
_COMMON = {"12345678", "123456789", "1234567890", "password", "password1", "qwertyui", "qwerty123", "11111111",
           "00000000", "87654321", "abcd1234", "iloveyou", "pseudocode"}


def password_problem(password: str, email: str) -> str | None:
    if len(password) < MIN_PASSWORD:
        return f"Ο κωδικός θέλει τουλάχιστον {MIN_PASSWORD} χαρακτήρες."
    if len(password) > MAX_PASSWORD:
        return f"Ο κωδικός χωράει έως {MAX_PASSWORD} χαρακτήρες."
    if password.lower() in _COMMON or password.lower() in (email, email.split("@")[0]) or len(set(password)) < 3:
        return "Αυτός ο κωδικός μαντεύεται εύκολα. Διάλεξε άλλον."
    return None


def _scrypt(password: str, salt: bytes) -> bytes:
    with _at_once:
        return hashlib.scrypt(password.encode(errors="surrogatepass"), salt=salt, n=_N, r=_R, p=_P, maxmem=64 * 1024 * 1024)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return "$".join(base64.b64encode(part).decode() for part in (salt, _scrypt(password, salt)))


# Όταν δεν υπάρχει λογαριασμός γίνεται ο ίδιος υπολογισμός, ώστε ο χρόνος να μη φανερώνει ποια email υπάρχουν
_NOBODY = hash_password(secrets.token_urlsafe())


def is_correct(password: str, stored: str | None) -> bool:
    salt, expected = (base64.b64decode(part) for part in (stored or _NOBODY).split("$"))
    return hmac.compare_digest(_scrypt(password[:MAX_PASSWORD], salt), expected) and stored is not None


def new_token() -> str:
    return secrets.token_urlsafe(32)


def fingerprint(token: str) -> str:
    return hashlib.sha256(token.encode(errors="surrogatepass")).hexdigest()
