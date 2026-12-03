#!/usr/bin/env python3
"""Report Inbox backend.

Local reports live in Kiro Crew's artifact library. Remote agents publish to
shared JSON feeds; this backend fetches those feeds and keeps per-report
read/archive/deleted state in the app's data directory.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

APP_NAME = os.environ.get("KIROCREW_APP_NAME", "report-inbox")
PORT = int(os.environ.get("PORT", "9100"))
MAX_BODY_BYTES = 64 * 1024
MAX_FEED_BYTES = 8 * 1024 * 1024
MAX_REPORT_HTML = 2 * 1024 * 1024
FEED_TIMEOUT_SECS = 8
FEED_CACHE_SECS = 15
# The gateway proxy gives up after 30 s; answer before that and let a slow sync finish in the background.
REMOTE_WAIT_SECS = 20
SLUG_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$")
REPORT_KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,299}$")
REMOTE_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
SSH_HOST_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.@-]{0,254}$")
REMOTE_PATH_RE = re.compile(r"^[A-Za-z0-9~/][A-Za-z0-9_./~-]{0,255}$")
DEFAULT_REMOTE_PATH = "~/.kiro/crew/artifacts"
SYNC_TIMEOUT_SECS = 60

try:
    from kiro_crew.apps.proxy_auth import verify_proxy_request
except Exception:  # fail closed when the host seam is unavailable
    def verify_proxy_request(header: str, **_kwargs: object) -> bool:  # type: ignore[misc]
        return False


def _data_dir() -> Path:
    configured = os.environ.get("KIROCREW_APP_DATA_DIR") or os.environ.get("KIROCREW_APP_DATA")
    if configured:
        return Path(configured).expanduser()
    home = os.environ.get("KIROCREW_HOME")
    base = Path(home).expanduser() if home else Path.home() / ".kiro" / "crew"
    return base / "apps" / APP_NAME / "data"


DATA_DIR = _data_dir()
STATE_FILE = DATA_DIR / "state.json"
CONFIG_FILE = DATA_DIR / "config.json"
_LOCK = threading.Lock()
_REMOTE_CACHE: dict[str, Any] = {"at": 0.0, "payload": {"reports": [], "errors": []}}


def _empty_state() -> dict[str, list[str]]:
    return {"read": [], "archived": [], "deleted": []}


def _empty_config() -> dict[str, list[dict[str, str]]]:
    return {"feeds": []}


def _clean_keys(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    out: list[str] = []
    seen: set[str] = set()
    for item in value:
        if isinstance(item, str) and REPORT_KEY_RE.match(item) and item not in seen:
            seen.add(item)
            out.append(item)
        if len(out) >= 5000:
            break
    return out


def _load_json(path: Path, fallback: Any) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, TypeError):
        return fallback


def _write_json(path: Path, value: Any) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    payload = json.dumps(value, indent=2, sort_keys=True) + "\n"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as handle:
            handle.write(payload)
        os.replace(tmp, path)
    finally:
        try:
            if tmp.exists():
                tmp.unlink()
        except OSError:
            pass


def _load_state() -> dict[str, list[str]]:
    raw = _load_json(STATE_FILE, {})
    if not isinstance(raw, dict):
        raw = {}
    return {
        "read": _clean_keys(raw.get("read")),
        "archived": _clean_keys(raw.get("archived")),
        "deleted": _clean_keys(raw.get("deleted")),
    }


def _save_state(state: dict[str, list[str]]) -> None:
    _write_json(STATE_FILE, state)


def _apply_action(state: dict[str, list[str]], body: dict[str, Any]) -> dict[str, list[str]]:
    action = body.get("action")
    key = body.get("key", body.get("slug"))
    if action == "set":
        return {
            "read": _clean_keys(body.get("read")),
            "archived": _clean_keys(body.get("archived")),
            "deleted": _clean_keys(body.get("deleted")),
        }
    if not isinstance(key, str) or not REPORT_KEY_RE.match(key):
        raise ValueError("invalid report key")
    read = set(state["read"])
    archived = set(state["archived"])
    deleted = set(state["deleted"])
    if action == "read":
        read.add(key)
    elif action == "unread":
        read.discard(key)
    elif action == "archive":
        archived.add(key)
    elif action == "unarchive":
        archived.discard(key)
    elif action == "delete":
        deleted.add(key)
        read.discard(key)
        archived.discard(key)
    elif action == "restore":
        deleted.discard(key)
    elif action == "forget":
        deleted.discard(key)
        read.discard(key)
        archived.discard(key)
    else:
        raise ValueError("invalid action")
    return {"read": sorted(read), "archived": sorted(archived), "deleted": sorted(deleted)}


def _load_config() -> dict[str, list[dict[str, str]]]:
    raw = _load_json(CONFIG_FILE, {})
    feeds = raw.get("feeds") if isinstance(raw, dict) else []
    if not isinstance(feeds, list):
        return _empty_config()
    clean: list[dict[str, str]] = []
    seen: set[str] = set()
    for feed in feeds:
        if not isinstance(feed, dict):
            continue
        feed_id = feed.get("id")
        name = feed.get("name")
        url = feed.get("url")
        token = feed.get("token", "")
        if not isinstance(feed_id, str) or not SLUG_RE.match(feed_id) or feed_id in seen:
            continue
        if not isinstance(name, str) or not name.strip() or len(name) > 80:
            continue
        if feed.get("host"):
            try:
                host = _clean_ssh_host(feed.get("host"))
                path = _clean_remote_path(feed.get("path") or DEFAULT_REMOTE_PATH)
            except ValueError:
                continue
            seen.add(feed_id)
            clean.append({"id": feed_id, "name": name.strip(), "host": host, "path": path})
            continue
        try:
            clean_url = _clean_feed_url(url)
        except ValueError:
            continue
        if not isinstance(token, str) or len(token) > 4096:
            continue
        seen.add(feed_id)
        clean.append({"id": feed_id, "name": name.strip(), "url": clean_url, "token": token})
    return {"feeds": clean}


def _clean_ssh_host(value: Any) -> str:
    """An ssh host or ~/.ssh/config alias. Never starts with '-' (option injection)."""
    if not isinstance(value, str):
        raise ValueError("invalid SSH host")
    host = value.strip()
    if not SSH_HOST_RE.match(host) or host.count("@") > 1:
        raise ValueError("invalid SSH host")
    return host


def _clean_remote_path(value: Any) -> str:
    if not isinstance(value, str):
        raise ValueError("invalid remote path")
    path = value.strip()
    if not REMOTE_PATH_RE.match(path) or ".." in path.split("/"):
        raise ValueError("invalid remote path")
    return path


def _rsync_binary() -> str:
    found = shutil.which("rsync")
    if found:
        return found
    for candidate in ("/opt/homebrew/bin/rsync", "/usr/local/bin/rsync", "/usr/bin/rsync"):
        if os.path.exists(candidate):
            return candidate
    raise RuntimeError("rsync is not installed")


def _sync_ssh_feed(feed: dict[str, str]) -> list[dict[str, Any]]:
    """Pull a crew's artifact folders over SSH, then read the tagged HTML reports.

    Only meta.json and current.html of each artifact are copied. SSH uses your own
    keys and ssh config; host keys must already be trusted (no first-use prompt).
    """
    dest = DATA_DIR / "remote" / feed["id"]
    dest.mkdir(parents=True, exist_ok=True)
    source = f"{feed['host']}:{feed['path'].rstrip('/')}/"
    command = [
        _rsync_binary(),
        "-a",
        "--delete",
        "--prune-empty-dirs",
        "--max-size=3m",
        "--include=/*/",
        "--include=/*/meta.json",
        "--include=/*/current.html",
        "--exclude=*",
        "-e",
        "ssh -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=yes",
        "--",
        source,
        f"{dest}/",
    ]
    result = subprocess.run(  # noqa: S603 -- argv list, host and path validated above
        command, capture_output=True, text=True, timeout=SYNC_TIMEOUT_SECS, check=False
    )
    if result.returncode != 0:
        lines = [ln.strip() for ln in (result.stderr or "").strip().splitlines() if ln.strip()]
        raise RuntimeError(" | ".join(lines[:3])[:400] if lines else f"rsync exited {result.returncode}")
    out: list[dict[str, Any]] = []
    for meta_path in sorted(dest.glob("*/meta.json")):
        slug = meta_path.parent.name
        if not SLUG_RE.match(slug):
            continue
        meta = _load_json(meta_path, None)
        if not isinstance(meta, dict):
            continue
        tags = [t for t in (meta.get("tags") or []) if isinstance(t, str)]
        if "report-inbox" not in tags or meta.get("kind") != "html":
            continue
        try:
            html = (meta_path.parent / "current.html").read_text(encoding="utf-8")
        except OSError:
            continue
        if len(html) > MAX_REPORT_HTML:
            html = ""
        agent = next((t[6:] for t in tags if t.startswith("agent:") and t[6:]), "Remote agent")
        name = meta.get("name")
        description = meta.get("description", "")
        out.append(
            {
                "key": f"remote:{feed['id']}:{slug}",
                "id": slug,
                "source": "remote",
                "source_id": feed["id"],
                "source_name": feed["name"],
                "name": name.strip()[:300] if isinstance(name, str) and name.strip() else slug,
                "agent": agent[:120],
                "description": description.strip()[:1000] if isinstance(description, str) else "",
                "created_at": meta.get("created_at") if isinstance(meta.get("created_at"), str) else "",
                "updated_at": meta.get("updated_at") if isinstance(meta.get("updated_at"), str) else "",
                "html": html,
            }
        )
    return out


def _save_config(config: dict[str, list[dict[str, str]]]) -> None:
    _write_json(CONFIG_FILE, config)
    _REMOTE_CACHE["at"] = 0.0


def _public_config(config: dict[str, list[dict[str, str]]]) -> dict[str, Any]:
    return {
        "feeds": [
            {
                "id": feed["id"],
                "name": feed["name"],
                "url": feed.get("url", ""),
                "host": feed.get("host", ""),
                "path": feed.get("path", ""),
                "has_token": bool(feed.get("token")),
            }
            for feed in config["feeds"]
        ]
    }


def _clean_feed_url(value: Any) -> str:
    if not isinstance(value, str) or len(value) > 2048:
        raise ValueError("invalid feed URL")
    parsed = urlsplit(value.strip())
    if parsed.scheme not in ("https", "http") or not parsed.hostname:
        raise ValueError("invalid feed URL")
    if parsed.username or parsed.password:
        raise ValueError("feed URL must not contain credentials")
    if parsed.scheme == "http" and parsed.hostname not in ("localhost", "127.0.0.1", "::1"):
        raise ValueError("remote feeds must use https")
    return parsed.geturl()


class _SameHostRedirect(HTTPRedirectHandler):
    """Follow redirects only to the same HTTPS origin, never to a new host."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        try:
            clean = _clean_feed_url(newurl)
        except ValueError:
            return None
        old = urlsplit(req.full_url)
        new = urlsplit(clean)
        if (old.scheme, old.hostname, old.port) != (new.scheme, new.hostname, new.port):
            return None
        return super().redirect_request(req, fp, code, msg, headers, clean)


