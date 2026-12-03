#!/usr/bin/env python3
"""Add one HTML report to a Report Inbox feed directory.

The directory can be synced to S3, GitHub Pages, or any HTTPS static host.
Point Report Inbox at the resulting manifest.json URL.
"""
from __future__ import annotations

import argparse
import json
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path

ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--feed-dir", required=True, help="Directory holding manifest.json")
    parser.add_argument("--id", required=True, help="Stable report id, e.g. daily-cr-2026-12-03")
    parser.add_argument("--title", required=True)
    parser.add_argument("--agent", default="Remote agent")
    parser.add_argument("--description", default="")
    parser.add_argument("--html-file", required=True)
    args = parser.parse_args()

    if not ID_RE.match(args.id):
        raise SystemExit("invalid --id")
    feed_dir = Path(args.feed_dir).expanduser().resolve()
    feed_dir.mkdir(parents=True, exist_ok=True)
    html = Path(args.html_file).expanduser().read_text(encoding="utf-8")
    if len(html) > 2 * 1024 * 1024:
        raise SystemExit("report HTML is larger than 2 MB")

    manifest_path = feed_dir / "manifest.json"
    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        manifest = {"reports": []}
    reports = manifest.get("reports") if isinstance(manifest, dict) else []
    if not isinstance(reports, list):
        reports = []

    now = datetime.now(timezone.utc).isoformat()
    entry = {
        "id": args.id,
        "title": args.title,
        "agent": args.agent,
        "description": args.description,
        "created_at": now,
        "updated_at": now,
        "html": html,
    }
    replaced = False
    for index, report in enumerate(reports):
        if isinstance(report, dict) and report.get("id") == args.id:
            entry["created_at"] = report.get("created_at", now)
            reports[index] = entry
            replaced = True
            break
    if not replaced:
        reports.insert(0, entry)

    payload = json.dumps({"reports": reports[:500]}, indent=2) + "\n"
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=feed_dir, delete=False) as handle:
        handle.write(payload)
        temp_name = handle.name
    Path(temp_name).replace(manifest_path)
    print(f"published {args.id} to {manifest_path}")


if __name__ == "__main__":
    main()