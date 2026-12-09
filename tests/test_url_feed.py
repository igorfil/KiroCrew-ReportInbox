import json
import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

from conftest import eventually

FEED = {
    "reports": [
        {"id": "weekly-1", "title": "Weekly digest", "agent": "digest-bot", "description": "Five items.",
         "created_at": "2026-12-08T09:00:00+00:00", "html": "<h1>Weekly digest</h1>"},
        {"id": "bad id!", "title": "Rejected", "html": "<p>x</p>"},
        {"id": "untitled", "title": "   ", "html": "<p>x</p>"},
    ]
}


@pytest.fixture
def feed_url() -> Iterator[str]:
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args: object) -> None:
            pass

        def do_GET(self) -> None:
            payload = json.dumps(FEED).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_address[1]}/feed.json"
    server.shutdown()


@pytest.fixture
def synced(backend, feed_url):
    backend.post("/config", {"action": "add_feed", "name": "Lab", "url": feed_url})
    backend.post("/sync", {})
    return eventually(lambda: backend.get("/remote-reports").body["reports"])


def test_url_feed_lists_only_valid_reports(synced):
    assert [(r["key"], r["name"], r["agent"], r["source_name"]) for r in synced] == [
        ("remote:lab:weekly-1", "Weekly digest", "digest-bot", "Lab"),
    ]


def test_url_feed_listing_leaves_html_out(synced):
    assert "html" not in synced[0]


def test_url_feed_report_html_is_served_on_request(backend, synced):
    assert backend.get("/remote-reports/lab/weekly-1").body == {"html": "<h1>Weekly digest</h1>"}


def test_unknown_report_is_not_found(backend, synced):
    assert backend.get("/remote-reports/lab/nope").status == 404


@pytest.mark.parametrize(
    "path",
    ["/remote-reports/lab/..%2F..%2Fstate.json", "/remote-reports/..%2Fdata/x", "/remote-reports/lab"],
    ids=["traversal-in-id", "traversal-in-source", "missing-id"],
)
def test_report_path_outside_the_index_is_rejected(backend, synced, path):
    assert backend.get(path).status == 400


def test_failing_source_reports_its_error(backend):
    backend.post("/config", {"action": "add_feed", "name": "Down", "url": "http://127.0.0.1:9/feed.json"})
    backend.post("/sync", {})

    errors = eventually(lambda: backend.get("/remote-reports").body["errors"])

    assert [error["feed"] for error in errors] == ["Down"]
