"""Λογαριασμοί: εγγραφή, σύνδεση, αλλαγές, επαναφορά κωδικού και αποθήκευση της δουλειάς.
Με το TEST_DATABASE_URL τρέχουν στην Postgres, αλλιώς σε προσωρινή SQLite."""
import os

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

import main
from accounts import api, mailer
from accounts import store as store_module
from accounts.store import AccountStore

URL = "/api/account"
ANNA = {"email": "Anna@Example.org ", "name": "  Άννα  ", "password": "γαλάζιο βιβλίο"}


@pytest.fixture
def database(tmp_path):
    url = os.environ.get("TEST_DATABASE_URL", f"sqlite:///{tmp_path}/test.db")
    store = AccountStore(url)
    store_module._metadata.drop_all(store._db)
    yield store
    store._db.dispose()


@pytest.fixture
def new_client(database):
    app = FastAPI()
    app.include_router(api.make_router(database, lambda request: "ip"))
    return lambda: TestClient(app)


@pytest.fixture
def anna(new_client):
    client = new_client()
    assert client.post(f"{URL}/signup", json=ANNA).status_code == 200
    return client


@pytest.fixture
def mails(monkeypatch):
    sent = []
    monkeypatch.setenv("SITE_URL", "https://site.example/")
    monkeypatch.setattr(mailer, "can_send", lambda: True)
    monkeypatch.setattr(mailer, "send", lambda to, subject, text: sent.append((to, text)))
    return sent


def log_in(client, password=ANNA["password"], email="anna@example.org"):
    return client.post(f"{URL}/login", json={"email": email, "password": password})


def account(client):
    return client.get(URL).json()["account"]


def test_sign_up_signs_in_and_cleans_what_was_typed(anna):
    me = account(anna)
    assert (me["email"], me["name"]) == ("anna@example.org", "Άννα")
    assert "password" not in me


@pytest.mark.parametrize("change", [
    {"email": "anna"}, {"email": "a b@example.org"}, {"name": "  "}, {"name": "α" * 31}, {"password": "μικρός"},
    {"password": "12345678"}, {"password": "aaaaaaaaaa"}, {"password": "new@example.org", "email": "new@example.org"},
])
def test_sign_up_explains_what_is_wrong(new_client, change):
    reply = new_client().post(f"{URL}/signup", json={**ANNA, **change})
    assert reply.status_code == 400 and isinstance(reply.json()["detail"], str)
    assert "set-cookie" not in reply.headers


def test_an_email_has_one_account(anna, new_client):
    assert new_client().post(f"{URL}/signup", json={**ANNA, "email": "ANNA@example.org"}).status_code == 409


def test_secrets_are_not_in_the_database(anna, database):
    token = anna.cookies[api.COOKIE]
    with database._db.connect() as db:
        stored = str([db.execute(text(f"select * from {name}")).all() for name in ("accounts", "sessions")])
    assert ANNA["password"] not in stored and token not in stored


def test_the_cookie_is_closed_to_scripts_and_other_sites(anna, new_client):
    cookie = log_in(new_client()).headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "max-age" in cookie
    client = new_client()
    client.base_url = "https://api.pseudocode.gr"
    cookie = client.post(f"{URL}/login", json={**ANNA, "remember": False, "email": "anna@example.org"}).headers["set-cookie"].lower()
    assert "secure" in cookie and "max-age" not in cookie


def test_wrong_login_never_says_which_part_was_wrong(anna, new_client):
    wrong, unknown = log_in(new_client(), "κάτι άλλο"), log_in(new_client(), email="nobody@example.org")
    assert wrong.status_code == unknown.status_code == 400 and wrong.json() == unknown.json()


def test_guessing_is_stopped_even_with_the_right_password(anna, new_client):
    client = new_client()
    codes = [log_in(client, f"δοκιμή {i}").status_code for i in range(11)]
    assert codes == [400] * 10 + [429] and log_in(client).status_code == 429


def test_log_out_ends_the_session_on_the_server(anna, new_client):
    token = anna.cookies[api.COOKIE]
    anna.post(f"{URL}/logout")
    thief = new_client()
    thief.cookies.set(api.COOKIE, token)
    assert account(anna) is None and account(thief) is None


@pytest.mark.parametrize("method, path", [
    ("get", "/data"), ("put", "/data"), ("get", "/sessions"), ("post", "/logout-others"), ("post", "/name"),
    ("post", "/email"), ("post", "/password"), ("post", "/delete")])
def test_everything_personal_needs_a_session(new_client, method, path):
    body = {"name": "x", "email": "x@example.org", "password": "x", "current": "x", "version": 0, "data": {}}
    assert new_client().request(method, URL + path, json=body).status_code == 401


def test_changing_the_password_closes_the_other_sessions(anna, new_client):
    other = new_client()
    log_in(other)
    assert [s["current"] for s in anna.get(f"{URL}/sessions").json()["sessions"]].count(True) == 1
    assert anna.post(f"{URL}/password", json={"current": "λάθος", "password": "πράσινο βιβλίο"}).status_code == 400
    assert anna.post(f"{URL}/password", json={"current": ANNA["password"], "password": "πράσινο βιβλίο"}).status_code == 200
    assert account(anna) and account(other) is None
    assert log_in(other).status_code == 400 and log_in(other, "πράσινο βιβλίο").status_code == 200


