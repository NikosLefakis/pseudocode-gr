"""Φόρμα επικοινωνίας: το μήνυμα μένει στη βάση ή ο επισκέπτης μαθαίνει ότι δεν στάλθηκε.
Με το TEST_DATABASE_URL τρέχουν στην Postgres, αλλιώς σε προσωρινή SQLite."""
import logging
import os

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import select

import main
from accounts import store as store_module
from accounts.store import AccountStore
from contact import make_contact_router

MESSAGE = {"name": "Άννα", "email": "anna@example.org", "message": "Βρήκα ένα λάθος."}


@pytest.fixture
def url(tmp_path):
    return os.environ.get("TEST_DATABASE_URL", f"sqlite:///{tmp_path}/test.db")


@pytest.fixture
def store(url):
    store = AccountStore(url)
    store_module._metadata.drop_all(store._db)
    yield store
    store._db.dispose()


def client_for(store):
    app = FastAPI()
    app.include_router(make_contact_router(store))
    return TestClient(app)


def send(client, headers=None, **change):
    return client.post("/api/contact", json={**MESSAGE, **change}, headers=headers)


def saved(store):
    with store._begin() as db:
        return [dict(row) for row in db.execute(select(store_module._messages)).mappings()]


def test_a_message_survives_a_restart(store, url):
    assert send(client_for(store)).json() == {"ok": True}
    after_restart = AccountStore(url)
    (row,) = saved(after_restart)
    after_restart._db.dispose()
    assert {field: row[field] for field in MESSAGE} == MESSAGE
    assert row["created"]


def test_messages_are_added_to_a_database_that_already_has_accounts(store):
    old = [table for table in store_module._metadata.sorted_tables if table is not store_module._messages]
    store_module._metadata.create_all(store._db, tables=old)
    store.create("anna@example.org", "Άννα", "hash")
    assert send(client_for(store)).status_code == 200
    assert len(saved(store)) == 1 and store.by_email("anna@example.org")


def test_the_email_is_optional_and_the_text_is_cleaned(store):
    assert send(client_for(store), name="  Άννα ", email="", message=" α\0β ").status_code == 200
    (row,) = saved(store)
    assert (row["name"], row["email"], row["message"]) == ("Άννα", "", "αβ")


@pytest.mark.parametrize("change", [
    {"name": ""}, {"name": "   "}, {"message": " \n "}, {"name": "α" * 101}, {"email": "a" * 201}, {"message": "α" * 2001},
])
def test_empty_or_too_long_is_not_saved(store, change):
    assert send(client_for(store), **change).status_code == 422
    assert saved(store) == []


def test_the_longest_allowed_message_fits(store):
    assert send(client_for(store), name="α" * 100, email="a" * 200, message="α" * 2000).status_code == 200


def test_one_address_cannot_flood_the_form(store):
    client = client_for(store)
    assert [send(client).status_code for _ in range(11)] == [200] * 10 + [429]
    assert send(client, headers={"x-real-ip": "other"}).status_code == 200


def test_a_closed_database_is_not_reported_as_success(tmp_path, caplog):
    broken = AccountStore(f"sqlite:///{tmp_path}/missing/test.db")
    with caplog.at_level(logging.INFO):
        reply = send(client_for(broken))
    assert reply.status_code == 503 and isinstance(reply.json()["detail"], str)
    assert not any(value in caplog.text for value in MESSAGE.values())


@pytest.mark.skipif(bool(os.environ.get("DATABASE_URL")), reason="ο διακομιστής έχει βάση")
def test_without_a_database_the_form_says_so():
    assert send(TestClient(main.app)).status_code == 503
