"""Ό,τι θα μπορούσε να κάνει κάποιος που θέλει να ρίξει το site ή να ξεγελάσει τα όριά του."""
import time

import pytest
from fastapi.exceptions import RequestValidationError
from fastapi.testclient import TestClient
from sqlalchemy.exc import SQLAlchemyError

import main
from accounts.store import AccountStore
from guards import MAX_BODY, claimed_ip, client_ip, refuse_invalid
from interactive import MAX_WAITING, InteractiveSession
from interpreter import interpreter as engine
from interpreter import run_glossa
from test_accounts import ANNA, URL, anna, database, log_in, mails, new_client  # noqa: F401 (fixtures)
from test_limits import loop, program

SITE = "https://pseudocode-gr.vercel.app"
LONG_TEXT = "s <- 'Ωα'\nΓΙΑ i ΑΠΟ 1 ΜΕΧΡΙ 12\ns <- s & s\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ\nt <- s\n"
SLOW = {
    "compares long texts": program(LONG_TEXT + loop("ΑΝ s < t ΤΟΤΕ\ni <- 1\nΤΕΛΟΣ_ΑΝ"), decl="ΑΚΕΡΑΙΕΣ: i\nΧΑΡΑΚΤΗΡΕΣ: s, t"),
    "writes nothing, forever": program(loop("ΓΡΑΨΕ_ ''")),
}


@pytest.fixture
def client():
    main._rate.clear()
    return TestClient(main.app)


class Visit:
    def __init__(self, **headers):
        self.headers = {name.replace("_", "-"): value for name, value in headers.items()}
        self.client = type("Peer", (), {"host": "192.0.2.1"})


@pytest.mark.parametrize("source", SLOW.values(), ids=SLOW)
def test_few_lines_cannot_keep_the_server_busy(source):
    started = time.perf_counter()
    result = run_glossa(source)
    assert time.perf_counter() - started < 3 and "πάρα πολλά βήματα" in result["error"]


def test_the_clock_stops_what_the_step_count_does_not(monkeypatch):
    monkeypatch.setattr(engine, "MAX_CPU_SECONDS", 0)
    assert "πάρα πολλά βήματα" in run_glossa(program(loop("x <- 1")))["error"]


def test_waiting_for_input_does_not_use_up_the_clock(monkeypatch):
    monkeypatch.setattr(engine, "MAX_CPU_SECONDS", 0.2)
    seen, session = [], None

    def slow_answer(event):
        seen.append(event)
        if event["type"] == "input_request":
            time.sleep(0.4)
            session.provide_input("5")

    session = InteractiveSession(program("ΔΙΑΒΑΣΕ x\nΓΡΑΨΕ x"), slow_answer)
    session.run()
    assert seen[-1]["success"]


def test_on_render_nobody_chooses_their_own_address(monkeypatch):
    forged = Visit(x_real_ip="1.1.1.1", x_forwarded_for="2.2.2.2, 3.3.3.3", cf_connecting_ip="198.51.100.7")
    monkeypatch.setenv("RENDER", "true")
    assert client_ip(forged) == "198.51.100.7"
    assert claimed_ip(forged) == "2.2.2.2"      # ο επισκέπτης όπως τον έγραψε η Vercel
    monkeypatch.delenv("RENDER")
    assert client_ip(forged) == "1.1.1.1"       # πίσω από το nginx.conf


def test_new_addresses_do_not_give_endless_attempts(new_client):  # noqa: F811
    visitor = new_client()
    codes = [visitor.post(f"{URL}/reset", json={"token": "x", "password": "y"}, headers={"X-Forwarded-For": f"10.0.{i // 250}.{i % 250}"}).status_code
             for i in range(601)]
    assert set(codes[:600]) == {400} and codes[600] == 429


@pytest.mark.parametrize("origin, allowed", [
    (SITE, True), ("http://localhost:3000", True), ("https://pseudocode-gr-evil.vercel.app", False),
    ("https://pseudocode-gr.vercel.app.evil.example", False), ("null", False),
])
def test_only_our_page_reads_the_answers(client, origin, allowed):
    reply = client.get("/api/health", headers={"Origin": origin})
    assert (reply.headers.get("access-control-allow-origin") == origin) is allowed
    assert "access-control-allow-credentials" not in reply.headers


def test_the_list_of_addresses_is_not_public(client):
    assert {client.get(path).status_code for path in ("/docs", "/redoc", "/openapi.json")} == {404}


def test_huge_requests_are_cut_with_or_without_a_declared_size(client):
    def pieces():
        for _ in range(MAX_BODY // 100_000 + 2):
            yield b"x" * 100_000

    json_type = {"Content-Type": "application/json"}
    assert client.post("/api/execute", content=b"x" * (MAX_BODY + 1), headers=json_type).status_code == 413
    assert client.post("/api/execute", content=pieces(), headers=json_type).status_code == 413
    assert client.post("/api/execute", json={"code": "", "inputs": ["9" * 10_001]}).status_code == 422


def test_refusals_do_not_repeat_what_was_sent(client):
    reply = client.post("/api/grade", json={"code": "μυστικό"})
    assert reply.status_code == 422 and "μυστικό" not in reply.text


def test_syntax_checks_are_limited_too(client):
    codes = [client.post("/api/validate", json={"code": ""}).status_code for _ in range(31)]
    assert codes[29:] == [200, 429]


def test_unasked_answers_do_not_fill_the_memory():
    session = InteractiveSession("", lambda event: None)
    for _ in range(MAX_WAITING * 2):
        session.provide_input("1")
        session.resume(True, [])
    assert session._inputs.qsize() == session._commands.qsize() == MAX_WAITING


@pytest.mark.parametrize("bad", ["\\u0000", "\\ud800"])
def test_strange_characters_never_break_the_server(new_client, bad):  # noqa: F811
    visitor = new_client()
    visitor.app.add_exception_handler(RequestValidationError, refuse_invalid)
    json_type = {"Content-Type": "application/json"}
    for field in ("name", "email", "password"):
        fields = {**ANNA, field: ANNA[field] + "@@"}
        body = "{" + ", ".join(f'"{k}": "{v}"' for k, v in fields.items()).replace("@@", bad) + "}"
        for path in ("signup", "login"):
            assert visitor.post(f"{URL}/{path}", content=body.encode(), headers=json_type).status_code < 500, (field, path)


def test_changing_email_cancels_links_sent_to_the_old_one(anna, new_client, mails):  # noqa: F811
    visitor = new_client()
    visitor.post(f"{URL}/forgot", json={"email": ANNA["email"]})
    token = str(mails[0]).split("#reset=")[1].split("\\n")[0].split()[0]
    assert anna.post(f"{URL}/email", json={"email": "new@example.org", "password": ANNA["password"]}).status_code == 200
    assert visitor.post(f"{URL}/reset", json={"token": token, "password": "πράσινο βιβλίο"}).status_code == 400


def test_database_errors_do_not_reveal_what_was_sent(tmp_path):
    store = AccountStore(f"sqlite:///{tmp_path}/test.db")
    with pytest.raises(SQLAlchemyError) as error:
        with store._begin() as db:
            db.exec_driver_sql("INSERT INTO nowhere VALUES (?)", ("secret@example.org",))
    assert "secret@example.org" not in str(error.value)
