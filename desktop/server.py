"""Ο τοπικός διακομιστής της εφαρμογής: η σελίδα του frontend και το API του backend, σε μία διεύθυνση.

Η θύρα είναι σταθερή, γιατί με αυτήν δένει το localStorage: με άλλη θύρα τα προφίλ θα έμοιαζαν χαμένα.
Μια ιστοσελίδα ανοιχτή στον browser του μαθητή μπορεί να καλέσει το 127.0.0.1, γι' αυτό ελέγχονται
η διεύθυνση και η προέλευση κάθε αιτήματος.
"""
import socket
import sys
import threading
import time
from pathlib import Path

import uvicorn
from fastapi.staticfiles import StaticFiles

PORT   = 27813   # κάτω από τις θύρες που μοιράζουν προσωρινά τα λειτουργικά
HOST   = f"127.0.0.1:{PORT}"
ORIGIN = f"http://{HOST}"
START_TIMEOUT = 30

CONTENT_POLICY = "; ".join([
    "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
    "font-src 'self' data:", f"connect-src 'self' ws://{HOST}", "worker-src 'self' blob:",
    "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
])
PAGE_HEADERS = [(b"content-security-policy", CONTENT_POLICY.encode()), (b"x-content-type-options", b"nosniff")]


def is_ours(scope) -> bool:
    headers = {name: value.decode("latin-1") for name, value in scope["headers"]}
    origin = headers.get(b"origin")
    # Ο browser στέλνει πάντα Origin στο WebSocket και σε αιτήματα από άλλη σελίδα
    return headers.get(b"host") == HOST and (origin == ORIGIN or (origin is None and scope["type"] == "http"))


def local_only(app):
    """Το ίδιο ASGI app, κλειστό σε ό,τι δεν έρχεται από το παράθυρό μας."""
    async def guard(scope, receive, send):
        async def send_with_policy(message):
            if message["type"] == "http.response.start":
                message = {**message, "headers": [*message.get("headers", []), *PAGE_HEADERS]}
            await send(message)

        if scope["type"] == "lifespan" or is_ours(scope):
            await app(scope, receive, send_with_policy)
        elif scope["type"] == "websocket":
            await receive()
            await send({"type": "websocket.close", "code": 1008})
        else:
            await send({"type": "http.response.start", "status": 403, "headers": []})
            await send({"type": "http.response.body", "body": b""})
    return guard


def create_app(page: Path):
    from main import app   # το backend/main.py, όπως τρέχει και στο site
    app.mount("/", StaticFiles(directory=page, html=True))
    return local_only(app)


def reserve_port() -> socket.socket:
    """Σηκώνει OSError αν τη θύρα την έχει άλλο πρόγραμμα, ή η ίδια εφαρμογή ανοιχτή ήδη."""
    listener = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    # Στα Windows το SO_REUSEADDR θα άφηνε δύο προγράμματα στην ίδια θύρα
    exclusive = sys.platform == "win32"
    listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE if exclusive else socket.SO_REUSEADDR, 1)
    try:
        listener.bind(("127.0.0.1", PORT))
    except OSError:
        listener.close()
        raise
    return listener


def serve(page: Path, listener: socket.socket):
    """Ξεκινά τον διακομιστή σε δικό του thread και επιστρέφει όταν είναι έτοιμος."""
    server = uvicorn.Server(uvicorn.Config(create_app(page), log_level="warning", access_log=False, log_config=None))
    thread = threading.Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
    thread.start()
    deadline = time.monotonic() + START_TIMEOUT
    while not server.started:
        if not thread.is_alive() or time.monotonic() > deadline:
            raise RuntimeError("Ο διερμηνευτής της ΓΛΩΣΣΑΣ δεν ξεκίνησε.")
        time.sleep(0.02)
