# -*- coding: utf-8 -*-
"""Η φόρμα επικοινωνίας. Τα μηνύματα μένουν στη βάση: ο δίσκος του διακομιστή σβήνεται σε κάθε επανεκκίνηση."""

from __future__ import annotations
import logging

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.exc import SQLAlchemyError

from accounts.api import TOO_MANY, plain
from accounts.store import AccountStore
from guards import Limiter, client_ip

logger = logging.getLogger("glossa")

NOT_SENT = "Το μήνυμα δεν στάλθηκε. Δοκίμασε ξανά σε λίγο."


class ContactRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    name:    str = Field(min_length=1, max_length=100)
    email:   str = Field("", max_length=200)
    message: str = Field(min_length=1, max_length=2000)


def make_contact_router(store: AccountStore) -> APIRouter:
    router = APIRouter()
    per_ip = Limiter(10, 600, TOO_MANY)

    @router.post("/api/contact")
    def contact(body: ContactRequest, request: Request):
        per_ip.check(client_ip(request))
        entry = {field: plain(value) for field, value in body.model_dump().items()}
        try:
            store.add_message(**entry)
        except SQLAlchemyError as error:
            # Μόνο το είδος: το κείμενο του σφάλματος περιέχει όνομα, email και μήνυμα
            logger.error("contact not saved: %s", type(error).__name__)
            raise HTTPException(503, NOT_SENT)
        return {"ok": True}

    return router
