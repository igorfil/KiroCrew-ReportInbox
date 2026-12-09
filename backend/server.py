#!/usr/bin/env python3
"""Report Inbox backend.

Shows every HTML artifact from the local crew and from remote crews, minus what the
user's hide rules filter out. Remote crews are copied to the app's data directory on
a schedule; read/archive/deleted state and preferences live there too.
"""
from __future__ import annotations

import hashlib
import hmac
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path, PurePosixPath
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

APP_NAME = os.environ.get("KIROCREW_APP_NAME", "report-inbox")
PORT = int(os.environ.get("PORT", "9100"))
MAX_BODY_BYTES = 64 * 1024
MAX_FEED_BYTES = 8 * 1024 * 1024
MAX_REPORT_HTML = 25 * 1024 * 1024
FEED_TIMEOUT_SECS = 8
SYNC_INTERVAL_SECS = 60
NOTIFY_INTERVAL_SECS = 30
NOTIFY_CHANNEL = "new-report"
GATEWAY_TIMEOUT_SECS = 10
SLUG_RE = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$")
REPORT_KEY_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,299}$")
REMOTE_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")
SSH_HOST_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.@-]{0,254}$")
REMOTE_PATH_RE = re.compile(r"^[A-Za-z0-9~/][A-Za-z0-9_./~-]{0,255}$")
SYNC_TIMEOUT_SECS = 60
DETECT_TIMEOUT_SECS = 20
DETECT_TTL_SECS = 600
OPENED_TTL_SECS = 24 * 3600
# No StrictHostKeyChecking here: ssh's default refuses unknown hosts in batch mode, and forcing it would
# override hosts the user's ssh config deliberately configures otherwise (e.g. ones behind a proxy command).
SSH_OPTIONS = ["-o", "BatchMode=yes", "-o", "ConnectTimeout=8"]
DETECT_MARKER = "KIROCREW_ARTIFACTS="
REPORT_KINDS = ("html", "dashboard", "widget")
DEFAULT_KINDS = ["html", "dashboard"]
RULE_TYPES = ("agent", "title", "crew", "kind")
AUTO_ARCHIVE_DAYS = (0, 1, 3, 7, 30)
INBOX_TAG = "report-inbox"
WORKSPACES_ID = "workspaces"
# An index page lists the folder's reports; showing it as a report of its own is noise.
SKIP_FILES = {"index.html"}
MAX_FOLDER_FILES = 500
# Kiro Crew's label for a chat whose tab is closed. It names no agent, so never use it as one.
DELETED_SESSION = "(deleted session)"
# Tags that describe a report's cadence or purpose rather than who wrote it.
GENERIC_TAGS = {INBOX_TAG, "goal-report", "report", "reports", "weekly", "daily", "monthly", "dashboard", "summary"}
MEMBER_RE = re.compile(r"member-([a-z0-9][a-z0-9-]*[a-z0-9])", re.I)
# Must match seriesTitle() in ui/src/reports.ts: both sides decide which reports a title rule hides.
_MONTH = r"(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?"
_ORD = r"(?:st|nd|rd|th)?"
_TITLE_NOISE = [
    re.compile(rf"\b{_MONTH}\s*\d{{1,2}}{_ORD}(?:\s*[-–—]\s*(?:{_MONTH}\s*)?\d{{1,2}}{_ORD})?(?:,?\s*\d{{4}})?", re.I | re.A),
    re.compile(r"\d{4}[-/.]\d{1,2}[-/.]\d{1,2}", re.A),
    re.compile(r"\d+", re.A),
]
# Kiro Crew keeps artifacts in <data home>/artifacts, where the data home is KIROCREW_HOME or
# ~/.kiro/crew. KIROCREW_HOME may be set only in the service definition, which a plain SSH
# shell never sees, so check those first. Sent on stdin to `sh -s`, so the remote login shell
# does not have to be POSIX. Read-only: it only reads files and prints one marker line.
DETECT_SCRIPT = r"""
use_home() {
  h=$1
  case $h in
    "") return 1 ;;
    "~") h=$HOME ;;
    "~/"*) h=$HOME/${h#"~/"} ;;
  esac
  [ -d "$h/artifacts" ] || return 1
  printf 'KIROCREW_ARTIFACTS=%s\n' "$h/artifacts"
  exit 0
}
env_file=/etc/kirocrew/kirocrew.env
if [ -r "$env_file" ]; then
  use_home "$(sed -n 's/^[[:space:]]*KIROCREW_HOME=//p' "$env_file" | tail -n 1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'\$/\1/")"
fi
for unit in /etc/systemd/system/kirocrew.service "$HOME/.config/systemd/user/kirocrew.service"; do
  for f in "$unit".d/*.conf "$unit"; do
    [ -r "$f" ] || continue
    use_home "$(sed -n 's/^Environment=.*KIROCREW_HOME=\([^" ]*\).*/\1/p' "$f" | tail -n 1)"
  done
done
plist="$HOME/Library/LaunchAgents/dev.kirocrew.gateway.plist"
if [ -r "$plist" ] && command -v plutil >/dev/null 2>&1; then
  use_home "$(plutil -extract EnvironmentVariables.KIROCREW_HOME raw -o - "$plist" 2>/dev/null)"
fi
use_home "${KIROCREW_HOME:-}"
use_home "$HOME/.kiro/crew"
echo "no Kiro Crew artifacts folder found on this host; set the path for this source" >&2
exit 3
"""

try:
    from kiro_crew.apps.proxy_auth import verify_proxy_request
except Exception:  # fail closed when the host seam is unavailable
    def verify_proxy_request(header: str, **_kwargs: object) -> bool:  # type: ignore[misc]
        return False


def _data_dir() -> Path:
    configured = os.environ.get("KIROCREW_APP_DATA_DIR") or os.environ.get("KIROCREW_APP_DATA")
    if configured:
        return Path(configured).expanduser()
    return _crew_home() / "apps" / APP_NAME / "data"


def _crew_home() -> Path:
    home = os.environ.get("KIROCREW_HOME")
    return Path(home).expanduser() if home else Path.home() / ".kiro" / "crew"


DATA_DIR = _data_dir()
STATE_FILE = DATA_DIR / "state.json"
CONFIG_FILE = DATA_DIR / "config.json"
SYNC_FILE = DATA_DIR / "sync.json"
PREFS_FILE = DATA_DIR / "prefs.json"
NOTES_FILE = DATA_DIR / "notes.json"
REMOTE_DIR = DATA_DIR / "remote"
INDEX_DIR = DATA_DIR / "index"
_LOCK = threading.Lock()
_SYNC_WAKE = threading.Event()
_NOTIFY_WAKE = threading.Event()
_SYNC_LOCK = threading.Lock()
_SYNC_RUNTIME: dict[str, Any] = {"running": False, "next_at": 0.0, "active": ""}
_DETECTED_PATHS: dict[str, tuple[float, str]] = {}
_GATEWAY_TOKEN: dict[str, Any] = {"token": "", "expires_at": 0.0}


def _empty_state() -> dict[str, list[str]]:
    return {"read": [], "archived": [], "deleted": [], "updated": []}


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
    path.parent.mkdir(parents=True, exist_ok=True)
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


STATE_LISTS = ("read", "archived", "deleted", "updated")


def _load_state() -> dict[str, list[str]]:
    raw = _load_json(STATE_FILE, {})
    if not isinstance(raw, dict):
        raw = {}
    return {name: _clean_keys(raw.get(name)) for name in STATE_LISTS}


def _save_state(state: dict[str, list[str]]) -> None:
    _write_json(STATE_FILE, state)


def _apply_one(lists: dict[str, set[str]], action: Any, key: Any) -> None:
    if not isinstance(key, str) or not REPORT_KEY_RE.match(key):
        raise ValueError("invalid report key")
    read, archived, deleted, updated = (lists[name] for name in STATE_LISTS)
    if action == "read":
        read.add(key)
        updated.discard(key)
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
        for items in lists.values():
            items.discard(key)
    else:
        raise ValueError("invalid action")


