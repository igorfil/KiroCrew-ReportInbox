"""The sidebar badge: one bell note per unread Inbox report, acknowledged once the report is no longer unread."""
import time

import pytest

from conftest import eventually, write_artifact


@pytest.fixture
def notified(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "Daily summary Dec 8", tags=["agent:bot"],
                   updated_at="2026-12-08T08:00:00+00:00")
    write_artifact(home, "aaaa000000000002", "Daily summary Dec 9", tags=["agent:bot"])
    write_artifact(home, "aaaa000000000003", "Weekly digest", tags=["agent:digest"])
    backend = start_backend(gateway_origin=gateway.url)
    eventually(lambda: len(gateway.pushed) == 3)
    return backend


def test_each_unread_report_gets_one_note(notified, gateway):
    assert gateway.pushed_titles() == [
        "New report: Daily summary Dec 8",
        "New report: Daily summary Dec 9",
        "New report: Weekly digest",
    ]


def test_note_names_the_agent_and_crew_and_links_to_the_app(notified, gateway):
    note = next(note for note in gateway.pushed if note["title"] == "New report: Weekly digest")

    assert note == {"channel": "new-report", "title": "New report: Weekly digest",
                    "body": "digest · This crew", "url": "/apps/report-inbox"}


def test_reading_a_report_acknowledges_its_note(notified, gateway):
    notified.post("/state", {"action": "read", "key": "aaaa000000000003"})

    assert eventually(gateway.acked_titles) == ["New report: Weekly digest"]


@pytest.mark.parametrize("action", ["archive", "delete"])
def test_report_leaving_the_inbox_acknowledges_its_note(notified, gateway, action):
    notified.post("/state", {"action": action, "key": "aaaa000000000003"})

    assert eventually(gateway.acked_titles) == ["New report: Weekly digest"]


def test_hiding_an_agent_acknowledges_its_notes(notified, gateway):
    notified.post("/prefs", {"action": "add_rule", "type": "agent", "value": "bot"})

    assert eventually(lambda: len(gateway.acked) == 2 and gateway.acked_titles()) == [
        "New report: Daily summary Dec 8",
        "New report: Daily summary Dec 9",
    ]


def test_keeping_only_the_latest_in_a_series_acknowledges_older_ones(notified, gateway):
    notified.post("/prefs", {"action": "set_series", "key": "This crew|bot|daily summary", "keep": 1})

    assert eventually(gateway.acked_titles) == ["New report: Daily summary Dec 8"]


def test_new_report_gets_a_note_on_the_next_pass(notified, gateway, home):
    write_artifact(home, "aaaa000000000004", "Fresh findings")

    notified.post("/state", {"action": "read", "key": "unrelated"})

    assert eventually(lambda: "New report: Fresh findings" in gateway.pushed_titles())


def test_marking_a_read_report_unread_notes_it_again(notified, gateway):
    notified.post("/state", {"action": "read", "key": "aaaa000000000003"})
    eventually(gateway.acked_titles)

    notified.post("/state", {"action": "unread", "key": "aaaa000000000003"})

    assert eventually(lambda: gateway.pushed_titles().count("New report: Weekly digest") == 2)


def test_same_content_saved_twice_gets_one_note(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "Report", content_token="same")
    write_artifact(home, "aaaa000000000002", "Report copy", content_token="same",
                   updated_at="2026-12-01T08:00:00+00:00")
    write_artifact(home, "aaaa000000000003", "Other")

    start_backend(gateway_origin=gateway.url)

    assert eventually(lambda: len(gateway.pushed) == 2 and gateway.pushed_titles()) == [
        "New report: Other",
        "New report: Report",
    ]


@pytest.mark.parametrize("kind", ["image", "widget"])
def test_kinds_that_are_turned_off_get_no_note(start_backend, gateway, home, kind):
    write_artifact(home, "aaaa000000000001", "Not a report", kind=kind)
    write_artifact(home, "aaaa000000000002", "A report")

    start_backend(gateway_origin=gateway.url)

    assert eventually(gateway.pushed_titles) == ["New report: A report"]


def test_report_tagged_for_the_inbox_gets_a_note_whatever_its_kind(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "Tagged widget", kind="widget", tags=["report-inbox"])

    start_backend(gateway_origin=gateway.url)

    assert eventually(gateway.pushed_titles) == ["New report: Tagged widget"]


def test_rate_limited_notes_go_out_on_a_later_pass(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "First")
    write_artifact(home, "aaaa000000000002", "Second")
    gateway.push_limit = 1
    backend = start_backend(gateway_origin=gateway.url)
    eventually(lambda: len(gateway.pushed) == 1)
    gateway.push_limit = 1000

    backend.post("/state", {"action": "read", "key": "unrelated"})

    assert eventually(lambda: len(gateway.pushed) == 2 and gateway.pushed_titles()) == [
        "New report: First",
        "New report: Second",
    ]


def test_a_note_that_cannot_be_cleared_does_not_hold_up_new_ones(notified, gateway, home):
    gateway.ack_status = 403
    notified.post("/state", {"action": "read", "key": "aaaa000000000003"})
    write_artifact(home, "aaaa000000000004", "Fresh findings")

    notified.post("/state", {"action": "read", "key": "unrelated"})

    assert eventually(lambda: "New report: Fresh findings" in gateway.pushed_titles())


def test_a_note_that_could_not_be_cleared_is_cleared_on_a_later_pass(notified, gateway):
    gateway.ack_status = 403
    notified.post("/state", {"action": "read", "key": "aaaa000000000003"})
    time.sleep(0.5)
    gateway.ack_status = 200

    notified.post("/state", {"action": "read", "key": "unrelated"})

    assert eventually(gateway.acked_titles) == ["New report: Weekly digest"]


def test_unverified_gateway_origin_never_receives_the_secret(start_backend, gateway, home):
    write_artifact(home, "aaaa000000000001", "Report")
    backend = start_backend(gateway_origin=gateway.url, origin_proof="forged")

    backend.post("/state", {"action": "read", "key": "unrelated"})
    time.sleep(1)

    assert gateway.token_requests == []
