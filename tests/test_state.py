import json
import stat

import pytest

EMPTY = {"read": [], "archived": [], "deleted": [], "updated": []}


def test_new_inbox_has_empty_state(backend):
    assert backend.get("/state").body == EMPTY


@pytest.mark.parametrize(
    ("before", "action", "after"),
    [
        (EMPTY, "read", {**EMPTY, "read": ["r1"]}),
        ({**EMPTY, "read": ["r1"]}, "unread", EMPTY),
        (EMPTY, "archive", {**EMPTY, "archived": ["r1"]}),
        ({**EMPTY, "archived": ["r1"]}, "unarchive", EMPTY),
        ({**EMPTY, "read": ["r1"], "archived": ["r1"]}, "delete", {**EMPTY, "deleted": ["r1"]}),
        ({**EMPTY, "deleted": ["r1"]}, "restore", EMPTY),
        ({"read": ["r1"], "archived": ["r1"], "deleted": ["r1"], "updated": ["r1"]}, "forget", EMPTY),
        ({**EMPTY, "read": ["r1"], "updated": ["r1"]}, "read", {**EMPTY, "read": ["r1"]}),
    ],
    ids=["read", "unread", "archive", "unarchive", "delete-clears-read-and-archived", "restore",
         "forget-clears-every-list", "read-clears-updated"],
)
def test_state_action_moves_report_between_lists(backend, before, action, after):
    backend.post("/state", {"action": "set", **before})

    response = backend.post("/state", {"action": action, "key": "r1"})

    assert response.body == after


def test_state_action_leaves_other_reports_alone(backend):
    backend.post("/state", {"action": "set", **EMPTY, "read": ["r1", "r2"]})

    response = backend.post("/state", {"action": "unread", "key": "r1"})

    assert response.body["read"] == ["r2"]


def test_bulk_action_applies_to_every_key(backend):
    response = backend.post("/state", {"action": "archive_many", "keys": ["r1", "r2", "remote:crew:r3"]})

    assert response.body["archived"] == ["r1", "r2", "remote:crew:r3"]


def test_bulk_action_rejects_more_than_5000_keys(backend):
    keys = [f"r{n}" for n in range(5001)]

    assert backend.post("/state", {"action": "read_many", "keys": keys}).status == 400


def test_bulk_action_accepts_5000_keys(backend):
    keys = [f"r{n}" for n in range(5000)]

    assert len(backend.post("/state", {"action": "read_many", "keys": keys}).body["read"]) == 5000


def test_set_replaces_all_lists(backend):
    backend.post("/state", {"action": "read", "key": "old"})

    response = backend.post("/state", {"action": "set", "read": ["new"], "archived": ["a"]})

    assert response.body == {"read": ["new"], "archived": ["a"], "deleted": [], "updated": []}


def test_set_drops_invalid_and_duplicate_keys(backend):
    response = backend.post("/state", {"action": "set", "read": ["ok", "ok", "-bad", "", 7, "a/b"]})

    assert response.body["read"] == ["ok"]


def test_state_survives_a_restart(start_backend):
    start_backend().post("/state", {"action": "read", "key": "r1"})

    assert start_backend().get("/state").body["read"] == ["r1"]


def test_state_file_is_owner_only(backend):
    backend.post("/state", {"action": "read", "key": "r1"})

    assert stat.S_IMODE((backend.data / "state.json").stat().st_mode) == 0o600


@pytest.mark.parametrize(
    "key",
    ["", "-leading-dash", "has space", "a/b", "../etc", "x" * 301],
    ids=["empty", "leading-dash", "space", "slash", "traversal", "too-long"],
)
def test_state_rejects_invalid_key(backend, key):
    assert backend.post("/state", {"action": "read", "key": key}).status == 400


def test_state_accepts_key_of_300_characters(backend):
    assert backend.post("/state", {"action": "read", "key": "x" * 300}).status == 200


def test_state_rejects_unknown_action(backend):
    assert backend.post("/state", {"action": "explode", "key": "r1"}).body == {"error": "invalid action"}


def test_state_rejects_json_that_is_not_an_object(backend):
    assert backend.post("/state", ["read", "r1"]).status == 400


def test_state_rejects_malformed_json(backend):
    assert backend.post("/state", None, raw=b"{not json").status == 400


def test_state_rejects_body_over_64_kb(backend):
    body = json.dumps({"action": "set", "read": ["k" * 100] * 700}).encode()

    assert backend.post("/state", None, raw=body).status == 413