def _apply_action(state: dict[str, list[str]], body: dict[str, Any]) -> dict[str, list[str]]:
    action = body.get("action")
    if action == "set":
        return {name: _clean_keys(body.get(name)) for name in STATE_LISTS}
    lists = {name: set(state[name]) for name in STATE_LISTS}
    if isinstance(action, str) and action.endswith("_many"):
        keys = body.get("keys")
        if not isinstance(keys, list) or len(keys) > 5000:
            raise ValueError("invalid report keys")
        for key in keys:
            _apply_one(lists, action[: -len("_many")], key)
    else:
        _apply_one(lists, action, body.get("key", body.get("slug")))
    return {name: sorted(items) for name, items in lists.items()}


def _clean_text(value: Any, limit: int) -> str:
    return value.strip()[:limit] if isinstance(value, str) else ""


def _series_title(name: str) -> str:
    title = name.lower()
    for pattern in _TITLE_NOISE:
        title = pattern.sub(" ", title)
    return re.sub(r"[\W_]+", " ", title, flags=re.A).strip() or name.strip().lower()


def _empty_prefs() -> dict[str, Any]:
    return {
        "kinds": list(DEFAULT_KINDS),
        "rules": [],
        "series": {},
        "known_agents": [],
        "dismissed": [],
        "auto_archive_days": 0,
        "archive_superseded": False,
        "auto_folders": True,
        "off_folders": [],
        "local_artifacts": True,
        "seeded": [],
    }


def _load_prefs() -> dict[str, Any]:
    raw = _load_json(PREFS_FILE, {})
    raw = raw if isinstance(raw, dict) else {}
    prefs = _empty_prefs()
    kinds = raw.get("kinds")
    if isinstance(kinds, list):
        prefs["kinds"] = [kind for kind in REPORT_KINDS if kind in kinds]
    rules = raw.get("rules") if isinstance(raw.get("rules"), list) else []
    prefs["rules"] = [
        {"id": rule["id"], "type": rule["type"], "value": _clean_text(rule.get("value"), 300), "enabled": rule.get("enabled") is not False}
        for rule in rules[:500]
        if isinstance(rule, dict) and rule.get("type") in RULE_TYPES
        and isinstance(rule.get("id"), str) and SLUG_RE.match(rule["id"]) and _clean_text(rule.get("value"), 300)
    ]
    series = raw.get("series") if isinstance(raw.get("series"), dict) else {}
    prefs["series"] = {
        key[:400]: {"keep": value.get("keep") if value.get("keep") in (0, 1, 3) else 0, "pinned": value.get("pinned") is True}
        for key, value in list(series.items())[:2000]
        if isinstance(key, str) and isinstance(value, dict)
    }
    for name in ("known_agents", "dismissed"):
        items = raw.get(name) if isinstance(raw.get(name), list) else []
        prefs[name] = sorted({_clean_text(item, 400) for item in items[:5000] if _clean_text(item, 400)})
    if raw.get("auto_archive_days") in AUTO_ARCHIVE_DAYS:
        prefs["auto_archive_days"] = raw["auto_archive_days"]
    prefs["archive_superseded"] = raw.get("archive_superseded") is True
    prefs["auto_folders"] = raw.get("auto_folders") is not False
    off = raw.get("off_folders") if isinstance(raw.get("off_folders"), list) else []
    prefs["off_folders"] = sorted({_clean_text(item, 1024) for item in off[:500] if _clean_text(item, 1024)})
    prefs["local_artifacts"] = raw.get("local_artifacts") is not False
    seeded = raw.get("seeded") if isinstance(raw.get("seeded"), list) else []
    prefs["seeded"] = sorted({item for item in seeded[:500] if isinstance(item, str) and SLUG_RE.match(item)})
    return prefs


def _apply_prefs_action(prefs: dict[str, Any], body: dict[str, Any]) -> dict[str, Any]:
    action = body.get("action")
    if action == "add_rule":
        rule_type = body.get("type")
        value = _clean_text(body.get("value"), 300)
        if rule_type not in RULE_TYPES or not value:
            raise ValueError("invalid rule")
        if not any(rule["type"] == rule_type and rule["value"] == value for rule in prefs["rules"]):
            prefs["rules"].append({"id": uuid.uuid4().hex[:12], "type": rule_type, "value": value, "enabled": True})
    elif action in ("remove_rule", "toggle_rule"):
        rule_id = body.get("id")
        if action == "remove_rule":
            prefs["rules"] = [rule for rule in prefs["rules"] if rule["id"] != rule_id]
        else:
            for rule in prefs["rules"]:
                if rule["id"] == rule_id:
                    rule["enabled"] = body.get("enabled") is not False
    elif action == "set_kinds":
        kinds = body.get("kinds")
        if not isinstance(kinds, list):
            raise ValueError("invalid kinds")
        prefs["kinds"] = [kind for kind in REPORT_KINDS if kind in kinds]
    elif action == "set_series":
        key = _clean_text(body.get("key"), 400)
        if not key:
            raise ValueError("invalid series")
        current = prefs["series"].get(key, {"keep": 0, "pinned": False})
        if body.get("keep") in (0, 1, 3):
            current["keep"] = body["keep"]
        if isinstance(body.get("pinned"), bool):
            current["pinned"] = body["pinned"]
        prefs["series"][key] = current
    elif action in ("keep_agent", "dismiss"):
        value = _clean_text(body.get("value"), 400)
        if not value:
            raise ValueError("invalid value")
        name = "known_agents" if action == "keep_agent" else "dismissed"
        prefs[name] = sorted(set(prefs[name]) | {value})
    elif action == "set_auto_archive":
        if body.get("days") in AUTO_ARCHIVE_DAYS:
            prefs["auto_archive_days"] = body["days"]
        if isinstance(body.get("superseded"), bool):
            prefs["archive_superseded"] = body["superseded"]
    elif action == "set_auto_folders":
        prefs["auto_folders"] = body.get("enabled") is not False
    elif action == "set_local_artifacts":
        prefs["local_artifacts"] = body.get("enabled") is not False
    elif action == "set_folder":
        key = _clean_text(body.get("key"), 1024)
        if not key:
            raise ValueError("invalid folder")
        off = set(prefs["off_folders"])
        if body.get("enabled") is False:
            off.add(key)
        else:
            off.discard(key)
        prefs["off_folders"] = sorted(off)
    else:
        raise ValueError("invalid action")
    return prefs


def _hidden_by(prefs: dict[str, Any], report: dict[str, Any]) -> str:
    """Id of the first enabled rule that hides this report, or ''. Mirrors hiddenBy() in the UI."""
    values = {
        "agent": report.get("agent", ""),
        "crew": report.get("source_name", ""),
        "kind": report.get("kind", "html"),
        "title": _series_title(str(report.get("name", ""))),
    }
    for rule in prefs["rules"]:
        if rule["enabled"] and values[rule["type"]] == rule["value"]:
            return str(rule["id"])
    return ""


def _summary_from_html(text: str, name: str) -> str:
    """A one-line summary for reports saved without a description: first paragraph, heading, or <title>."""
    for pattern in (r"<p[^>]*>(.*?)</p>", r"<h[1-3][^>]*>(.*?)</h[1-3]>", r"<title[^>]*>(.*?)</title>"):
        for match in re.finditer(pattern, text[:200_000], re.I | re.S):
            plain = html_lib.unescape(re.sub(r"<[^>]+>", " ", match.group(1)))
            plain = re.sub(r"\s+", " ", plain).strip()
            if len(plain) > 3 and "${" not in plain and plain.lower() != name.strip().lower():
                return plain[:240]
    return ""


