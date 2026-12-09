# Report Inbox

A [Kiro Crew](https://kiro.dev/docs/crew/apps/) app that collects the HTML reports your agents write into
one inbox, from this crew and from your remote crews.

- Two layouts: a card grid with a reading panel, and a daily digest
- Read / unread, archive, delete, with keyboard shortcuts (press `?`)
- Hide rules by agent, title, crew or kind; keep only the latest runs of a series
- Unread count on the sidebar badge
- Reports render in a sandboxed frame with scripts off; "Open in browser" when a report needs them
- Ships a `report-publisher` agent and a `publish-report` skill

## How reports get in

**This crew.** Any artifact an agent saves with `kind="html"` (or `dashboard`) shows up. Tag it
`agent:<name>` to name the agent, or `report-inbox` to make it show whatever its kind. Loose `*.html`
files in `workspace-*/reports/` folders on this crew are picked up too.

**Remote crews over SSH.** Crews in Kiro Crew's Remote Crews list that connect over SSH are added
automatically. The backend copies their reports with `rsync` every minute; nothing is installed on the
remote. Reports you hide are never copied. The remote's artifact folder is detected; set a path only if
detection fails.

SSH uses your own keys and `~/.ssh/config`, in batch mode with strict host key checking. Before the first
sync, trust the host once from a terminal:

```bash
ssh <host> true
```

**Folders.** Add any folder of `*.html` files, on this computer or on an SSH host, under **Settings → Sources**.

**HTTPS feeds** (for hosts without SSH). A JSON file of reports, written with `scripts/publish_feed.py`:

```bash
python3 scripts/publish_feed.py --feed-dir /path/to/feed --id daily-2026-12-03 \
  --title "Daily summary" --agent "Reviewer" --html-file report.html
```

Host the folder over HTTPS and add its `manifest.json` URL as a source. The feed format is described in
[`AGENTS.md`](AGENTS.md).

## Delete behavior

- Local reports are deleted from Kiro Crew's artifact library (after a confirmation).
- Remote reports are only removed from this inbox. The copy on the remote crew is not touched.

## Install

From your own terminal (an agent shell can't install apps):

```bash
git clone <this repo> report-inbox
kirocrew app install ./report-inbox
kirocrew app enable report-inbox
```

Or add the folder under **Apps → Discover → Manage app sources**. The first enable asks you to trust the
app. After an update that asks for new permissions, open the app's details page and click
**Approve new permissions**; until then the sidebar badge can't clear read reports.

Install it only on the crew where you read reports.

## Development

```bash
cd ui && npm install --legacy-peer-deps && npm run build   # commit ui/dist/index.mjs
cd ui && npm test                                          # UI helpers
cd ui && npm run typecheck                                 # needs ui/src/kirocrew-app-sdk.d.ts, see AGENTS.md
uv run --project tests pytest tests                        # backend, from the repo root
```

`@kirocrew/app-sdk`, React and lucide-react are provided by the dashboard at runtime and stay external in the
bundle. A standalone preview with sample data:

```bash
cd ui && npx vite build --config preview/vite.config.ts
python3 -m http.server 5180 --bind 127.0.0.1 --directory ui/preview/dist
```

See [`AGENTS.md`](AGENTS.md) for the architecture, API and security rules.

## License

[MIT](LICENSE)
