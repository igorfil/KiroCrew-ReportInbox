---
description: Publish an HTML report to the Report Inbox app. Use when a user asks for a report, digest, summary page, or background agent output they can read later.
---

# Publish a report to Report Inbox

Report Inbox shows local HTML artifacts and remote feed reports. Pick the path that matches where you run.

## Local agent

Save the report as an artifact with the `report-inbox` tag. The app polls for it and adds it to the inbox.

1. Build a complete, self-contained HTML document.
2. Do not include JavaScript, forms, or external resources.
3. Save it with `artifact_save`:
   - `name`: a short, specific report title
   - `kind`: `html`
   - `content`: the full HTML document
   - `description`: one sentence summarizing the findings
   - `tags`: `["report-inbox", "agent:<your-agent-name>"]`
   - `folder`: `Reports` (optional)
4. Tell the user the report title and artifact slug.

Tags allow only letters, digits, `_`, `:`, `.` and `-`. No spaces. Write the agent name with
hyphens: `agent:CR-Reviewer`, not `agent:CR Reviewer`. A tag with a space makes `artifact_save` fail.

```text
artifact_save(
  name="Daily CR summary",
  kind="html",
  content="<!doctype html><html><body>...</body></html>",
  description="12 reviews checked; two need attention.",
  tags=["report-inbox", "agent:CR-Reviewer"],
  folder="Reports",
)
```

### Recurring reports

`artifact_save` always creates a new artifact. Saving the same name again gives a new slug
(`daily-cr-summary-2`), so it shows as a separate inbox item.

To keep one stable entry that you refresh each run:

1. Pick a fixed slug, such as `daily-cr-summary`.
2. Call `artifact_get(slug="daily-cr-summary")`.
3. If it exists, call `artifact_update(slug="daily-cr-summary", content=..., description=...)`.
4. If it does not exist, call `artifact_save(..., slug="daily-cr-summary")`.

When each run should be its own inbox item, call `artifact_save` without a slug and give each
run a distinct name, such as one that includes the date.

## Remote agent

Publish to the shared feed configured in Report Inbox. If the app's `scripts/publish_feed.py` is available, run it with the report HTML file:

```bash
python3 scripts/publish_feed.py \
  --feed-dir /path/to/shared/feed \
  --id daily-cr-2026-12-03 \
  --title "Daily CR summary" \
  --agent "CR-Reviewer" \
  --description "12 reviews checked; two need attention." \
  --html-file report.html
```

Then sync the feed directory to the HTTPS location configured in the app. Keep the `id` stable when updating the same report. Use a new `id` when each run should appear as a separate inbox item.