def _load_config() -> dict[str, list[dict[str, Any]]]:
    raw = _load_json(CONFIG_FILE, {})
    feeds = raw.get("feeds") if isinstance(raw, dict) else []
    if not isinstance(feeds, list):
        return _empty_config()
    clean: list[dict[str, Any]] = []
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
        if feed.get("folder"):
            try:
                host = _clean_ssh_host(feed["host"]) if feed.get("host") else ""
                folder = _clean_remote_path(feed["folder"]) if host else _clean_local_folder(feed["folder"])
            except ValueError:
                continue
            seen.add(feed_id)
            clean.append({"id": feed_id, "name": name.strip(), "folder": folder, "host": host})
            continue
        if feed.get("host"):
            try:
                host = _clean_ssh_host(feed.get("host"))
                path = _clean_remote_path(feed["path"]) if feed.get("path") else ""
            except ValueError:
                continue
            seen.add(feed_id)
            instance = feed.get("instance") if isinstance(feed.get("instance"), str) and SLUG_RE.match(feed["instance"]) else ""
            clean.append({"id": feed_id, "name": name.strip(), "host": host, "path": path,
                          "artifacts": feed.get("artifacts") is not False, "instance": instance})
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


def _clean_local_folder(value: Any) -> str:
    """A folder on this computer. Only its *.html files are ever read."""
    if not isinstance(value, str) or not value.strip() or len(value) > 1024 or "\0" in value:
        raise ValueError("invalid folder")
    path = Path(value.strip()).expanduser()
    if not path.is_absolute() or ".." in path.parts:
        raise ValueError("folder must be a full path, like ~/reports or /Users/me/reports")
    return str(path)


def _rsync_binary() -> str:
    found = shutil.which("rsync")
    if found:
        return found
    for candidate in ("/opt/homebrew/bin/rsync", "/usr/local/bin/rsync", "/usr/bin/rsync"):
        if os.path.exists(candidate):
            return candidate
    raise RuntimeError("rsync is not installed")


def _stderr_summary(result: subprocess.CompletedProcess[str], fallback: str) -> str:
    lines = [ln.strip() for ln in (result.stderr or "").strip().splitlines() if ln.strip()]
    return " | ".join(lines[:3])[:400] if lines else fallback


