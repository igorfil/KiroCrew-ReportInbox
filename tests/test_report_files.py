"""Report HTML is served only from files inside the places the inbox reads, never through a link out of them."""
import json

from conftest import eventually


def write_synced_copy(data, source_id, report_id):
    (data / "index").mkdir(parents=True, exist_ok=True)
    (data / "index" / f"{source_id}.json").write_text(json.dumps({"reports": [{"id": report_id, "name": "Copied"}]}))
    folder = data / "remote" / source_id / report_id
    folder.mkdir(parents=True)
    return folder / "current.html"


def test_synced_copy_is_served(backend):
    write_synced_copy(backend.data, "lab", "weekly").write_text("<p>weekly</p>")

    assert backend.get("/remote-reports/lab/weekly").body == {"html": "<p>weekly</p>"}


def test_synced_copy_that_links_out_of_the_copy_folder_is_not_served(backend, tmp_path):
    secret = tmp_path / "secret.txt"
    secret.write_text("private key")
    write_synced_copy(backend.data, "lab", "weekly").symlink_to(secret)

    assert backend.get("/remote-reports/lab/weekly").status == 404


def test_linked_file_in_a_workspace_folder_is_not_listed(backend, home, tmp_path):
    folder = home / "workspace-member-writer" / "reports"
    folder.mkdir(parents=True)
    (folder / "real.html").write_text("<title>Real</title>")
    outside = tmp_path / "outside.html"
    outside.write_text("<title>Outside</title>")
    (folder / "linked.html").symlink_to(outside)

    backend.post("/sync", {})

    assert eventually(lambda: [r["name"] for r in backend.get("/remote-reports").body["reports"]]) == ["Real"]