def test_log_out_everywhere_else(anna, new_client):
    other = new_client()
    log_in(other)
    anna.post(f"{URL}/logout-others")
    assert account(anna) and account(other) is None


def test_name_and_email_change(anna, new_client):
    new_client().post(f"{URL}/signup", json={**ANNA, "email": "nikos@example.org"})
    assert anna.post(f"{URL}/name", json={"name": "Άννα Κ."}).json()["account"]["name"] == "Άννα Κ."
    change = lambda email, password=ANNA["password"]: anna.post(f"{URL}/email", json={"email": email, "password": password})
    assert change("nikos@example.org").status_code == 409
    assert change("new@example.org", "λάθος").status_code == 400
    assert change("new@example.org").json()["account"]["email"] == "new@example.org"


def test_deleting_removes_everything(anna, new_client, database):
    assert anna.post(f"{URL}/delete", json={"password": "λάθος"}).status_code == 400
    assert anna.post(f"{URL}/delete", json={"password": ANNA["password"]}).status_code == 200
    with database._db.connect() as db:
        assert all(db.execute(text(f"select count(*) from {name}")).scalar() == 0 for name in ("accounts", "sessions", "resets"))


def test_reset_link_works_once_and_closes_old_sessions(anna, new_client, mails):
    client = new_client()
    assert client.post(f"{URL}/forgot", json={"email": "anna@example.org"}).json() == {"ok": True}
    assert client.post(f"{URL}/forgot", json={"email": "nobody@example.org"}).json() == {"ok": True}
    assert [to for to, _ in mails] == ["anna@example.org"] and "https://site.example/#reset=" in mails[0][1]
    token = mails[0][1].split("#reset=")[1].split()[0]
    use = lambda password: client.post(f"{URL}/reset", json={"token": token, "password": password})
    assert use("μικρός").status_code == 400            # ο σύνδεσμος δεν χάνεται με έναν κακό κωδικό
    assert use("πράσινο βιβλίο").status_code == 200 and account(client)
    assert use("κόκκινο βιβλίο").status_code == 400
    assert account(anna) is None


def test_an_old_reset_link_is_refused(anna, new_client, mails, monkeypatch):
    monkeypatch.setattr(store_module, "RESET_SECONDS", -1)
    new_client().post(f"{URL}/forgot", json={"email": "anna@example.org"})
    token = mails[0][1].split("#reset=")[1].split()[0]
    assert new_client().post(f"{URL}/reset", json={"token": token, "password": "πράσινο βιβλίο"}).status_code == 400


def test_mails_are_limited_and_need_a_mail_service(anna, new_client, mails, monkeypatch):
    ask = lambda: new_client().post(f"{URL}/forgot", json={"email": "anna@example.org"}).status_code
    assert [ask() for _ in range(4)] == [200, 200, 200, 429]
    monkeypatch.setattr(mailer, "can_send", lambda: False)
    assert ask() == 503


def test_work_is_saved_without_overwriting_another_device(anna, new_client):
    phone = new_client()
    log_in(phone)
    save = lambda client, version, data: client.put(f"{URL}/data", json={"version": version, "data": data})
    assert anna.get(f"{URL}/data").json() == {"version": 0, "data": None}
    assert save(anna, 0, {"a": "ΓΡΑΨΕ 'ω'\0"}).json() == {"version": 1}
    late = save(phone, 0, {"b": 1})
    assert late.status_code == 409 and late.json() == {"version": 1, "data": {"a": "ΓΡΑΨΕ 'ω'\0"}}
    assert save(phone, 1, {"b": 1}).json() == {"version": 2}


def test_a_tab_left_open_cannot_write_to_the_next_account(anna, new_client):
    other = new_client()
    other.post(f"{URL}/signup", json={**ANNA, "email": "nikos@example.org"})
    stale = {"X-Account": account(anna)["id"]}
    assert other.put(f"{URL}/data", json={"version": 0, "data": {}}, headers=stale).status_code == 401
    assert other.get(f"{URL}/data", headers=stale).status_code == 401
    assert anna.get(f"{URL}/data", headers=stale).status_code == 200


def test_strange_or_huge_data_is_refused(anna):
    for body in (b"", b"[]", b'{"version":"0","data":{}}', b'{"version":0,"data":[]}', b"[" * 100_000):
        assert anna.put(f"{URL}/data", content=body).status_code == 400
    assert anna.put(f"{URL}/data", content=b" " * (api.MAX_DATA + 1)).status_code == 413


def test_without_a_database_the_rest_still_works():
    assert TestClient(main.app).get(URL).json() == {"enabled": False, "can_reset": False, "account": None}


def test_provider_addresses_are_understood():
    assert store_module._engine_for("postgres://u:p@h/db").url.drivername == "postgresql+psycopg"