def _detect_remote_path(host: str) -> str:
    """Find the remote crew's artifact folder, the same way Kiro Crew resolves its data home."""
    cached = _DETECTED_PATHS.get(host)
    if cached and time.monotonic() - cached[0] < DETECT_TTL_SECS:
        return cached[1]
    result = subprocess.run(  # noqa: S603 -- argv list, host validated, fixed script on stdin
        ["ssh", *SSH_OPTIONS, "--", host, "sh -s"],
        input=DETECT_SCRIPT,
        capture_output=True,
        text=True,
        timeout=DETECT_TIMEOUT_SECS,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(_stderr_summary(result, f"artifact folder detection exited {result.returncode}"))
    found = [ln[len(DETECT_MARKER):].strip() for ln in result.stdout.splitlines() if ln.startswith(DETECT_MARKER)]
    if not found:
        raise RuntimeError("could not detect the artifact folder; set the path for this source")
    try:
        path = _clean_remote_path(found[-1])
    except ValueError:
        raise RuntimeError(f"detected artifact folder is not a supported path: {found[-1][:200]}") from None
    _DETECTED_PATHS[host] = (time.monotonic(), path)
    return path


def _clean_run(value: Any) -> str:
    return value.strip()[:40] if isinstance(value, str) else ""


def _rsync(source: str, dest: Path, args: list[str]) -> subprocess.CompletedProcess[str]:
    # --no-links: a symlink from the remote would point at a file on this computer once copied.
    command = [_rsync_binary(), "-a", "--no-links", *args, "-e", " ".join(["ssh", *SSH_OPTIONS]), "--", source, f"{dest}/"]
    return subprocess.run(  # noqa: S603 -- argv list, host and path validated before this call
        command, capture_output=True, text=True, timeout=SYNC_TIMEOUT_SECS, check=False
    )


def _agent_of(tags: list[str], meta: dict[str, Any], fallback: str) -> str:
    """Who wrote it: agent: tag, else the member in the session key, else the session title,
    else a specific tag such as "meeting-prep". Never the chat origin ("chat") or "(deleted session)"."""
    tagged = next((t[6:] for t in tags if t.startswith("agent:") and t[6:]), "")
    member = MEMBER_RE.search(_clean_text(meta.get("session_key"), 200))
    title = _clean_text(meta.get("session_title"), 120)
    topic = next((t for t in tags if t not in GENERIC_TAGS and ":" not in t), "")
    return (tagged or (member.group(1) if member else "") or (title if title != DELETED_SESSION else "") or topic or fallback)[:120]


def _entry_from_meta(feed: dict[str, str], slug: str, meta: dict[str, Any], prefs: dict[str, Any]) -> dict[str, Any] | None:
    tags = [t for t in (meta.get("tags") or []) if isinstance(t, str)]
    kind = meta.get("kind") or "html"  # same default as the page
    tagged = INBOX_TAG in tags
    if kind not in REPORT_KINDS or (kind not in prefs["kinds"] and not tagged):
        return None
    name = _clean_text(meta.get("name"), 300) or slug
    entry = {
        "key": f"remote:{feed['id']}:{slug}",
        "id": slug,
        "source": "remote",
        "source_id": feed["id"],
        "source_name": feed["name"],
        "name": name,
        "agent": _agent_of(tags, meta, "Unknown agent"),
        "run": _clean_run(meta.get("source")),
        "kind": kind,
        "tagged": tagged,
        "content_token": _clean_text(meta.get("content_token"), 80),
        "description": _clean_text(meta.get("description"), 1000),
        "created_at": meta.get("created_at") if isinstance(meta.get("created_at"), str) else "",
        "updated_at": meta.get("updated_at") if isinstance(meta.get("updated_at"), str) else "",
    }
    entry["hidden"] = bool(_hidden_by(prefs, entry))
    return entry


def _add_summary(entry: dict[str, Any], html_path: Path) -> None:
    if entry["description"] or not html_path.is_file():
        return
    with html_path.open(encoding="utf-8", errors="replace") as handle:
        entry["summary"] = _summary_from_html(handle.read(200_000), entry["name"])


def _read_head(path: Path, limit: int = 200_000) -> str:
    try:
        with path.open(encoding="utf-8", errors="replace") as handle:
            return handle.read(limit)
    except OSError:
        return ""


def _title_from_html(text: str) -> str:
    for pattern in (r"<title[^>]*>(.*?)</title>", r"<h1[^>]*>(.*?)</h1>"):
        match = re.search(pattern, text, re.I | re.S)
        if match:
            plain = re.sub(r"\s+", " ", html_lib.unescape(re.sub(r"<[^>]+>", " ", match.group(1)))).strip()
            if plain and "${" not in plain:
                return plain[:300]
    return ""


def _agent_from_folder(parts: tuple[str, ...]) -> str:
    """workspace-member-meeting-prep/reports -> "meeting-prep"; a plain folder -> its name."""
    workspace = next((part for part in parts if part.startswith("workspace-")), "")
    if workspace:
        name = workspace[len("workspace-"):]
        return (name[len("member-"):] if name.startswith("member-") else name) or workspace
    named = [part for part in parts if part not in ("/", "")]
    if named and named[-1] == "reports" and len(named) > 1:
        return named[-2]
    return named[-1] if named else "Unknown agent"


def _report_id(*parts: str) -> str:
    clean = re.sub(r"[^A-Za-z0-9_.-]+", "-", ".".join(parts)).strip("-.")
    if not clean or not clean[0].isalnum():
        clean = f"r{clean}"
    if len(clean) > 120:
        clean = f"{clean[:100]}-{hashlib.sha1(clean.encode()).hexdigest()[:10]}"
    return clean


def _iso(timestamp: float) -> str:
    return datetime.fromtimestamp(timestamp, timezone.utc).isoformat()


def _file_entry(feed_id: str, crew: str, rid: str, agent: str, path: Path, prefs: dict[str, Any],
                this_crew: bool, file_ref: str) -> dict[str, Any]:
    """An index entry for a loose HTML file. Title comes from <title>, else the file name."""
    head = _read_head(path)
    modified = path.stat().st_mtime
    name = _title_from_html(head) or re.sub(r"[-_]+", " ", path.stem).strip() or path.stem
    entry: dict[str, Any] = {
        "key": f"remote:{feed_id}:{rid}",
        "id": rid,
        "source": "remote",
        "source_id": feed_id,
        "source_name": crew,
        "name": name,
        "agent": agent or "Unknown agent",
        "run": "",
        "kind": "html",
        "tagged": False,
        "content_token": hashlib.sha256(path.read_bytes()).hexdigest(),
        "description": "",
        "created_at": _iso(modified),
        "updated_at": _iso(modified),
        "file": file_ref,
        "this_crew": this_crew,
    }
    entry["hidden"] = bool(_hidden_by(prefs, entry))
    if not entry["hidden"]:
        entry["summary"] = _summary_from_html(head, name)
    return entry


def _html_files(folder: Path) -> list[Path]:
    try:
        files = sorted(path for path in folder.glob("*.html") if path.is_file() and not path.is_symlink() and path.name not in SKIP_FILES)
    except OSError:
        return []
    return [path for path in files if path.stat().st_size <= MAX_REPORT_HTML][:MAX_FOLDER_FILES]


def _workspace_folders(home: Path) -> list[Path]:
    return sorted(path for path in home.glob("workspace-*/reports") if path.is_dir())


def _artifact_titles(artifacts: Path) -> set[str]:
    """<title>s of the HTML artifacts in a folder. A workspace file with the same title is the
    same report saved twice (artifact plus loose file); the artifact wins because it has metadata."""
    titles: set[str] = set()
    for html_path in artifacts.glob("*/current.html"):
        title = _title_from_html(_read_head(html_path, 64_000))
        if title:
            titles.add(title)
    return titles


def _sync_workspaces(prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """Reports agents wrote into their own workspace-*/reports folders on this crew. Read in place."""
    home = _crew_home()
    duplicates = _artifact_titles(home / "artifacts") if prefs["local_artifacts"] else set()
    entries: list[dict[str, Any]] = []
    for folder in _workspace_folders(home):
        if not _folder_on(prefs, WORKSPACES_ID, str(folder)):
            continue
        agent = _agent_from_folder(folder.relative_to(home).parts)
        for path in _html_files(folder):
            rid = _report_id("ws", folder.parent.name, path.stem)
            entry = _file_entry(WORKSPACES_ID, "This crew", rid, agent, path, prefs, True, str(path))
            entry["folder_key"] = str(folder)
            if entry["name"] not in duplicates:
                entries.append(entry)
    return entries


def _sync_local_folder(feed: dict[str, str], prefs: dict[str, Any]) -> list[dict[str, Any]]:
    folder = Path(feed["folder"])
    if not folder.is_dir():
        raise RuntimeError(f"folder not found on this computer: {folder}")
    agent = _agent_from_folder(folder.parts)
    return [
        _file_entry(feed["id"], "This crew", _report_id(path.stem), agent, path, prefs, True, str(path))
        for path in _html_files(folder)
    ]


def _still_hidden(feed_id: str, prefs: dict[str, Any], store: str) -> list[dict[str, Any]]:
    """Last sync's hidden file entries under `store` that current rules still hide."""
    index = _load_json(INDEX_DIR / f"{feed_id}.json", {})
    items = index.get("reports") if isinstance(index, dict) else None
    return [
        item for item in items or []
        if isinstance(item, dict) and item.get("hidden") and str(item.get("file", "")).startswith(f"{store}/")
        and _hidden_by(prefs, item)
    ]


def _pull_remote_files(feed: dict[str, str], source: str, store: str, includes: list[str], crew: str,
                       agent_for: Any, prefs: dict[str, Any], duplicates: set[str]) -> list[dict[str, Any]]:
    """Copy loose HTML files from an SSH host into REMOTE_DIR/<feed>/<store>/ and index them.

    Files already known to be hidden, and whole workspaces of hidden agents, are excluded from the
    copy. A title rule can only be checked after a file's first copy; that copy is deleted at once
    and excluded from then on.
    """
    root = REMOTE_DIR / feed["id"] / store
    root.mkdir(parents=True, exist_ok=True)
    known_hidden = [item for item in _still_hidden(feed["id"], prefs, store) if item.get("folder_key") not in prefs["off_folders"]]
    excludes = ["--exclude=index.html"]
    for item in known_hidden:
        rel = str(item["file"])[len(store) + 1:]
        if not re.search(r"[*?\[\\]", rel):
            excludes.append(f"--exclude=/{rel}")
    for rule in prefs["rules"]:
        if rule["enabled"] and rule["type"] == "agent" and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", rule["value"]):
            excludes += [f"--exclude=/workspace-{rule['value']}/", f"--exclude=/workspace-member-{rule['value']}/"]
    if store == ".ws":
        for key in prefs["off_folders"]:
            workspace = key.split(":", 1)[1] if key.startswith(f"{feed['id']}:") else ""
            if re.fullmatch(r"workspace-[A-Za-z0-9_.-]+", workspace):
                excludes.append(f"--exclude=/{workspace}/")
    prune = [] if store == ".ws" else ["--prune-empty-dirs"]
    result = _rsync(source, root, ["--delete", "--delete-excluded", *prune, "--max-size=25m", *excludes, *includes, "--exclude=*"])
    # 23/24: part of the tree is missing on the remote (no workspaces yet, a file vanished mid-copy).
    if result.returncode not in (0, 23, 24):
        raise RuntimeError(_stderr_summary(result, f"rsync exited {result.returncode}"))
    entries: list[dict[str, Any]] = list(known_hidden)
    for path in sorted(root.rglob("*.html"))[:MAX_FOLDER_FILES]:
        rel = path.relative_to(root).as_posix()
        rid = _report_id(store.strip("."), rel[: -len(".html")])
        entry = _file_entry(feed["id"], crew, rid, agent_for(rel), path, prefs, False, f"{store}/{rel}")
        if store == ".ws":
            entry["folder_key"] = f"{feed['id']}:{rel.split('/', 1)[0]}"
        if entry["name"] in duplicates:
            continue
        if entry["hidden"]:
            path.unlink(missing_ok=True)
        entries.append(entry)
    return entries


def _crew_name_for_host(host: str, fallback: str) -> str:
    """Reports from a folder on an SSH host belong to that host's crew, so they share its ribbon."""
    return next((feed["name"] for feed in _load_config()["feeds"] if feed.get("host") == host and not feed.get("folder")), fallback)


def _sync_ssh_folder(feed: dict[str, str], prefs: dict[str, Any]) -> list[dict[str, Any]]:
    folder = feed["folder"].rstrip("/")
    agent = _agent_from_folder(PurePosixPath(folder).parts)
    return _pull_remote_files(
        feed, f"{feed['host']}:{folder}/", ".folder", ["--include=/*.html"],
        _crew_name_for_host(feed["host"], feed["name"]), lambda _rel: agent, prefs, set(),
    )


def _sync_remote_workspaces(feed: dict[str, str], home: str, prefs: dict[str, Any], duplicates: set[str]) -> list[dict[str, Any]]:
    return _pull_remote_files(
        feed, f"{feed['host']}:{home}/", ".ws",
        ["--include=/workspace-*/", "--include=/workspace-*/reports/", "--include=/workspace-*/reports/*.html"],
        feed["name"], lambda rel: _agent_from_folder(PurePosixPath(rel).parts), prefs, duplicates,
    )


def _sync_ssh_feed(feed: dict[str, Any], prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """Pull a crew's artifacts (unless removed) and its workspace folders over SSH.
    SSH uses your own keys and ssh config; host keys must already be trusted (no first-use prompt)."""
    dest = REMOTE_DIR / feed["id"]
    remote_path = feed["path"] or _detect_remote_path(feed["host"])
    if feed.get("artifacts", True):
        entries = _pull_remote_artifacts(feed, f"{feed['host']}:{remote_path.rstrip('/')}/", dest, prefs)
    else:
        entries = []
        for folder in dest.glob("*"):
            if folder.is_dir() and (folder.name == ".meta" or not folder.name.startswith(".")):
                shutil.rmtree(folder, ignore_errors=True)
    # Workspaces sit next to the artifact folder in the crew's data home.
    home = remote_path.rstrip("/").rsplit("/", 1)[0] if "/" in remote_path.rstrip("/") else "."
    duplicates = {
        title for entry in entries if not entry["hidden"]
        if (title := _title_from_html(_read_head(dest / entry["id"] / "current.html", 64_000)))
    }
    return entries + _sync_remote_workspaces(feed, home, prefs, duplicates)


def _pull_remote_artifacts(feed: dict[str, Any], source: str, dest: Path, prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """Two passes: every artifact's meta.json, then current.html only for reports no hide rule matches,
    so hidden reports never leave the remote."""
    meta_dir = dest / ".meta"
    meta_dir.mkdir(parents=True, exist_ok=True)
    result = _rsync(source, meta_dir, ["--delete", "--prune-empty-dirs", "--include=/*/", "--include=/*/meta.json", "--exclude=*"])
    if result.returncode != 0:
        raise RuntimeError(_stderr_summary(result, f"rsync exited {result.returncode}"))
    entries: list[dict[str, Any]] = []
    for meta_path in sorted(meta_dir.glob("*/meta.json")):
        slug = meta_path.parent.name
        meta = _load_json(meta_path, None)
        if SLUG_RE.match(slug) and isinstance(meta, dict):
            entry = _entry_from_meta(feed, slug, meta, prefs)
            if entry:
                entries.append(entry)
    wanted = sorted(entry["id"] for entry in entries if not entry["hidden"])
    if wanted:
        list_file = dest / ".wanted"
        list_file.write_text("".join(f"{slug}/current.html\n" for slug in wanted), encoding="utf-8")
        result = _rsync(source, dest, ["--max-size=25m", f"--files-from={list_file}"])
        # 23/24: some listed files don't exist on the remote (an artifact without HTML). The rest copied fine.
        if result.returncode not in (0, 23, 24):
            raise RuntimeError(_stderr_summary(result, f"rsync exited {result.returncode}"))
    keep = set(wanted)
    for folder in dest.iterdir():
        if folder.is_dir() and not folder.name.startswith(".") and folder.name not in keep:
            shutil.rmtree(folder, ignore_errors=True)
    entries = [entry for entry in entries if entry["hidden"] or (dest / entry["id"] / "current.html").is_file()]
    for entry in entries:
        _add_summary(entry, dest / entry["id"] / "current.html")
    return entries


def _synced_crews(feeds: list[dict[str, Any]], crews: Any) -> list[dict[str, Any]]:
    """Make the crew sources match Kiro Crew's own list of remote crews (GET /api/instances, which only the
    page can read). A new crew starts with all its places; a crew Kiro Crew no longer has is dropped.
    A crew added by hand before this matches its instance by SSH host."""
    if not isinstance(crews, list) or len(crews) > 200:
        raise ValueError("invalid crews")
    known: dict[str, tuple[str, str]] = {}
    for item in crews:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str) or not SLUG_RE.match(item["id"]):
            continue
        try:
            host = _clean_ssh_host(item.get("host"))
        except ValueError:
            continue
        name = _clean_text(item.get("name"), 80) or item["id"]
        known[item["id"]] = (name, host)
    gone = [feed for feed in feeds if feed.get("instance") and feed["instance"] not in known]
    for feed in gone:
        _forget_source(feed["id"])
    kept = [feed for feed in feeds if feed not in gone]
    prefs = _load_prefs()
    for crew_id, (name, host) in known.items():
        feed = next((f for f in kept if f.get("instance") == crew_id), None) or next(
            (f for f in kept if _is_crew(f) and not f.get("instance") and f["host"] == host), None
        )
        if feed:
            feed.update(instance=crew_id, name=name, host=host)
            continue
        feed_id = _new_feed_id(name, {f["id"] for f in kept})
        kept.append({"id": feed_id, "name": name, "host": host, "path": "", "artifacts": True, "instance": crew_id})
        if not prefs["auto_folders"]:
            prefs["seeded"] = sorted(set(prefs["seeded"]) | {feed_id})
            _write_json(PREFS_FILE, prefs)
    return kept


def _save_config(config: dict[str, list[dict[str, Any]]]) -> None:
    _write_json(CONFIG_FILE, config)
    _DETECTED_PATHS.clear()
    _SYNC_WAKE.set()
    _NOTIFY_WAKE.set()


def _prune_opened(out_dir: Path) -> None:
    """Drop copies opened more than a day ago; the browser has long since loaded them."""
    cutoff = time.time() - OPENED_TTL_SECS
    for path in out_dir.glob("*.html"):
        try:
            if path.stat().st_mtime < cutoff:
                path.unlink()
        except OSError:
            pass


def _open_report(payload: dict[str, Any]) -> None:
    """Open a report in the default browser by copying its HTML to a file and launching it."""
    slug = payload.get("id")
    source_id = payload.get("source_id")
    if payload.get("source") == "remote":
        if not isinstance(source_id, str) or not isinstance(slug, str):
            raise ValueError("invalid report id")
        try:
            src = _report_file(source_id, slug)
        except FileNotFoundError:
            raise ValueError("report file not found") from None
    else:
        if not isinstance(slug, str) or not SLUG_RE.match(slug):
            raise ValueError("invalid report id")
        src = _crew_home() / "artifacts" / slug / "current.html"
    if not src.is_file():
        raise ValueError("report file not found")
    out_dir = DATA_DIR / "open"
    out_dir.mkdir(parents=True, exist_ok=True)
    _prune_opened(out_dir)
    target = out_dir / f"{_report_id(source_id if isinstance(source_id, str) and source_id else 'local', slug)}.html"
    shutil.copyfile(src, target)
    if sys.platform == "darwin":
        argv = ["open", str(target)]
    elif sys.platform.startswith("win"):
        os.startfile(str(target))  # type: ignore[attr-defined]  # noqa: S606
        return
    else:
        argv = ["xdg-open", str(target)]
    subprocess.run(argv, check=True, timeout=10)  # noqa: S603 -- fixed argv, path built from validated slug


def _public_config(config: dict[str, list[dict[str, str]]]) -> dict[str, Any]:
    return {
        "feeds": [
            {
                "id": feed["id"],
                "name": feed["name"],
                "url": feed.get("url", ""),
                "host": feed.get("host", ""),
                "path": feed.get("path", ""),
                "folder": feed.get("folder", ""),
                "has_token": bool(feed.get("token")),
                **({"artifacts": feed.get("artifacts", True), "instance": feed.get("instance", "")} if _is_crew(feed) else {}),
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
    existing = existing | {WORKSPACES_ID}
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
                "run": _clean_run(item.get("run")),
                "description": description.strip()[:1000] if isinstance(description, str) else "",
                "created_at": created_at if isinstance(created_at, str) else "",
                "updated_at": updated_at if isinstance(updated_at, str) else "",
                "html": html,
            }
        )
    return out


def _reset_stale_marks(feed_id: str, reports: list[dict[str, Any]]) -> None:
    """Clear read/archived marks for a report whose updated_at changed since it was last seen."""
    versions_file = DATA_DIR / "versions.json"
    versions = _load_json(versions_file, {})
    if not isinstance(versions, dict):
        versions = {}
    current = {report.get("key") for report in reports}
    # Reports gone from this source would otherwise stay in versions.json forever.
    versions = {k: v for k, v in versions.items() if not k.startswith(f"remote:{feed_id}:") or k in current}
    stale: set[str] = set()
    for report in reports:
        key, stamp = report.get("key"), report.get("updated_at") or ""
        if not isinstance(key, str) or not stamp:
            continue
        if key in versions and versions[key] != stamp:
            stale.add(key)
        versions[key] = stamp
    if stale:
        state = _load_state()
        was_read = set(state["read"])
        state["read"] = [k for k in state["read"] if k not in stale]
        state["archived"] = [k for k in state["archived"] if k not in stale]
        state["updated"] = sorted(set(state["updated"]) | (stale & was_read))
        _save_state(state)
    _write_json(versions_file, versions)


def _store_url_feed(feed: dict[str, str], prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """Fetch a URL feed and keep each visible report's HTML on disk, the same layout as an SSH copy."""
    items = _fetch_feed(feed)
    dest = REMOTE_DIR / feed["id"]
    dest.mkdir(parents=True, exist_ok=True)
    entries: list[dict[str, Any]] = []
    for item in items:
        html = item.pop("html")
        item.update({"kind": "html", "tagged": True, "content_token": ""})
        item["hidden"] = bool(_hidden_by(prefs, item))
        if not item["hidden"]:
            folder = dest / item["id"]
            folder.mkdir(exist_ok=True)
            tmp = folder / "current.html.tmp"
            tmp.write_text(html, encoding="utf-8")
            os.replace(tmp, folder / "current.html")
            if not item["description"]:
                item["summary"] = _summary_from_html(html[:200_000], item["name"])
        entries.append(item)
    keep = {item["id"] for item in entries if not item["hidden"]}
    for folder in dest.iterdir():
        if folder.is_dir() and folder.name not in keep:
            shutil.rmtree(folder, ignore_errors=True)
    return entries


def _forget_source(feed_id: str) -> None:
    shutil.rmtree(REMOTE_DIR / feed_id, ignore_errors=True)
    try:
        (INDEX_DIR / f"{feed_id}.json").unlink()
    except OSError:
        pass


def _sync_source(feed: dict[str, str], prefs: dict[str, Any]) -> dict[str, Any]:
    """Copy one source to disk. On failure the previous index stays, so its reports keep showing."""
    try:
        if feed["id"] == WORKSPACES_ID:
            entries = _sync_workspaces(prefs)
        elif feed.get("folder"):
            entries = _sync_ssh_folder(feed, prefs) if feed.get("host") else _sync_local_folder(feed, prefs)
        elif feed.get("host"):
            entries = _sync_ssh_feed(feed, prefs)
        else:
            entries = _store_url_feed(feed, prefs)
    except Exception as exc:  # one bad source must not stop the others
        return {"synced_at": None, "error": str(exc)[:300] or type(exc).__name__}
    now = time.time()
    _write_json(INDEX_DIR / f"{feed['id']}.json", {"reports": entries, "synced_at": now})
    try:
        with _LOCK:
            _reset_stale_marks(feed["id"], entries)
    except OSError:
        pass
    return {"synced_at": now, "error": ""}


def _record_result(feed_id: str, result: dict[str, Any]) -> None:
    sync = _load_json(SYNC_FILE, {})
    if not isinstance(sync, dict):
        sync = {}
    sources = sync.get("sources") if isinstance(sync.get("sources"), dict) else {}
    if result["synced_at"] is None:
        last = sources.get(feed_id)
        result = {**result, "synced_at": last.get("synced_at") if isinstance(last, dict) else None}
    sources[feed_id] = result
    sync["sources"] = sources
    _write_json(SYNC_FILE, sync)


def _record_sync_time() -> None:
    sync = _load_json(SYNC_FILE, {})
    sync = sync if isinstance(sync, dict) else {}
    sync["last_sync_at"] = time.time()
    _write_json(SYNC_FILE, sync)


def _sources(_prefs: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    return [{"id": WORKSPACES_ID, "name": "Workspace reports"}, *_load_config()["feeds"]]


def _is_crew(feed: dict[str, Any]) -> bool:
    return bool(feed.get("host")) and not feed.get("folder")


def _folder_on(prefs: dict[str, Any], source_id: str, key: str) -> bool:
    """A workspace folder is read unless it was removed. Before folders could be removed one by one,
    auto_folders: false turned them all off, so they stay off until _seed_folders records each as removed."""
    return key not in prefs["off_folders"] and (prefs["auto_folders"] or source_id in prefs["seeded"])


def _workspace_keys(feed: dict[str, Any]) -> set[str]:
    """Every workspace reports folder last seen on a source, with or without reports in it."""
    if feed["id"] == WORKSPACES_ID:
        return {str(folder) for folder in _workspace_folders(_crew_home())}
    return {f"{feed['id']}:{path.parent.name}" for path in (REMOTE_DIR / feed["id"] / ".ws").glob("workspace-*/reports") if path.is_dir()}


def _seed_folders(feed: dict[str, Any]) -> None:
    """Carry an old auto_folders: false over to the per-folder list, once per source, after its first
    successful discovery. Folders found later on that source then start out on, like everywhere else."""
    with _LOCK:
        prefs = _load_prefs()
        if prefs["auto_folders"] or feed["id"] in prefs["seeded"]:
            return
        prefs["off_folders"] = sorted(set(prefs["off_folders"]) | _workspace_keys(feed))
        prefs["seeded"] = sorted(set(prefs["seeded"]) | {feed["id"]})
        _write_json(PREFS_FILE, prefs)


def _sync_all(only: str | None = None) -> None:
    """Sync every source, or just `only`. One sync at a time, so two rsyncs never share a folder."""
    with _SYNC_LOCK:
        _SYNC_RUNTIME["running"] = True
        try:
            prefs = _load_prefs()
            for feed in _sources(prefs):
                if only is None or feed["id"] == only:
                    _SYNC_RUNTIME["active"] = feed["id"]
                    result = _sync_source(feed, prefs)
                    _record_result(feed["id"], result)
                    if result["error"] == "" and (feed["id"] == WORKSPACES_ID or _is_crew(feed)):
                        _seed_folders(feed)
            if only is None:
                _record_sync_time()
        finally:
            _SYNC_RUNTIME["running"] = False
            _SYNC_RUNTIME["active"] = ""
            _NOTIFY_WAKE.set()


_PENDING_SYNCS: set[str] = set()


def _sync_one_soon(source_id: str) -> None:
    """Sync one source in the background, at most one waiting request per source."""
    with _LOCK:
        if source_id in _PENDING_SYNCS:
            return
        _PENDING_SYNCS.add(source_id)

    def run() -> None:
        try:
            _sync_all(source_id)
        finally:
            with _LOCK:
                _PENDING_SYNCS.discard(source_id)

    threading.Thread(target=run, daemon=True).start()


def _sync_loop() -> None:
    while True:
        _SYNC_WAKE.clear()
        try:
            _sync_all()
        except OSError:
            pass
        _SYNC_RUNTIME["next_at"] = time.time() + SYNC_INTERVAL_SECS
        _SYNC_WAKE.wait(SYNC_INTERVAL_SECS)


def _local_reports(prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """This crew's artifacts, filtered the way the page filters /api/artifacts. None once removed from the sources."""
    if not prefs["local_artifacts"]:
        return []
    feed = {"id": "", "name": "This crew"}
    entries = (
        _entry_from_meta(feed, path.parent.name, meta, prefs)
        for path in (_crew_home() / "artifacts").glob("*/meta.json")
        if SLUG_RE.match(path.parent.name) and isinstance(meta := _load_json(path, None), dict)
    )
    return [{**entry, "key": entry["id"]} for entry in entries if entry]


def _timestamp(report: dict[str, Any]) -> float:
    try:
        return datetime.fromisoformat(str(report.get("updated_at") or report.get("created_at"))).timestamp()
    except ValueError:
        return 0.0


def _series_key(report: dict[str, Any]) -> str:
    return f"{report.get('source_name', '')}|{report.get('agent', '')}|{_series_title(str(report.get('name', '')))}"


def _unread_reports(reports: list[dict[str, Any]], state: dict[str, list[str]], prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """Newest first. Mirrors unreadCount in App.tsx: drop duplicate content, then keep reports no hide rule
    or series limit hides that are not removed, archived or read."""
    tokens: set[str] = set()
    unique = []
    for report in sorted(reports, key=_timestamp, reverse=True):
        token = report.get("content_token")
        if token and token in tokens:
            continue
        if token:
            tokens.add(token)
        unique.append(report)
    deleted = set(state["deleted"])
    series: dict[str, list[str]] = {}
    for report in unique:
        if report["key"] not in deleted:
            series.setdefault(_series_key(report), []).append(report["key"])
    older = {
        key for name, keys in series.items()
        for key in keys[prefs["series"].get(name, {}).get("keep") or len(keys):]
    }
    done = deleted | set(state["archived"]) | set(state["read"])
    return [r for r in unique if r["key"] not in done and r["key"] not in older and not _hidden_by(prefs, r)]


def _gateway_origin() -> str:
    """The gateway's own origin, only when its proof checks out against this app's secret."""
    origin = os.environ.get("KIROCREW_GATEWAY_ORIGIN", "")
    secret = os.environ.get("KIROCREW_PROXY_SECRET", "")
    proof = os.environ.get("KIROCREW_GATEWAY_ORIGIN_PROOF", "")
    if not origin or not secret:
        return ""
    expected = hmac.new(secret.encode(), origin.encode(), hashlib.sha256).hexdigest()
    return origin if hmac.compare_digest(expected, proof) else ""


def _gateway_opener() -> Any:
    # Loopback only: never send the app token through a configured HTTP proxy.
    return build_opener(ProxyHandler({}))


def _app_token(origin: str) -> str:
    if _GATEWAY_TOKEN["token"] and time.time() < _GATEWAY_TOKEN["expires_at"]:
        return str(_GATEWAY_TOKEN["token"])
    request = Request(
        f"{origin}/api/apps/{APP_NAME}/token",
        data=b"",
        method="POST",
        headers={"X-App-Secret": os.environ.get("KIROCREW_PROXY_SECRET", "")},
    )
    with _gateway_opener().open(request, timeout=GATEWAY_TIMEOUT_SECS) as response:  # noqa: S310 -- verified loopback origin
        payload = json.loads(response.read() or b"{}")
    token = payload.get("token") if isinstance(payload, dict) else None
    if not isinstance(token, str) or not token:
        raise ValueError("gateway returned no app token")
    expires_in = payload.get("expires_in")
    lifetime = float(expires_in) if isinstance(expires_in, (int, float)) and expires_in > 0 else 300.0
    _GATEWAY_TOKEN.update(token=token, expires_at=time.time() + lifetime * 0.9)
    return token


def _gateway_post(origin: str, path: str, body: dict[str, Any], retry: bool = True) -> dict[str, Any]:
    request = Request(
        origin + path,
        data=json.dumps(body).encode("utf-8"),
        method="POST",
        headers={"Content-Type": "application/json", "Cookie": f"mc_token_{urlsplit(origin).port}={_app_token(origin)}"},
    )
    try:
        with _gateway_opener().open(request, timeout=GATEWAY_TIMEOUT_SECS) as response:  # noqa: S310 -- verified loopback origin
            payload = json.loads(response.read() or b"{}")
    except HTTPError as exc:
        if exc.code in (401, 403) and retry:
            _GATEWAY_TOKEN["expires_at"] = 0.0
            return _gateway_post(origin, path, body, retry=False)
        raise
    return payload if isinstance(payload, dict) else {}


def _note_for(report: dict[str, Any]) -> dict[str, Any]:
    return {
        "channel": NOTIFY_CHANNEL,
        "title": f"New report: {report.get('name') or 'Untitled report'}"[:500],
        "body": f"{report.get('agent') or 'Unknown agent'} · {report.get('source_name') or 'This crew'}",
        "url": f"/apps/{APP_NAME}",
    }


def _sync_notes(origin: str) -> None:
    """One bell note per unread Inbox report, so the sidebar badge shows the unread count.
    A note is acknowledged as soon as its report is read, archived, removed or hidden.
    A note that fails stays for the next pass and never holds up the others."""
    with _LOCK:
        state = _load_state()
        prefs = _load_prefs()
    unread = _unread_reports(_local_reports(prefs) + _remote_reports()["reports"], state, prefs)
    unread_keys = {report["key"] for report in unread}
    raw = _load_json(NOTES_FILE, {})
    notes: dict[str, str] = {k: v for k, v in raw.items() if isinstance(v, str)} if isinstance(raw, dict) else {}
    for key, ts in list(notes.items()):
        if key in unread_keys:
            continue
        try:
            _gateway_post(origin, "/api/notifications/own/ack", {"ts": ts})
        except HTTPError as exc:
            if exc.code != 404:  # 404: the note is already gone from the bell
                _log_once("ack", f"could not clear a badge note: HTTP {exc.code} {_http_error_text(exc)}")
                continue
        del notes[key]
        _write_json(NOTES_FILE, notes)
    for report in unread:
        if report["key"] in notes:
            continue
        try:
            note = _gateway_post(origin, "/api/notifications/push", _note_for(report)).get("note")
        except HTTPError as exc:
            if exc.code == 429:  # the gateway's per-app rate limit; the rest go out on later passes
                break
            _log_once("push", f"could not push a badge note: HTTP {exc.code} {_http_error_text(exc)}")
            continue
        notes[report["key"]] = str(note.get("ts", "")) if isinstance(note, dict) else ""
        _write_json(NOTES_FILE, notes)


_LOGGED: dict[str, str] = {}


def _log_once(topic: str, message: str) -> None:
    """Print a message unless it repeats the last one for this topic, so a lasting failure is logged once."""
    if _LOGGED.get(topic) != message:
        _LOGGED[topic] = message
        print(message, flush=True)


def _http_error_text(exc: HTTPError) -> str:
    try:
        return exc.read(300).decode("utf-8", errors="replace")
    except OSError:
        return ""


def _notify_loop(origin: str) -> None:
    while True:
        _NOTIFY_WAKE.clear()
        try:
            _sync_notes(origin)
        except Exception as exc:  # keep the badge thread alive; it retries on the next pass
            _log_once("notes", f"badge notes pass failed: {type(exc).__name__}: {str(exc)[:300]}")
        _NOTIFY_WAKE.wait(NOTIFY_INTERVAL_SECS)


def _remote_reports() -> dict[str, Any]:
    """Synced reports from the local index only. HTML is left out; fetch it per report on open."""
    sync = _load_json(SYNC_FILE, {})
    if not isinstance(sync, dict):
        sync = {}
    statuses = sync.get("sources") if isinstance(sync.get("sources"), dict) else {}
    prefs = _load_prefs()
    reports: list[dict[str, Any]] = []
    errors: list[dict[str, str]] = []
    sources: list[dict[str, Any]] = []
    for feed in _sources(prefs):
        index = _load_json(INDEX_DIR / f"{feed['id']}.json", {})
        items = [item for item in (index.get("reports") if isinstance(index, dict) else None) or [] if isinstance(item, dict)]
        reports.extend({**item, "source_name": item.get("source_name") or feed["name"]} for item in items if _place_on(prefs, feed, item))
        status = statuses.get(feed["id"])
        status = status if isinstance(status, dict) else {}
        error = str(status.get("error") or "")
        if error:
            errors.append({"id": feed["id"], "feed": feed["name"], "error": error})
        sources.append({
            "id": feed["id"],
            "synced_at": status.get("synced_at"),
            "error": error,
            "count": len(items),
            "syncing": _SYNC_RUNTIME["active"] == feed["id"],
        })
    return {
        "reports": reports,
        "errors": errors,
        "sources": sources,
        "auto_folders": _auto_folders(prefs),
        "fetched_at": sync.get("last_sync_at"),
        "next_sync_at": _SYNC_RUNTIME["next_at"] or None,
        "refreshing": _SYNC_RUNTIME["running"],
    }


def _place_on(prefs: dict[str, Any], feed: dict[str, Any], item: dict[str, Any]) -> bool:
    """Whether a synced report comes from a place still in the source list. Checked when serving, so a copy
    from before a removal (or from a sync that was already running) never shows."""
    if item.get("folder_key"):
        return _folder_on(prefs, feed["id"], str(item["folder_key"]))
    return not (_is_crew(feed) and not feed.get("artifacts", True))


def _auto_folders(prefs: dict[str, Any]) -> list[dict[str, Any]]:
    """Workspace reports folders found on this crew and on each SSH crew, including removed ones."""
    home = _crew_home()
    off = set(prefs["off_folders"])
    found = [
        {
            "key": str(folder),
            "source_id": WORKSPACES_ID,
            "crew": "This crew",
            "agent": _agent_from_folder(folder.relative_to(home).parts),
            "path": str(folder),
            "enabled": _folder_on(prefs, WORKSPACES_ID, str(folder)),
        }
        for folder in _workspace_folders(home)
    ]
    for feed in _load_config()["feeds"]:
        if not _is_crew(feed):
            continue
        index = _load_json(INDEX_DIR / f"{feed['id']}.json", {})
        items = index.get("reports") if isinstance(index, dict) else None
        keys = {str(item["folder_key"]) for item in items or [] if isinstance(item, dict) and item.get("folder_key")}
        keys |= _workspace_keys(feed) | {key for key in off if key.startswith(f"{feed['id']}:")}
        for key in sorted(keys):
            workspace = key.split(":", 1)[1]
            found.append({
                "key": key,
                "source_id": feed["id"],
                "crew": feed["name"],
                "agent": _agent_from_folder((workspace,)),
                "path": f"{feed['host']}: {workspace}/reports",
                "enabled": _folder_on(prefs, feed["id"], key),
            })
    return found


def _allowed_local_folders() -> set[Path]:
    folders = {path.resolve() for path in _workspace_folders(_crew_home())}
    folders |= {Path(feed["folder"]).resolve() for feed in _load_config()["feeds"] if feed.get("folder") and not feed.get("host")}
    return folders


def _report_file(source_id: str, report_id: str) -> Path:
    """Where a synced report's HTML lives. Loose files are found through the index, never from the request,
    and must sit inside a folder the user added (or a workspace reports folder)."""
    if not SLUG_RE.match(source_id) or not REMOTE_ID_RE.match(report_id):
        raise ValueError("invalid report")
    index = _load_json(INDEX_DIR / f"{source_id}.json", {})
    items = index.get("reports") if isinstance(index, dict) else None
    entry = next((item for item in items or [] if isinstance(item, dict) and item.get("id") == report_id), None)
    ref = entry.get("file") if entry else None
    if not isinstance(ref, str) or not ref:
        root = (REMOTE_DIR / source_id).resolve()
        path = (root / report_id / "current.html").resolve()
        if root not in path.parents:
            raise FileNotFoundError(report_id)
    elif entry and entry.get("this_crew"):
        path = Path(ref).resolve()
        if path.suffix != ".html" or path.parent not in _allowed_local_folders():
            raise FileNotFoundError(report_id)
    else:
        root = (REMOTE_DIR / source_id).resolve()
        path = (root / ref).resolve()
        if root not in path.parents:
            raise FileNotFoundError(report_id)
    if not path.is_file():
        raise FileNotFoundError(report_id)
    return path


def _remote_report_html(source_id: str, report_id: str) -> str:
    return _report_file(source_id, report_id).read_text(encoding="utf-8", errors="replace")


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
        if route == "/prefs":
            with _LOCK:
                self._json(200, _load_prefs())
            return
        if route == "/remote-reports":
            self._json(200, _remote_reports())
            return
        if route.startswith("/remote-reports/"):
            parts = [unquote(part) for part in route[len("/remote-reports/"):].split("/")]
            try:
                if len(parts) != 2:
                    raise ValueError("invalid report")
                self._json(200, {"html": _remote_report_html(parts[0], parts[1])})
            except ValueError:
                self._json(400, {"error": "invalid report"})
            except OSError:
                self._json(404, {"error": "report not synced yet"})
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
                _NOTIFY_WAKE.set()
                self._json(200, state)
                return
            if route == "/open":
                _open_report(payload)
                self._json(200, {"ok": True})
                return
            if route == "/prefs":
                with _LOCK:
                    prefs = _apply_prefs_action(_load_prefs(), payload)
                    _write_json(PREFS_FILE, prefs)
                _NOTIFY_WAKE.set()
                if payload.get("action") in ("add_rule", "remove_rule", "toggle_rule", "set_kinds", "set_auto_folders", "set_folder"):
                    _SYNC_WAKE.set()
                self._json(200, prefs)
                return
            if route == "/sync":
                source_id = payload.get("id")
                if source_id is None:
                    _SYNC_WAKE.set()
                elif isinstance(source_id, str) and SLUG_RE.match(source_id):
                    _sync_one_soon(source_id)
                else:
                    raise ValueError("invalid source")
                self._json(200, {**_remote_reports(), "refreshing": True})
                return
            if route == "/config":
                with _LOCK:
                    config = _load_config()
                    before = json.dumps(config, sort_keys=True)
                    action = payload.get("action")
                    if action == "add_folder":
                        name = payload.get("name")
                        if not isinstance(name, str) or not name.strip() or len(name) > 80:
                            raise ValueError("invalid source name")
                        host = _clean_ssh_host(payload["host"]) if payload.get("host") else ""
                        folder = _clean_remote_path(payload.get("folder")) if host else _clean_local_folder(payload.get("folder"))
                        if not host and not Path(folder).is_dir():
                            raise ValueError("folder not found on this computer")
                        feed_id = _new_feed_id(name, {feed["id"] for feed in config["feeds"]})
                        config["feeds"].append({"id": feed_id, "name": name.strip(), "folder": folder, "host": host})
                    elif action == "add_ssh_feed":
                        name = payload.get("name")
                        if not isinstance(name, str) or not name.strip() or len(name) > 80:
                            raise ValueError("invalid source name")
                        host = _clean_ssh_host(payload.get("host"))
                        path = _clean_remote_path(payload["path"]) if payload.get("path") else ""
                        feed_id = _new_feed_id(name, {feed["id"] for feed in config["feeds"]})
                        config["feeds"].append({"id": feed_id, "name": name.strip(), "host": host, "path": path,
                                                "artifacts": payload.get("artifacts") is not False})
                        prefs = _load_prefs()
                        if not prefs["auto_folders"]:
                            # A crew added now has no folder choices to carry over from auto_folders: false.
                            prefs["seeded"] = sorted(set(prefs["seeded"]) | {feed_id})
                            _write_json(PREFS_FILE, prefs)
                    elif action == "set_feed_artifacts":
                        crew = next((feed for feed in config["feeds"] if feed["id"] == payload.get("id") and _is_crew(feed)), None)
                        if crew is None:
                            raise ValueError("invalid crew")
                        crew["artifacts"] = payload.get("enabled") is not False
                    elif action == "remove_crew":
                        crew = next((feed for feed in config["feeds"] if feed["id"] == payload.get("id") and _is_crew(feed)), None)
                        if crew is None:
                            raise ValueError("invalid crew")
                        gone = [feed for feed in config["feeds"] if feed is crew or (feed.get("folder") and feed.get("host") == crew["host"])]
                        for feed in gone:
                            _forget_source(feed["id"])
                        config["feeds"] = [feed for feed in config["feeds"] if feed not in gone]
                    elif action == "sync_crews":
                        config["feeds"] = _synced_crews(config["feeds"], payload.get("crews"))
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
                        if any(feed["id"] == feed_id for feed in config["feeds"]):
                            _forget_source(str(feed_id))
                        config["feeds"] = [feed for feed in config["feeds"] if feed["id"] != feed_id]
                    else:
                        raise ValueError("invalid action")
                    if json.dumps(config, sort_keys=True) != before:
                        _save_config(config)
                    self._json(200, _public_config(config))
                return
            self._json(404, {"error": "not found"})
        except (ValueError, TypeError, json.JSONDecodeError) as exc:
            self._json(400, {"error": str(exc)[:200]})
        except subprocess.SubprocessError:
            self._json(500, {"error": "could not launch the browser"})
        except OSError:
            self._json(500, {"error": "could not save data"})


class Server(ThreadingHTTPServer):
    allow_reuse_address = not sys.platform.startswith("win")
    daemon_threads = True


if __name__ == "__main__":
    print(f"{APP_NAME} backend on 127.0.0.1:{PORT}", flush=True)
    threading.Thread(target=_sync_loop, name="remote-sync", daemon=True).start()
    gateway = _gateway_origin()
    if gateway:
        threading.Thread(target=_notify_loop, args=(gateway,), name="notes", daemon=True).start()
    Server(("127.0.0.1", PORT), Handler).serve_forever()