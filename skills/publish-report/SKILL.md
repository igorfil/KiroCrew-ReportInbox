---
description: Publish an HTML report to the Report Inbox app. Use when a user asks for a report, digest, summary page, or background agent output they can read later.
---

# Publish a report to Report Inbox

Report Inbox shows every HTML artifact, so publishing a report is just saving HTML:

```text
artifact_save(
  name="Daily CR summary",
  kind="html",
  content="<!doctype html><html><body>...</body></html>",
  description="12 reviews checked; two need attention.",
)
```

That's all that's required. The user hides what they don't want from inside the app.

## Optional extras

- `description`: one sentence shown on the card. Without it the app uses the first paragraph.
- `tags`:
  - `agent:<your-agent-name>` sets the agent name shown on the card. Without it the app uses the session title.
  - `report-inbox` makes the report always show, even if its kind is turned off in the app.

  Tags allow only letters, digits, `_`, `:`, `.` and `-`. Write `agent:CR-Reviewer`, not
  `agent:CR Reviewer`; a tag with a space makes `artifact_save` fail.

## Making it readable in the app

The app shows reports in a locked-down frame: scripts don't run there. Keep reports
self-contained so they read well without opening a browser:

- Put styles in a `<style>` block.
- Draw charts with inline SVG or CSS, not a JavaScript library.
- Embed images as `data:` URLs instead of linking files.

Reports that need scripts still work through the app's "Open in browser" button.

## Recurring reports

Save each run as a new artifact with a dated name, such as "Weekly report — Dec 1–7, 2026".
The app groups runs with the same name (dates ignored) and agent into one series.

## Remote agent without SSH access

If the inbox reads this crew over SSH, nothing extra is needed. For an HTTPS feed instead, run
the app's `scripts/publish_feed.py` with the report HTML file:

```bash
python3 scripts/publish_feed.py \
  --feed-dir /path/to/shared/feed \
  --id daily-cr-2026-12-03 \
  --title "Daily CR summary" \
  --agent "CR-Reviewer" \
  --description "12 reviews checked; two need attention." \
  --html-file report.html
```

Then sync the feed directory to the HTTPS location configured in the app.