def _new_feed_id(name: str, existing: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:32] or "feed"
    candidate = base
    while candidate in existing:
        candidate = f"{base}-{uuid.uuid4().hex[:6]}"
    return candidate


def _fetch_feed(feed: dict[str, str]) -> list[dict[str, Any]]:
    headers = {"Accept": "application/json", "User-Agent": "KiroCrew-ReportInbox/0.1"}
    if feed.get("token"):
        headers["Authorization"] = f"Bearer {feed['token']}"
    request = Request(feed["url"], headers=headers)
    opener = build_opener(_SameHostRedirect)
    with opener.open(request, timeout=FEED_TIMEOUT_SECS) as response:  # noqa: S310 -- validated http(s) URL
        raw = response.read(MAX_FEED_BYTES + 1)
    if len(raw) > MAX_FEED_BYTES:
        raise ValueError("feed is too large")
    payload = json.loads(raw.decode("utf-8"))
    items = payload.get("reports") if isinstance(payload, dict) else payload
    if not isinstance(items, list):
        raise ValueError("feed has no reports list")
    out: list[dict[str, Any]] = []
    for item in items[:500]:
        if not isinstance(item, dict):
            continue
        report_id = item.get("id")
        title = item.get("title", item.get("name"))
        if not isinstance(report_id, str) or not REMOTE_ID_RE.match(report_id):
            continue
        if not isinstance(title, str) or not title.strip():
            continue
        html = item.get("html", item.get("content", ""))
        if not isinstance(html, str):
            html = ""
        if len(html) > MAX_REPORT_HTML:
            html = ""
        agent = item.get("agent", "Remote agent")
        description = item.get("description", "")
        created_at = item.get("created_at", item.get("createdAt", ""))
        updated_at = item.get("updated_at", item.get("updatedAt", created_at))
        out.append(
            {
                "key": f"remote:{feed['id']}:{report_id}",
                "id": report_id,
                "source": "remote",
                "source_id": feed["id"],
                "source_name": feed["name"],
                "name": title.strip()[:300],
                "agent": agent.strip()[:120] if isinstance(agent, str) and agent.strip() else "Remote agent",
                "description": description.strip()[:1000] if isinstance(description, str) else "",
                "created_at": created_at if isinstance(created_at, str) else "",
                "updated_at": updated_at if isinstance(updated_at, str) else "",
                "html": html,
            }
        )
    return out


