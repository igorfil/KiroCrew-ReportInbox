# Report Inbox

A central inbox for reports produced by local and remote agents.

## What it does

- Polls every 30 seconds for new reports
- Reads local HTML artifacts tagged `report-inbox`
- Reads remote reports from shared JSON feeds
- Switches between a card grid and a daily digest
- Tracks unread and archived reports
- Deletes local reports from the artifact library
- Removes remote reports from the inbox without changing the source feed
- Opens report HTML in a sandboxed frame with scripts disabled
- Includes a `report-publisher` agent and a `publish-report` skill

## How reports get in

**Local agents** save an HTML artifact with the `report-inbox` tag. The app reads it through Kiro Crew's artifact API.

**Remote agents** publish to a shared feed. The app backend fetches each configured feed and merges its reports into the same inbox. A feed is a JSON file with this shape:

```json
{
  "reports": [
    {
      "id": "daily-cr-2026-12-03",
      "title": "Daily CR summary",
      "agent": "CR Reviewer",
      "description": "12 reviews checked; two need attention.",
      "created_at": "2026-12-03T09:30:00Z",
      "updated_at": "2026-12-03T09:30:00Z",
      "html": "<!doctype html><html><body>...</body></html>"
    }
  ]
}
```

Use `scripts/publish_feed.py` to add a report to a feed directory:

```bash
python3 scripts/publish_feed.py \
  --feed-dir /path/to/feed \
  --id daily-cr-2026-12-03 \
  --title "Daily CR summary" \
  --agent "CR Reviewer" \
  --description "12 reviews checked; two need attention." \
  --html-file report.html
```

Sync that directory to an HTTPS static host, S3, or GitHub Pages. Then add the `manifest.json` URL under **Sources** in the app. Remote feeds must use HTTPS; HTTP is allowed on localhost for testing.

## Delete behavior

- Local reports are deleted from Kiro Crew's artifact library.
- Remote reports are removed from this inbox only. The feed is read-only, so the source report remains at its URL.

## Install

```bash
kirocrew app install /Users/igorfil/dev/report-inbox
kirocrew app enable report-inbox
```

If enabling asks for trust, approve this local app in the App Store or Settings → Security → Third-party apps.

## Development

```bash
cd ui
npm install --legacy-peer-deps
npm run build
```

The backend stores read/archive/deleted state and feed configuration in the app data directory. Local report content stays in Kiro Crew's artifact library. Remote feed content is fetched by the app backend.