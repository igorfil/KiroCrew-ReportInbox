<div align="center">

<img src="assets/icon.svg" width="96" height="96" alt="Report Inbox icon">

# Report Inbox

**One inbox for every report your agents write, from this crew and your remote crews.**

A [Kiro Crew](https://kiro.dev/docs/crew/apps/) app. Your agents publish HTML reports; you read, triage and
archive them in one place, the way you'd handle email.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Kiro Crew app](https://img.shields.io/badge/Kiro%20Crew-app-27b4d8)
![Backend: Python stdlib](https://img.shields.io/badge/backend-Python%20stdlib-3776ab)
![UI: React](https://img.shields.io/badge/UI-React-61dafb)

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshot-cards-dark.png">
  <img src="assets/screenshot-cards-light.png" alt="Report Inbox showing a grid of report cards from this crew and two remote crews">
</picture>

## Why

Background agents are good at producing reports: daily summaries, cost reports, meeting briefs, research
digests. They end up scattered across artifact libraries, workspace folders and other machines. Report Inbox
gathers them into one list, tells you what's new, and lets you get rid of what you've handled.

## Features

- **Two layouts.** A card grid with a full reader, or a digest you read top to bottom.
- **Group by day, crew or agent.** Collapse a group, or mark it all read or archived in one click.
- **Every crew in one list.** Reports from this crew and from remote crews over SSH, each labeled with where it came from.
- **Triage like email.** Read / unread, archive, delete, bulk "mark all read", keyboard shortcuts (press `?`).
- **Less noise.** Hide by agent, title, crew or kind. For recurring reports, keep only the latest run or pin a series to the top.
- **Unread badge** on the Report Inbox row in the sidebar.
- **Safe by default.** Reports render in a sandboxed frame with scripts off. "Open in browser" is there for reports that need scripts.
- **Ready to publish into.** Ships a `report-publisher` agent and a `publish-report` skill.

<table>
  <tr>
    <td width="50%"><img src="assets/screenshot-reader.png" alt="A cost report open in the reader, in dark mode"><br><sub><b>Reader.</b> Step through reports with <code>j</code> / <code>k</code>; mark, archive or open in the browser.</sub></td>
    <td width="50%"><img src="assets/screenshot-digest.png" alt="Digest view grouping reports by day"><br><sub><b>Digest.</b> Everything new, grouped by day.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshot-menu.png" alt="Card menu with hide and series options"><br><sub><b>Hide and series rules.</b> Hide an agent or a title, keep only the latest run.</sub></td>
    <td width="50%"><img src="assets/screenshot-settings.png" alt="Settings dialog listing report sources"><br><sub><b>Sources.</b> This crew, its workspace folders, and remote crews, each removable.</sub></td>
  </tr>
</table>

## How it works

```mermaid
flowchart LR
  subgraph here["This crew"]
    A["Artifacts<br/>(kind: html, dashboard)"]
    W["workspace-*/reports/*.html"]
  end
  subgraph remote["Remote crews"]
    R["Artifacts and workspace folders"]
  end
  B["Report Inbox backend<br/>(loopback only)"]
  U["Report Inbox page"]

  A -- artifacts API --> U
  W --> B
  R -- "rsync over SSH, every minute" --> B
  B --> U
```

- **This crew.** Any artifact saved with `kind="html"` (or `dashboard`) shows up. Tag it `agent:<name>` to
  name the agent, or `report-inbox` to make it show whatever its kind. Loose `*.html` files in
  `workspace-*/reports/` folders are picked up too.
- **Remote crews over SSH.** Crews in Kiro Crew's Remote Crews list that connect over SSH are added
  automatically. Nothing is installed on the remote, and reports you've hidden are never copied.
  The remote's artifact folder is found automatically.
- **Folders.** Add any folder of `*.html` files, on this computer or on an SSH host, under **Settings → Add source**.

## Requirements

- Kiro Crew with Apps, on macOS or Linux (Windows is not supported).
- For remote crews: `ssh` and `rsync` on the computer running Kiro Crew, and SSH access to each remote crew's host.

## Install

From your own terminal (an agent shell can't install apps):

```bash
kirocrew app install https://github.com/igorfil/KiroCrew-ReportInbox
kirocrew app enable report-inbox
```

Or clone the repo and add the folder under **Apps → Discover → Manage app sources**. The first enable asks you to trust the app.
After an update that asks for new permissions, open the app's details page and click
**Approve new permissions**; until then the sidebar badge can't clear reports you've read.

Install it only on the crew where you read reports. Remote crews need nothing.

**SSH setup.** SSH uses your own keys and `~/.ssh/config`, in batch mode, so it never prompts. Unless your ssh
config says otherwise for a host, trust it once before its first sync:

```bash
ssh <host> true
```

If a remote crew shows an error under **Settings → Sources**, run that command for its host, then click **Retry**.
If it still fails, check your Kiro Crew sandbox settings: the strictest sandbox tier hides `~/.ssh` keys from app backends.

## Your first report

Open a chat with the bundled **report-publisher** agent and ask for a report, for example:

> Write a report on what changed in this repo this week.

It writes a self-contained HTML page and saves it as an artifact, and the report shows up in Report Inbox
within 30 seconds. Any of your own agents can publish the same way.

## Publishing a report

Any agent can publish by saving HTML as an artifact; the bundled `publish-report` skill teaches it how:

```text
artifact_save(
  name="Weekly cost report — Dec 1–7, 2026",
  kind="html",
  content="<!doctype html><html>…</html>",
  description="Spend is down 8% from last week.",
  tags=["agent:cost-agent"],
)
```

Runs with the same name (dates ignored) from the same agent form a series, so "keep only the latest" works
without any setup. Keep reports self-contained: inline styles and SVG charts, no scripts.

## Privacy and security

- The backend listens on `127.0.0.1` only. Every request except the health check must be signed by the Kiro Crew gateway.
- Report HTML is shown in `<iframe sandbox="">`: no scripts, no access to the page.
- Deleting a **local** report removes it from the artifact library (after a confirmation). Deleting a
  **remote** report only hides it here; the remote copy is never touched.
- Remote copies never follow symlinks, and SSH never prompts; unknown host keys are refused unless your ssh config allows them.
- Feed tokens are stored in an owner-only file and never sent back to the page.

## Development

Needs Node 22, Python 3 and [uv](https://docs.astral.sh/uv/). From the repo root:

```bash
npm --prefix ui install --legacy-peer-deps
npm --prefix ui run build                # commit ui/dist/index.mjs
npm --prefix ui test                     # UI helpers
npm --prefix ui run typecheck            # needs ui/src/kirocrew-app-sdk.d.ts, see AGENTS.md
uv run --project tests pytest tests      # backend
```

`@kirocrew/app-sdk`, React and lucide-react come from the dashboard at runtime and stay external in the
bundle. To try the page without Kiro Crew, build the preview with sample data:

```bash
(cd ui && npx vite build --config preview/vite.config.ts)
python3 -m http.server 5180 --bind 127.0.0.1 --directory ui/preview/dist
# open http://127.0.0.1:5180/ (add ?demo for the clean state used in the screenshots)
```

With the preview served, `node ui/preview/screenshots.mjs` regenerates the screenshots in `assets/` (needs Google Chrome).

| Path | What's there |
|---|---|
| `app.json` | App manifest: page, backend, agent, skill, permissions |
| `backend/server.py` | Python standard-library backend: state, sources, SSH and feed sync, badge notes |
| `ui/src/` | The page (React) and the pure helpers it shares rules with |
| `ui/preview/` | Standalone preview with a mock SDK and sample data |
| `tests/` | Backend tests (pytest); fixtures shared with the UI tests |
| `skills/`, `agents/` | The `publish-report` skill and `report-publisher` agent |

See [`AGENTS.md`](AGENTS.md) for the architecture, API and security rules.

## License

[MIT](LICENSE)
