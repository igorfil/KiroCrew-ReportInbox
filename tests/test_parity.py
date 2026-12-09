"""Rules the backend and App.tsx must apply the same way. Both test suites read the same fixtures
(ui/src/reports.test.ts covers the UI side). The backend has no route for these rules on their own,
so this file calls its functions directly. Importing server.py only computes paths; it writes nothing."""
import importlib.util
from types import ModuleType

import pytest
from hypothesis import given, strategies as st

from conftest import SERVER, load_fixture

SERIES_TITLES = load_fixture("series_titles.json")
AGENTS = load_fixture("agents.json")


@pytest.fixture(scope="module")
def server() -> ModuleType:
    spec = importlib.util.spec_from_file_location("report_inbox_server", SERVER)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@pytest.mark.parametrize(("name", "expected"), SERIES_TITLES, ids=[name or "empty" for name, _ in SERIES_TITLES])
def test_series_title_drops_dates_and_numbers(server, name, expected):
    assert server._series_title(name) == expected


@pytest.mark.parametrize("case", AGENTS, ids=[case["case"] for case in AGENTS])
def test_agent_name_follows_the_shared_fallback_order(server, case):
    artifact = case["artifact"]

    agent = server._agent_of(artifact.get("tags", []), artifact, "Unknown agent")

    assert agent == case["agent"]


@given(name=st.text())
def test_series_title_is_lowercase_and_trimmed_for_any_name(server, name):
    title = server._series_title(name)

    assert title == title.lower().strip()


@given(name=st.text())
def test_series_title_is_stable_when_applied_twice(server, name):
    once = server._series_title(name)

    assert server._series_title(once) == once
