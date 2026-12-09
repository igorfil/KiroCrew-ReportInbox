import time

import pytest

from conftest import send, sign


def test_health_answers_without_a_signature(backend):
    assert send(backend.url, "GET", "/api/health").body == {"status": "ok", "app": "report-inbox"}


@pytest.mark.parametrize("path", ["/state", "/prefs", "/config", "/remote-reports"], ids=lambda p: p.strip("/"))
def test_get_route_refuses_unsigned_request(backend, path):
    assert backend.get(path, secret=None).status == 401


def test_post_route_refuses_unsigned_request(backend):
    assert backend.post("/state", {"action": "read", "key": "abc"}, secret=None).status == 401


def test_request_signed_with_wrong_secret_is_refused(backend):
    assert backend.get("/state", secret="not-the-secret").status == 401


def test_signature_for_another_body_is_refused(backend):
    header = sign("POST", "/api/state", b'{"action": "read", "key": "abc"}')

    response = send(backend.url, "POST", "/api/state", raw=b'{"action": "read", "key": "xyz"}',
                    headers={"X-KiroCrew-Proxy": header})

    assert response.status == 401


def test_signature_older_than_a_minute_is_refused(backend):
    header = sign("GET", "/api/state", b"", ts=int(time.time()) - 120)

    response = send(backend.url, "GET", "/api/state", headers={"X-KiroCrew-Proxy": header})

    assert response.status == 401


def test_rejected_post_changes_nothing(backend):
    backend.post("/state", {"action": "read", "key": "abc"}, secret=None)

    assert backend.get("/state").body["read"] == []


def test_valid_signature_is_refused_without_the_host_seam(start_backend):
    backend = start_backend(host_seam=False)

    assert backend.get("/state").status == 401


def test_unknown_route_is_not_found(backend):
    assert backend.get("/nope").status == 404
