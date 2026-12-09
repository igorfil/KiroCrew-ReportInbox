"""The source list: every place reports come from can be removed and added back."""
import json

import pytest

from conftest import eventually, write_artifact

CREW = {"action": "add_ssh_feed", "name": "Lab", "host": "lab.example", "path": "/srv/crew/artifacts"}


def write_workspace_report(home, workspace, title):
    folder = home / workspace / "reports"
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{title.lower().replace(' ', '-')}.html").write_text(f"<html><head><title>{title}</title></head></html>")
    return folder


def report_names(backend):
    return sorted(report["name"] for report in backend.get("/remote-reports").body["reports"])


@pytest.fixture
def crews(start_backend):
    return start_backend(fake_rsync=True)


def test_this_crew_artifacts_are_in_the_sources_by_default(backend):
    assert backend.get("/prefs").body["local_artifacts"] is True


def test_removing_this_crew_artifacts_clears_their_badge_notes(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "Local digest")
    backend = start_backend(gateway_origin=gateway.url)
    eventually(lambda: gateway.pushed)

    backend.post("/prefs", {"action": "set_local_artifacts", "enabled": False})

    assert eventually(gateway.acked_titles) == ["New report: Local digest"]


def test_restoring_this_crew_artifacts_notes_them_again(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "Local digest")
    backend = start_backend(gateway_origin=gateway.url)
    backend.post("/prefs", {"action": "set_local_artifacts", "enabled": False})
    eventually(lambda: gateway.acked)

    backend.post("/prefs", {"action": "set_local_artifacts", "enabled": True})

    assert eventually(lambda: gateway.pushed_titles().count("New report: Local digest") == 2)


def test_workspace_folder_is_listed_before_it_holds_a_report(backend, home):
    (home / "workspace-member-writer" / "reports").mkdir(parents=True)
    backend.post("/sync", {})

    folders = eventually(lambda: backend.get("/remote-reports").body["auto_folders"])

    assert [(folder["agent"], folder["enabled"]) for folder in folders] == [("writer", True)]


def test_removing_a_workspace_folder_hides_its_reports_at_once(backend, home):
    folder = write_workspace_report(home, "workspace-member-writer", "Draft notes")
    backend.post("/sync", {})
    eventually(lambda: report_names(backend))

    backend.post("/prefs", {"action": "set_folder", "key": str(folder), "enabled": False})

    assert report_names(backend) == []


def test_removed_workspace_folder_stays_listed_for_restoring(backend, home):
    folder = write_workspace_report(home, "workspace-member-writer", "Draft notes")
    backend.post("/prefs", {"action": "set_folder", "key": str(folder), "enabled": False})

    folders = backend.get("/remote-reports").body["auto_folders"]

    assert [(folder["agent"], folder["enabled"]) for folder in folders] == [("writer", False)]


def test_old_all_folders_off_setting_carries_over_as_removed_folders(start_backend, tmp_path, home):
    folder = write_workspace_report(home, "workspace-member-writer", "Draft notes")
    (tmp_path / "data").mkdir()
    (tmp_path / "data" / "prefs.json").write_text(json.dumps({"auto_folders": False}))
    backend = start_backend()

    prefs = eventually(lambda: (body := backend.get("/prefs").body)["seeded"] and body)

    assert prefs["off_folders"] == [str(folder)]


def test_folder_found_after_the_carry_over_starts_out_on(start_backend, tmp_path, home):
    write_workspace_report(home, "workspace-member-writer", "Draft notes")
    (tmp_path / "data").mkdir()
    (tmp_path / "data" / "prefs.json").write_text(json.dumps({"auto_folders": False}))
    backend = start_backend()
    eventually(lambda: backend.get("/prefs").body["seeded"])
    write_workspace_report(home, "workspace-member-planner", "Weekly plan")

    backend.post("/sync", {})

    assert eventually(lambda: report_names(backend)) == ["Weekly plan"]


def test_new_crew_includes_its_artifacts_by_default(crews):
    assert crews.post("/config", CREW).body["feeds"][0]["artifacts"] is True


def test_new_crew_can_start_without_its_artifacts(crews):
    assert crews.post("/config", {**CREW, "artifacts": False}).body["feeds"][0]["artifacts"] is False


def test_removing_a_crews_artifacts_keeps_the_crew(crews):
    crew = crews.post("/config", CREW).body["feeds"][0]

    feeds = crews.post("/config", {"action": "set_feed_artifacts", "id": crew["id"], "enabled": False}).body["feeds"]

    assert [(feed["id"], feed["artifacts"]) for feed in feeds] == [(crew["id"], False)]


def test_set_feed_artifacts_rejects_a_source_that_is_not_a_crew(crews):
    feed = crews.post("/config", {"action": "add_feed", "name": "Feed", "url": "https://127.0.0.1:9/f.json"}).body

    response = crews.post("/config", {"action": "set_feed_artifacts", "id": feed["feeds"][0]["id"], "enabled": False})

    assert response.body == {"error": "invalid crew"}


def test_remove_crew_also_removes_folders_on_that_crew(crews):
    crew = crews.post("/config", CREW).body["feeds"][0]
    crews.post("/config", {"action": "add_folder", "name": "Notes", "folder": "/srv/notes", "host": "lab.example"})
    crews.post("/config", {"action": "add_folder", "name": "Other", "folder": "/srv/notes", "host": "other.example"})

    feeds = crews.post("/config", {"action": "remove_crew", "id": crew["id"]}).body["feeds"]

    assert [feed["name"] for feed in feeds] == ["Other"]


KIRO_CREWS = {"action": "sync_crews", "crews": [{"id": "lab", "name": "Lab crew", "host": "lab.example"}]}


def test_crew_known_to_kiro_crew_becomes_a_source_with_its_artifacts(crews):
    feed = crews.post("/config", KIRO_CREWS).body["feeds"][0]

    assert (feed["name"], feed["host"], feed["instance"], feed["artifacts"]) == ("Lab crew", "lab.example", "lab", True)


def test_crew_added_by_hand_is_linked_to_its_kiro_crew_entry_by_host(crews):
    crews.post("/config", CREW)

    feeds = crews.post("/config", KIRO_CREWS).body["feeds"]

    assert [(feed["name"], feed["instance"]) for feed in feeds] == [("Lab crew", "lab")]


def test_crew_kiro_crew_no_longer_has_is_dropped(crews):
    crews.post("/config", KIRO_CREWS)

    assert crews.post("/config", {"action": "sync_crews", "crews": []}).body["feeds"] == []


def test_syncing_the_same_crews_again_changes_nothing(crews):
    first = crews.post("/config", KIRO_CREWS).body

    assert crews.post("/config", KIRO_CREWS).body == first


@pytest.mark.parametrize(
    "crew",
    [{"id": "x", "name": "X", "host": "-oProxyCommand=sh"}, {"id": "Bad Id", "name": "X", "host": "x.example"}, {"id": "x", "name": "X"}],
    ids=["unsafe-host", "bad-id", "no-host"],
)
def test_crew_entry_that_cannot_be_reached_safely_is_skipped(crews, crew):
    assert crews.post("/config", {"action": "sync_crews", "crews": [crew]}).body["feeds"] == []


def test_sync_crews_rejects_a_list_that_is_not_a_list(crews):
    assert crews.post("/config", {"action": "sync_crews", "crews": "lab"}).body == {"error": "invalid crews"}
