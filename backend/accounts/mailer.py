# -*- coding: utf-8 -*-
"""Αποστολή email με το Resend. Με HTTPS, γιατί πολλές υπηρεσίες φιλοξενίας κλείνουν τις θύρες του SMTP."""

from __future__ import annotations
import json
import logging
import os
import urllib.request

logger = logging.getLogger("glossa")
_URL = "https://api.resend.com/emails"


def can_send() -> bool:
    # Το SITE_URL δίνεται ρητά: από το αίτημα θα μπορούσε κάποιος να βάλει δική του διεύθυνση στον σύνδεσμο
    return all(os.environ.get(name) for name in ("RESEND_API_KEY", "MAIL_FROM", "SITE_URL"))


def send(to: str, subject: str, text: str):
    body = json.dumps({"from": os.environ["MAIL_FROM"], "to": [to], "subject": subject, "text": text}).encode()
    request = urllib.request.Request(_URL, body, {
        "Authorization": f"Bearer {os.environ['RESEND_API_KEY']}", "Content-Type": "application/json",
        "User-Agent": "pseudocode-gr/1.0"})   # χωρίς User-Agent το Resend απαντά 403
    try:
        urllib.request.urlopen(request, timeout=15).close()
    except OSError as e:
        logger.error("mail failed: %s", e)    # χωρίς τη διεύθυνση του παραλήπτη
