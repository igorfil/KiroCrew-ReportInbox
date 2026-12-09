"""Runs backend/server.py as a real process and talks to it over HTTP, the way the gateway does."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import socket
import subprocess
import sys
import threading
import time
from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.error import HTTPError
from urllib.request import ProxyHandler, Request, build_opener

import pytest

ROOT = Path(__file__).resolve().parents[1]
SERVER = ROOT / "backend" / "server.py"
FAKE_HOST = Path(__file__).parent / "fake_host"
FIXTURES = Path(__file__).parent / "fixtures"
SECRET = "test-proxy-secret"
_OPENER = build_opener(ProxyHandler({}))


@dataclass(frozen=True)
class Response:
    status: int
    body: Any


def sign(method: str, target: str, body: bytes, secret: str = SECRET, ts: int | None = None) -> str:
    stamp = str(int(time.time()) if ts is None else ts)
    message = f"{stamp}:{method}:{target}:{hashlib.sha256(body).hexdigest()}"
    return f"{stamp}:{hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()}"


def send(url: str, method: str, path: str, body: Any = None, headers: dict[str, str] | None = None,
         raw: bytes | None = None) -> Response:
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else b"")
    request = Request(url + path, data=data if method != "GET" else None, method=method, headers=headers or {})
    try:
        with _OPENER.open(request, timeout=10) as response:
            return Response(response.status, json.loads(response.read() or b"null"))
    except HTTPError as exc:
        return Response(exc.code, json.loads(exc.read() or b"null"))


@dataclass(frozen=True)
class Backend:
    url: str
    home: Path
    data: Path

    def request(self, method: str, path: str, body: Any = None, *, secret: str | None = SECRET,
                raw: bytes | None = None) -> Response:
        target = f"/api{path}"
        data = raw if raw is not None else (json.dumps(body).encode() if body is not None else b"")
        headers = {"Content-Type": "application/json"}
        if secret is not None:
            headers["X-KiroCrew-Proxy"] = sign(method, target, data, secret)
        return send(self.url, method, target, headers=headers, raw=data)

    def get(self, path: str, **kwargs: Any) -> Response:
        return self.request("GET", path, **kwargs)

    def post(self, path: str, body: Any, **kwargs: Any) -> Response:
        return self.request("POST", path, body, **kwargs)


def eventually(check: Callable[[], Any], timeout: float = 10.0) -> Any:
    """The first truthy result of `check`, polled until `timeout`; fails the test otherwise."""
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        result = check()
        if result:
            return result
        time.sleep(0.05)
    pytest.fail(f"condition not met within {timeout} s")


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def write_artifact(home: Path, slug: str, name: str, **meta: Any) -> None:
    folder = home / "artifacts" / slug
    folder.mkdir(parents=True)
    defaults = {"kind": "html", "tags": [], "created_at": "2026-12-09T08:00:00+00:00",
                "updated_at": "2026-12-09T08:00:00+00:00", "content_token": f"token-{slug}"}
    (folder / "meta.json").write_text(json.dumps({"name": name, **defaults, **meta}))
    (folder / "current.html").write_text(f"<html><body><h1>{name}</h1></body></html>")


@dataclass
class FakeGateway:
    """The gateway routes the notifier calls: token exchange, notification push and ack."""
    url: str = ""
    push_limit: int = 1000
    ack_status: int = 200
    pushed: list[dict[str, Any]] = field(default_factory=list)
    acked: list[str] = field(default_factory=list)
    token_requests: list[str] = field(default_factory=list)

    def title_of(self, ts: str) -> str:
        return next(note["title"] for index, note in enumerate(self.pushed) if f"ts-{index + 1}" == ts)

    def acked_titles(self) -> list[str]:
        return sorted(self.title_of(ts) for ts in self.acked)

    def pushed_titles(self) -> list[str]:
        return sorted(note["title"] for note in self.pushed)


def _gateway_handler(gateway: FakeGateway) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args: object) -> None:
            pass

        def do_POST(self) -> None:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
            if self.path == "/api/apps/report-inbox/token":
                gateway.token_requests.append(self.headers.get("X-App-Secret", ""))
                ok = self.headers.get("X-App-Secret") == SECRET
                self._reply(200 if ok else 403, {"token": "app-token", "expires_in": 3600} if ok else {})
            elif not self.headers.get("Cookie", "").endswith("=app-token"):
                self._reply(401, {})
            elif self.path == "/api/notifications/push" and len(gateway.pushed) >= gateway.push_limit:
                self._reply(429, {"code": "push_rate_limited"})
            elif self.path == "/api/notifications/push":
                gateway.pushed.append(body)
                self._reply(200, {"ok": True, "note": {"ts": f"ts-{len(gateway.pushed)}"}})
            elif self.path == "/api/notifications/own/ack" and gateway.ack_status != 200:
                self._reply(gateway.ack_status, {"error": "permission not approved"})
            elif self.path == "/api/notifications/own/ack":
                gateway.acked.append(body["ts"])
                self._reply(200, {"ok": True})
            else:
                self._reply(404, {})

        def _reply(self, code: int, data: Any) -> None:
            payload = json.dumps(data).encode()
            self.send_response(code)
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    return Handler


@pytest.fixture
def gateway() -> Iterator[FakeGateway]:
    fake = FakeGateway()
    server = ThreadingHTTPServer(("127.0.0.1", 0), _gateway_handler(fake))
    fake.url = f"http://127.0.0.1:{server.server_address[1]}"
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield fake
    server.shutdown()


@pytest.fixture
def home(tmp_path: Path) -> Path:
    path = tmp_path / "home"
    path.mkdir()
    return path


@pytest.fixture
def start_backend(tmp_path: Path, home: Path) -> Iterator[Callable[..., Backend]]:
    """Start the backend. `host_seam=False` runs it without Kiro Crew's proxy_auth module;
    `gateway_origin` and `origin_proof` set what the gateway would hand a spawned backend."""
    processes: list[subprocess.Popen[bytes]] = []

    def start(*, host_seam: bool = True, gateway_origin: str = "", origin_proof: str | None = None,
              fake_rsync: bool = False) -> Backend:
        port = free_port()
        env = {
            **{k: v for k, v in os.environ.items() if not k.startswith("KIROCREW_")},
            "PORT": str(port),
            "KIROCREW_HOME": str(home),
            "KIROCREW_APP_DATA_DIR": str(tmp_path / "data"),
            "KIROCREW_PROXY_SECRET": SECRET,
            "PYTHONPATH": str(FAKE_HOST) if host_seam else "",
        }
        if fake_rsync:
            # SSH crews then fail to sync at once instead of reaching for a real host.
            bin_dir = tmp_path / "bin"
            bin_dir.mkdir(exist_ok=True)
            (bin_dir / "rsync").write_text("#!/bin/sh\necho 'fake rsync: no network in tests' >&2\nexit 12\n")
            (bin_dir / "rsync").chmod(0o755)
            env["PATH"] = f"{bin_dir}{os.pathsep}{env.get('PATH', '')}"
        if gateway_origin:
            proof = hmac.new(SECRET.encode(), gateway_origin.encode(), hashlib.sha256).hexdigest()
            env["KIROCREW_GATEWAY_ORIGIN"] = gateway_origin
            env["KIROCREW_GATEWAY_ORIGIN_PROOF"] = proof if origin_proof is None else origin_proof
        process = subprocess.Popen([sys.executable, str(SERVER)], env=env, stdout=subprocess.DEVNULL)
        processes.append(process)
        backend = Backend(f"http://127.0.0.1:{port}", home, tmp_path / "data")
        eventually(lambda: _answers(backend))
        return backend

    yield start
    for process in processes:
        process.terminate()
        process.wait(timeout=10)


def _answers(backend: Backend) -> bool:
    try:
        return send(backend.url, "GET", "/api/health").status == 200
    except OSError:
        return False


@pytest.fixture
def backend(start_backend: Callable[..., Backend]) -> Backend:
    return start_backend()


def load_fixture(name: str) -> Any:
    return json.loads((FIXTURES / name).read_text())
