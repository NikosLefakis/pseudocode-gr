"""Runs against a real uvicorn server: the bugs covered here are timing bugs."""
import asyncio
import json
import threading
import time

import pytest
import uvicorn
import websockets

import main

ECHO  = "ΔΙΑΒΑΣΕ x\nΓΡΑΨΕ x"
COUNT = "ΓΙΑ x ΑΠΟ 1 ΜΕΧΡΙ 20\nΓΡΑΨΕ x\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"
RECV_TIMEOUT = 5


def program(body):
    return f"ΠΡΟΓΡΑΜΜΑ T\nΜΕΤΑΒΛΗΤΕΣ\nΑΚΕΡΑΙΕΣ: x\nΑΡΧΗ\n{body}\nΤΕΛΟΣ_ΠΡΟΓΡΑΜΜΑΤΟΣ"


@pytest.fixture(scope="module")
def url():
    server = uvicorn.Server(uvicorn.Config(main.app, port=0, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    while not server.started:
        time.sleep(0.02)
    port = server.servers[0].sockets[0].getsockname()[1]
    yield f"ws://127.0.0.1:{port}/ws/execute"
    server.should_exit = True
    thread.join(5)


@pytest.fixture(autouse=True)
def clean_rate_limits():
    main._ws_rate.clear()


async def start(url, body, options=None, **kwargs):
    ws = await websockets.connect(url, **kwargs)
    await ws.send(json.dumps({"code": program(body), **(options or {})}))
    return ws


async def receive(ws):
    return json.loads(await asyncio.wait_for(ws.recv(), RECV_TIMEOUT))


async def run(url, body, inputs=(), **kwargs):
    """Returns (outputs, done event)."""
    inputs, outputs = list(inputs), []
    ws = await start(url, body, **kwargs)
    try:
        while True:
            msg = await receive(ws)
            if msg["type"] == "output":
                outputs.append(msg["text"].strip())
            elif msg["type"] == "input_request":
                await ws.send(json.dumps({"type": "input", "value": inputs.pop(0)}))
            else:
                return outputs, msg
    finally:
        await ws.close()


def test_interactive_input(url):
    outputs, done = asyncio.run(run(url, ECHO, ["42"]))
    assert outputs == ["42"] and done["success"]
    assert done["variables"] == [{"name": "x", "type": "INT", "value": "42"}]


def test_output_before_an_error_is_kept(url):
    outputs, done = asyncio.run(run(url, "ΓΡΑΨΕ 1\nΓΡΑΨΕ 1/0"))
    assert outputs == ["1"]
    assert not done["success"] and done["error_line"] == 6


def test_concurrent_runs_lose_no_output(url):
    async def scenario():
        for _ in range(3):
            results = await asyncio.gather(*[run(url, COUNT) for _ in range(30)])
            for outputs, done in results:
                assert outputs == [str(n) for n in range(1, 21)] and done["success"]
    asyncio.run(scenario())


def test_abandoned_runs_free_their_slots(url):
    async def scenario():
        for _ in range(12):
            ws = await start(url, ECHO)
            assert (await receive(ws))["type"] == "input_request"
            await ws.close()
        outputs, _ = await run(url, "ΓΡΑΨΕ 1")
        assert outputs == ["1"]
        for _ in range(50):
            if not main._active_sessions:
                return
            await asyncio.sleep(0.02)
        pytest.fail(f"sessions still active: {dict(main._active_sessions)}")
    asyncio.run(scenario())


def test_waiting_users_do_not_block_others(url):
    async def scenario():
        waiting = [await start(url, ECHO) for _ in range(15)]
        try:
            for ws in waiting:
                assert (await receive(ws))["type"] == "input_request"
            outputs, _ = await run(url, "ΓΡΑΨΕ 1")
            assert outputs == ["1"]
        finally:
            for ws in waiting:
                await ws.close()
    asyncio.run(scenario())


def test_full_server_answers_instead_of_hanging(url, monkeypatch):
    monkeypatch.setattr(main, "MAX_SESSIONS_PER_IP", 1)

    async def scenario():
        waiting = await start(url, ECHO)
        await receive(waiting)
        _, rejected = await run(url, "ΓΡΑΨΕ 1")
        other_outputs, _ = await run(url, "ΓΡΑΨΕ 1", additional_headers={"X-Real-IP": "10.0.0.9"})
        await waiting.close()
        assert "πολλά προγράμματα" in rejected["error"]
        assert other_outputs == ["1"]
    asyncio.run(scenario())


def test_rate_limit(url, monkeypatch):
    monkeypatch.setattr(main._ws_rate, "times", 2)

    async def scenario():
        return [(await run(url, "ΓΡΑΨΕ 1"))[1]["success"] for _ in range(3)]
    assert asyncio.run(scenario()) == [True, True, False]


def test_output_limit(url):
    outputs, done = asyncio.run(run(url, "ΟΣΟ 1=1 ΕΠΑΝΑΛΑΒΕ\nΓΡΑΨΕ '" + "α" * 999 + "'\nΤΕΛΟΣ_ΕΠΑΝΑΛΗΨΗΣ"))
    assert len(outputs) == 50
    assert "έγραψε πάρα πολλά" in done["error"]


def test_oversized_code_is_rejected(url):
    _, done = asyncio.run(run(url, "!" * (main.MAX_CODE_LENGTH + 1)))
    assert not done["success"]


def test_stepping_through_the_socket(url):
    async def scenario():
        ws = await start(url, "x <- 1\nx <- 2\nx <- 3\nx <- 4", {"stepping": True})
        first = await receive(ws)
        await ws.send(json.dumps({"type": "step", "breakpoints": []}))
        second = await receive(ws)
        await ws.send(json.dumps({"type": "continue", "breakpoints": [8, "8", None]}))
        third = await receive(ws)
        await ws.send(json.dumps({"type": "continue"}))
        done = await receive(ws)
        await ws.close()
        return [first["line"], second["line"], third["line"]], done
    lines, done = asyncio.run(scenario())
    assert lines == [5, 6, 8]
    assert done["success"] and done["variables"][0]["value"] == "4"


def test_abandoned_pause_frees_its_slot(url):
    async def scenario():
        ws = await start(url, "x <- 1", {"breakpoints": [5]})
        assert (await receive(ws))["type"] == "paused"
        await ws.close()
        for _ in range(50):
            if not main._active_sessions:
                return
            await asyncio.sleep(0.02)
        pytest.fail(f"sessions still active: {dict(main._active_sessions)}")
    asyncio.run(scenario())
