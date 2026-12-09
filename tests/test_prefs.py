import pytest

DEFAULT_PREFS = {
    "kinds": ["html", "dashboard"],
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


def test_new_inbox_has_default_prefs(backend):
    assert backend.get("/prefs").body == DEFAULT_PREFS


def test_add_rule_creates_an_enabled_rule(backend):
    rules = backend.post("/prefs", {"action": "add_rule", "type": "agent", "value": "noisy-bot"}).body["rules"]

    assert [(rule["type"], rule["value"], rule["enabled"]) for rule in rules] == [("agent", "noisy-bot", True)]


def test_add_rule_ignores_a_duplicate(backend):
    backend.post("/prefs", {"action": "add_rule", "type": "agent", "value": "noisy-bot"})

    rules = backend.post("/prefs", {"action": "add_rule", "type": "agent", "value": "noisy-bot"}).body["rules"]

    assert len(rules) == 1


@pytest.mark.parametrize(
    "body",
    [
        {"action": "add_rule", "type": "colour", "value": "red"},
        {"action": "add_rule", "type": "agent", "value": "   "},
        {"action": "add_rule", "type": "agent"},
    ],
    ids=["unknown-type", "blank-value", "missing-value"],
)
def test_add_rule_rejects_invalid_rule(backend, body):
    assert backend.post("/prefs", body).body == {"error": "invalid rule"}


def test_toggle_rule_disables_it(backend):
    rule = backend.post("/prefs", {"action": "add_rule", "type": "crew", "value": "Lab"}).body["rules"][0]

    rules = backend.post("/prefs", {"action": "toggle_rule", "id": rule["id"], "enabled": False}).body["rules"]

    assert rules[0]["enabled"] is False


def test_remove_rule_deletes_it(backend):
    rule = backend.post("/prefs", {"action": "add_rule", "type": "crew", "value": "Lab"}).body["rules"][0]

    assert backend.post("/prefs", {"action": "remove_rule", "id": rule["id"]}).body["rules"] == []


def test_set_kinds_drops_unknown_kinds(backend):
    response = backend.post("/prefs", {"action": "set_kinds", "kinds": ["widget", "image", "html"]})

    assert response.body["kinds"] == ["html", "widget"]


def test_set_kinds_accepts_an_empty_list(backend):
    assert backend.post("/prefs", {"action": "set_kinds", "kinds": []}).body["kinds"] == []


def test_set_series_keeps_latest_report_only(backend):
    response = backend.post("/prefs", {"action": "set_series", "key": "This crew|bot|daily", "keep": 1})

    assert response.body["series"] == {"This crew|bot|daily": {"keep": 1, "pinned": False}}


def test_set_series_ignores_unsupported_keep_count(backend):
    response = backend.post("/prefs", {"action": "set_series", "key": "This crew|bot|daily", "keep": 2})

    assert response.body["series"] == {"This crew|bot|daily": {"keep": 0, "pinned": False}}


@pytest.mark.parametrize("days", [0, 1, 3, 7, 30])
def test_set_auto_archive_accepts_supported_days(backend, days):
    assert backend.post("/prefs", {"action": "set_auto_archive", "days": days}).body["auto_archive_days"] == days


@pytest.mark.parametrize("days", [-1, 2, 31, "7"], ids=["negative", "unsupported", "above-max", "string"])
def test_set_auto_archive_ignores_unsupported_days(backend, days):
    backend.post("/prefs", {"action": "set_auto_archive", "days": 7})

    assert backend.post("/prefs", {"action": "set_auto_archive", "days": days}).body["auto_archive_days"] == 7


def test_set_folder_turns_a_folder_off(backend):
    response = backend.post("/prefs", {"action": "set_folder", "key": "/x/workspace-a/reports", "enabled": False})

    assert response.body["off_folders"] == ["/x/workspace-a/reports"]


def test_prefs_reject_unknown_action(backend):
    assert backend.post("/prefs", {"action": "nope"}).body == {"error": "invalid action"}
