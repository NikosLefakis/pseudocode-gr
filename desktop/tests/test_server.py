import socket
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

DESKTOP = Path(__file__).parents[1]
sys.path[:0] = [str(DESKTOP), str(DESKTOP.parent / "backend")]
import server                                               # noqa: E402
from server import HOST, ORIGIN, create_app, reserve_port    # noqa: E402

PROGRAM = "ΠΡΟΓΡΑΜΜΑ Α\nΑΡΧΗ\n  ΓΡΑΨΕ 1 + 1\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"
OUTSIDERS = [{"origin": "https://example.com"}, {"origin": "null"}, {"host": "example.com"}, {"host": "127.0.0.1:80"}]


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    page = tmp_path_factory.mktemp("page")
    (page / "index.html").write_text("<h1>ΓΛΩΣΣΑ</h1>", encoding="utf-8")
    return TestClient(create_app(page), base_url=ORIGIN)


def test_serves_the_page_with_a_policy_and_the_api(client):
    page = client.get("/")
    assert "ΓΛΩΣΣΑ" in page.text and "default-src 'none'" in page.headers["content-security-policy"]
    assert client.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/../server.py", "/%2e%2e/server.py", "/..%2f..%2fserver.py"])
def test_serves_nothing_outside_the_page(client, path):
    assert client.get(path).status_code == 404


@pytest.mark.parametrize("headers", OUTSIDERS)
def test_other_sites_are_refused(client, headers):
    assert client.get("/api/health", headers=headers).status_code == 403
    with pytest.raises(WebSocketDisconnect), client.websocket_connect("/ws/execute", headers={"origin": ORIGIN, "host": HOST, **headers}):
        pass


def test_websocket_without_origin_is_refused(client):
    with pytest.raises(WebSocketDisconnect), client.websocket_connect("/ws/execute", headers={"host": HOST}):
        pass


def test_runs_a_program(client):
    with client.websocket_connect("/ws/execute", headers={"origin": ORIGIN, "host": HOST}) as ws:
        ws.send_json({"code": PROGRAM})
        events = [ws.receive_json()]
        while events[-1]["type"] != "done":
            events.append(ws.receive_json())
    assert "2\n" in [event.get("text") for event in events]


def test_the_port_is_taken_once(monkeypatch):
    with socket.socket() as probe:   # όχι η κανονική θύρα: μπορεί η εφαρμογή να είναι ανοιχτή
        probe.bind(("127.0.0.1", 0))
        monkeypatch.setattr(server, "PORT", probe.getsockname()[1])
    first = reserve_port()
    try:
        first.listen()
        with pytest.raises(OSError):
            reserve_port()
    finally:
        first.close()