def _refresh_remote() -> None:
    config = _load_config()
    reports: list[dict[str, Any]] = []
    errors: list[dict[str, str]] = []
    for feed in config["feeds"]:
        try:
            reports.extend(_sync_ssh_feed(feed) if feed.get("host") else _fetch_feed(feed))
        except Exception as exc:  # one bad feed must not hide the others
            errors.append({"feed": feed["name"], "error": str(exc)[:300] or type(exc).__name__})
    with _LOCK:
        _REMOTE_CACHE["at"] = time.monotonic()
        _REMOTE_CACHE["payload"] = {"reports": reports, "errors": errors}


def _remote_reports() -> dict[str, Any]:
    with _LOCK:
        if time.monotonic() - float(_REMOTE_CACHE.get("at", 0.0)) < FEED_CACHE_SECS:
            return _REMOTE_CACHE["payload"]
        refresh = _REMOTE_CACHE.get("refresh")
        if refresh is None or not refresh.is_alive():
            refresh = threading.Thread(target=_refresh_remote, daemon=True)
            _REMOTE_CACHE["refresh"] = refresh
            refresh.start()
    refresh.join(REMOTE_WAIT_SECS)
    with _LOCK:
        return _REMOTE_CACHE["payload"]


class Handler(BaseHTTPRequestHandler):
    server_version = "KiroCrew-ReportInbox/0.2"

    def log_message(self, *_args: object) -> None:
        pass

    def _json(self, code: int, data: Any) -> None:
        payload = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(payload)

    def _body(self) -> bytes:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length < 0 or length > MAX_BODY_BYTES:
            raise ValueError("body too large")
        return self.rfile.read(length) if length else b""

    def _authorized(self, method: str, body: bytes) -> bool:
        return verify_proxy_request(
            self.headers.get("X-KiroCrew-Proxy", ""),
            method=method,
            target=self.path,
            body=body,
        )

    def _route(self) -> str:
        path = self.path.split("?", 1)[0].rstrip("/") or "/"
        if path.startswith("/api/"):
            return path[4:]
        if path == "/api":
            return "/"
        return path

    def do_GET(self) -> None:
        route = self._route()
        if route in ("/", "/health"):
            self._json(200, {"status": "ok", "app": APP_NAME})
            return
        if not self._authorized("GET", b""):
            self._json(401, {"error": "unauthorized"})
            return
        if route == "/state":
            with _LOCK:
                self._json(200, _load_state())
            return
        if route == "/config":
            with _LOCK:
                self._json(200, _public_config(_load_config()))
            return
        if route == "/remote-reports":
            self._json(200, _remote_reports())
            return
        self._json(404, {"error": "not found"})

    def do_POST(self) -> None:
        try:
            body = self._body()
        except ValueError:
            self._json(413, {"error": "request body too large"})
            return
        if not self._authorized("POST", body):
            self._json(401, {"error": "unauthorized"})
            return
        route = self._route()
        try:
            payload = json.loads(body or b"{}")
            if not isinstance(payload, dict):
                raise ValueError("invalid body")
            if route == "/state":
                with _LOCK:
                    state = _apply_action(_load_state(), payload)
                    _save_state(state)
                self._json(200, state)
                return
            if route == "/config":
                with _LOCK:
                    config = _load_config()
                    action = payload.get("action")
                    if action == "add_ssh_feed":
                        name = payload.get("name")
                        if not isinstance(name, str) or not name.strip() or len(name) > 80:
                            raise ValueError("invalid source name")
                        host = _clean_ssh_host(payload.get("host"))
                        path = _clean_remote_path(payload.get("path") or DEFAULT_REMOTE_PATH)
                        feed_id = _new_feed_id(name, {feed["id"] for feed in config["feeds"]})
                        config["feeds"].append({"id": feed_id, "name": name.strip(), "host": host, "path": path})
                    elif action == "add_feed":
                        name = payload.get("name")
                        if not isinstance(name, str) or not name.strip() or len(name) > 80:
                            raise ValueError("invalid feed name")
                        url = _clean_feed_url(payload.get("url"))
                        token = payload.get("token", "")
                        if not isinstance(token, str) or len(token) > 4096:
                            raise ValueError("invalid token")
                        feed_id = _new_feed_id(name, {feed["id"] for feed in config["feeds"]})
                        config["feeds"].append(
                            {"id": feed_id, "name": name.strip(), "url": url, "token": token.strip()}
                        )
                    elif action == "remove_feed":
                        feed_id = payload.get("id")
                        config["feeds"] = [feed for feed in config["feeds"] if feed["id"] != feed_id]
                    else:
                        raise ValueError("invalid action")
                    _save_config(config)
                    self._json(200, _public_config(config))
                return
            self._json(404, {"error": "not found"})
        except (ValueError, TypeError, json.JSONDecodeError) as exc:
            self._json(400, {"error": str(exc)[:200]})
        except OSError:
            self._json(500, {"error": "could not save data"})


class Server(ThreadingHTTPServer):
    allow_reuse_address = not sys.platform.startswith("win")
    daemon_threads = True


if __name__ == "__main__":
    print(f"{APP_NAME} backend on 127.0.0.1:{PORT}", flush=True)
    Server(("127.0.0.1", PORT), Handler).serve_forever()