import pytest


def test_new_inbox_has_no_sources(backend):
    assert backend.get("/config").body == {"feeds": []}


def test_add_feed_never_returns_the_token(backend):
    body = {"action": "add_feed", "name": "Lab", "url": "https://127.0.0.1:9/feed.json", "token": "s3cret"}

    feed = backend.post("/config", body).body["feeds"][0]

    assert feed == {"id": "lab", "name": "Lab", "url": "https://127.0.0.1:9/feed.json", "host": "",
                    "path": "", "folder": "", "has_token": True}


def test_add_feed_gives_same_named_sources_different_ids(backend):
    body = {"action": "add_feed", "name": "Lab", "url": "https://127.0.0.1:9/feed.json"}
    backend.post("/config", body)

    feeds = backend.post("/config", body).body["feeds"]

    assert len({feed["id"] for feed in feeds}) == 2


@pytest.mark.parametrize(
    "url",
    ["http://reports.example.com/feed.json", "https://user:pass@reports.example.com/feed.json",
     "ftp://reports.example.com/feed.json", "file:///etc/passwd", "not a url", "https://" + "a" * 2048],
    ids=["plain-http", "credentials", "ftp", "file", "garbage", "too-long"],
)
def test_add_feed_rejects_unsafe_url(backend, url):
    assert backend.post("/config", {"action": "add_feed", "name": "Lab", "url": url}).status == 400


@pytest.mark.parametrize("host", ["localhost", "127.0.0.1"])
def test_add_feed_allows_plain_http_on_loopback(backend, host):
    response = backend.post("/config", {"action": "add_feed", "name": "Local", "url": f"http://{host}:9/feed.json"})

    assert response.body["feeds"][0]["url"] == f"http://{host}:9/feed.json"


@pytest.mark.parametrize("name", ["", "   ", "x" * 81], ids=["empty", "blank", "too-long"])
def test_add_feed_rejects_invalid_name(backend, name):
    body = {"action": "add_feed", "name": name, "url": "https://reports.example.com/feed.json"}

    assert backend.post("/config", body).status == 400


@pytest.mark.parametrize(
    "host",
    ["-oProxyCommand=sh", "host name", "a@b@c", "", "host;rm"],
    ids=["option-injection", "space", "two-at-signs", "empty", "semicolon"],
)
def test_add_ssh_feed_rejects_unsafe_host(backend, host):
    assert backend.post("/config", {"action": "add_ssh_feed", "name": "Lab", "host": host}).status == 400


@pytest.mark.parametrize(
    "path",
    ["/home/me/../root", "-rf", "/a b", "/x;y"],
    ids=["parent-dir", "leading-dash", "space", "semicolon"],
)
def test_add_ssh_feed_rejects_unsafe_path(backend, path):
    body = {"action": "add_ssh_feed", "name": "Lab", "host": "lab.example.com", "path": path}

    assert backend.post("/config", body).status == 400


def test_add_folder_accepts_an_existing_local_folder(backend, tmp_path):
    folder = tmp_path / "reports"
    folder.mkdir()

    feed = backend.post("/config", {"action": "add_folder", "name": "Mine", "folder": str(folder)}).body["feeds"][0]

    assert feed["folder"] == str(folder)


def test_add_folder_rejects_missing_folder(backend, tmp_path):
    body = {"action": "add_folder", "name": "Mine", "folder": str(tmp_path / "missing")}

    assert backend.post("/config", body).body == {"error": "folder not found on this computer"}


def test_add_folder_rejects_relative_path(backend):
    assert backend.post("/config", {"action": "add_folder", "name": "Mine", "folder": "reports"}).status == 400


def test_remove_feed_deletes_the_source(backend):
    feed = backend.post("/config", {"action": "add_feed", "name": "Lab", "url": "https://127.0.0.1:9/f"}).body

    response = backend.post("/config", {"action": "remove_feed", "id": feed["feeds"][0]["id"]})

    assert response.body == {"feeds": []}


def test_config_rejects_unknown_action(backend):
    assert backend.post("/config", {"action": "nope"}).body == {"error": "invalid action"}
