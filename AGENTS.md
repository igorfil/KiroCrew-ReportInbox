# AGENTS.md — Report Inbox

Guidance for AI agents (and humans) working on this repo. Read this before changing code.

## What this is

A Kiro Crew app. Background agents produce HTML reports; this app shows them in one inbox
with mark read/unread, archive, and delete. It merges reports from the local crew and from
remote crews.

Two layouts share one page: **Cards** (grid + detail panel) and **Digest** (grouped by day).
The choice is stored in browser `localStorage` (`report-inbox:view`).

## Layout

| Path | Role |
|---|---|
| `app.json` | Manifest: page, backend, agent, skill, permissions. Bump `version` on every release. |
| `backend/server.py` | Python stdlib HTTP backend, loopback only. Read/archive/delete state, source config, remote pulls. |
| `ui/src/App.tsx` | The whole page (React). Styles are the `CSS` string at the bottom. |
| `ui/src/reports.ts` | Pure helpers the page uses (series titles, hide rules, state actions, error text). No React, no SDK, so tests can import it. |
| `ui/dist/index.mjs` | Built bundle the dashboard loads. **Committed** — the store installs it without building. |
| `ui/preview/` | Standalone preview with a mock SDK and sample data. Not shipped. `?demo` gives the clean state for screenshots; `screenshots.mjs` regenerates `assets/screenshot-*.png`. |
| `assets/` | Icon and the README screenshots. |
| `.github/workflows/tests.yml` | CI: backend tests, UI tests, and a check that the committed `ui/dist/index.mjs` matches the source. |
| `tests/` | Backend tests (pytest). `tests/fixtures/` is shared with `ui/src/reports.test.ts`. Their `pyproject.toml` lives here, not at the repo root: a root `pyproject.toml` makes a store install run `pip install .` into the gateway. |
| `skills/publish-report/SKILL.md` | Tells agents how to publish a report. |
| `agents/report-publisher.json` | Agent that writes and publishes reports. |
| `scripts/publish_feed.py` | Legacy helper for HTTPS JSON feeds. See "Remote sources". |

## How reports flow

### Local crew
1. An agent calls `artifact_save` with `kind="html"`. Tags are optional: `agent:<name>` names the
   agent, and `report-inbox` makes the report show even when its kind is turned off.
2. Unless the `local_artifacts` pref is off ("This crew · Artifacts" removed in Settings), the page lists artifacts from the browser with `GET /api/artifacts?tag=report-inbox&snippet=1`, plus
   `GET /api/artifacts?kind=<kind>&snippet=1` for each enabled kind (`html`, `dashboard`, `widget`;
   default `html` and `dashboard`, stored in prefs).
3. The body is fetched on open via `GET /api/artifacts/<slug>`.
4. **Workspace reports** (`workspaces` source, always synced): loose `*.html` in
   `<data home>/workspace-*/reports/` on this crew, read in place. A file with the same `<title>`
   as an artifact is dropped as a duplicate (only while those artifacts are a source). Each folder can be
   removed (`off_folders`).

Who wrote a report (`_agent_of`) comes from, in order: the `agent:` tag, the `member-<name>` part
of the session key, the session title (never `(deleted session)`), the first tag that is not generic, and
finally a fallback.

### Remote crews and folders
Apps cannot read another crew's artifact library through Kiro Crew. Each remote crew is a
separate gateway, and app installs do not sync between crews. So the backend pulls remote reports itself.
Source types in `config.json`:

- **SSH crew** (`host`, optional `path`). This is the preferred type. `rsync` over SSH copies in two passes:
  first every `*/meta.json` into `<data>/remote/<id>/.meta/`, then `current.html` only for the reports
  no hide rule matches. Hidden reports never leave the remote. Kinds and the `report-inbox` tag
  filter the same way as for local reports. `artifacts: false` (the crew's Artifacts removed in Settings) skips
  both passes and deletes the copy. It always copies `workspace-*/reports/*.html` next to the remote
  artifact folder into `.ws/`, keeping empty folders so they can be listed. Nothing is installed on the remote.
- **Artifact folder auto-detect.** A source with an empty `path` (the default) has its folder found
  on the remote. Kiro Crew has no setting for it: it is always `<data home>/artifacts`, where the
  data home is `KIROCREW_HOME` or `~/.kiro/crew`. `KIROCREW_HOME` may be set only in the service
  definition, which a plain SSH shell never sees. So `DETECT_SCRIPT` (read-only, sent to `sh -s` on stdin)
  checks, in order: `/etc/kirocrew/kirocrew.env`, the systemd unit and its drop-ins (system, then user),
  the launchd plist `~/Library/LaunchAgents/dev.kirocrew.gateway.plist`, `$KIROCREW_HOME` in the SSH
  shell, then `~/.kiro/crew`. The first candidate whose `artifacts/` folder exists wins. The result
  is cached per host for `DETECT_TTL_SECS` (10 min) and cleared on any config change. If Kiro
  Crew's layout changes, update `DETECT_SCRIPT`. An explicit `path` skips detection.
- **Folder** (`folder`, optional `host`): loose `*.html` files (not `index.html`; at most 500 files of
  25 MB or less each). With no `host`, the folder must be an absolute local path, which is read in place. With a `host`, the files are copied over SSH into
  `.folder/`, and they show under that host's crew name.
- **URL feed** (`url`, optional `token`) — an HTTPS JSON file `{"reports":[{id,title,agent,description,created_at,updated_at,html}]}`.
  Kept for hosts without SSH. `scripts/publish_feed.py` writes this format. Visible reports' HTML is
  saved to `<data>/remote/<id>/<report>/current.html`, the same layout as an SSH copy.

### Sync
A daemon thread (`_sync_loop`) syncs every source every `SYNC_INTERVAL_SECS` (60 s). `POST /sync`
wakes it, or syncs one source. So do changes to config and to the prefs that affect syncing. Only one
sync runs at a time (`_SYNC_LOCK`), so two rsyncs never write to the same folder. Each source writes `<data>/index/<id>.json`.
Status (`synced_at`, `error`) goes to `sync.json`. `GET /remote-reports` only reads these files.
It never waits on SSH, and it never returns HTML; the page fetches a report's HTML when it is opened.
When a source fails, its last index is kept, and the error shows under **Sources**. One failing
source never hides the others. When a report's `updated_at` changes, its read and archived marks are
cleared, and it is flagged in `updated` (`versions.json`).
The page polls every 30 s, and every 3 s while a sync is running.

### Source list
Settings shows one flat list of places, each a crew plus where on it: this crew's artifacts, each workspace
folder, custom folders, each SSH crew's artifacts, its workspace folders and folders on its host, then URL feeds.
Every row can be removed, and a removed default comes back through **Add source** (crew, then location:
a removed default or a folder path). The app adds no crews and no URL feeds itself.
- Remote crews come from Kiro Crew's own Remote Crews list, `GET /api/instances` (owner-only, so only the page
  can read it; declared as `=/api/instances`). After the first load and whenever Settings opens, the page sends
  the crews reachable over SSH (`connection_method` ssh, an `ssh_host`, not disabled, not chained) to
  `POST /config` `sync_crews`. `_synced_crews` adds a crew source (with its artifacts) for each new one, links a
  crew added by hand by SSH host, follows renames, and drops crews Kiro Crew no longer lists. A crew source
  stores the instance id in `instance`. When the list cannot be read (feature off, older host), nothing changes.
- Removed defaults: `local_artifacts: false` (pref), `artifacts: false` on the crew (config), a folder key in
  `off_folders` (pref; local key = absolute path, remote = `<feed-id>:<workspace-name>`).
- `_place_on` drops reports from removed places when `/remote-reports` is served, so an old copy or a sync
  already running never brings them back. `_local_reports` (the badge) skips artifacts when `local_artifacts` is off.
- Legacy `auto_folders: false` meant "no workspace folders". `_folder_on` keeps a source's folders off until
  `_seed_folders` has copied them into `off_folders` after that source's first successful sync, and records
  the source in `seeded`. Folders found later start on. A crew added while it is false is seeded at once.
- `remove_crew` removes an SSH crew and every folder source on its host.

### Hide rules and prefs
`prefs.json` holds the kinds to show, hide rules (`agent`, `title`, `crew` and `kind`, each an exact match;
`title` matches the series title, with dates and numbers removed), per-series `keep` and `pinned`, `auto_archive_days`,
`archive_superseded`, `auto_folders` (legacy, see Source list), `off_folders`, `local_artifacts` and `seeded`. `_series_title` / `_TITLE_NOISE` in the backend
must match `seriesTitle()` in `reports.ts`. `_hidden_by` must match `hiddenBy()` in `reports.ts`.

### Sidebar badge
The number on the Report Inbox sidebar row is the count of the app's unread bell notifications. The dashboard
works it out from notes the app pushed (`appNotificationBadges` in Kiro Crew). A spawned backend's page is not
running while you are elsewhere, so a badge pushed with `useNavBadge` would go stale. Do not use `useNavBadge`:
any value it sets, even `0`, overrides this count.
A `notes` thread (`_notify_loop`) keeps one note per unread Inbox report on the `new-report` channel.
- `_unread_reports` must match `unreadCount` in `App.tsx`. Both drop duplicate content, then apply hide rules
  and series `keep`, then remove deleted, archived and read reports.
- Local artifacts are read from `<data home>/artifacts/*/meta.json` (`_local_reports`). Remote ones come
  from the saved indexes.
- `notes.json` maps report key → note `ts`. When a report stops being unread, the backend acks its note
  (`POST /api/notifications/own/ack`) and drops it from the map.
- Pushes go through `POST /api/notifications/push`. The gateway allows a burst of 10, then 1 every 10 s.
  On a 429 the rest wait for a later pass. A note that fails to push or ack stays for the next pass and does not
  hold up the others; the failure is printed once to the backend log (`data/logs/backend.log`).
- The pass runs every `NOTIFY_INTERVAL_SECS` (30 s), after each sync, and after every `POST /state` or `/prefs`.
- Auth: verify `KIROCREW_GATEWAY_ORIGIN` against `KIROCREW_GATEWAY_ORIGIN_PROOF`, then trade
  `KIROCREW_PROXY_SECRET` for an app token (`POST /api/apps/report-inbox/token` with `X-App-Secret`).
  The token is sent as the `mc_token_<port>` cookie, never through an HTTP proxy. With no verified
  origin the thread does not start.

## Backend API

All routes sit behind the gateway proxy at `/apps/report-inbox/api/*`. They arrive as `/api/*`
and the backend strips that prefix.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` (and `/`) | Unsigned liveness probe. Must stay unauthenticated and cheap. |
| GET | `/state` | `{read, archived, deleted, updated}` report keys. |
| POST | `/state` | `{action, key}`; actions: `read`, `unread`, `archive`, `unarchive`, `delete`, `restore`, `forget`, `set` (all lists). `<action>_many` with `keys` (at most 5000) for bulk. |
| GET | `/prefs` | Kinds, hide rules, series settings, auto-archive, auto-folders. |
| POST | `/prefs` | `add_rule`, `remove_rule`, `toggle_rule`, `set_kinds`, `set_series`, `keep_agent`, `dismiss`, `set_auto_archive`, `set_auto_folders`, `set_folder`, `set_local_artifacts` {enabled}. |
| GET | `/config` | Sources, with tokens redacted to `has_token`. |
| POST | `/config` | `add_ssh_feed` {name, host, path? (empty = auto-detect), artifacts? (default true)}, `set_feed_artifacts` {id, enabled}, `remove_crew` {id}, `sync_crews` {crews: [{id, name, host}]}, `add_folder` {name, folder, host?}, `add_feed` {name, url, token?}, `remove_feed` {id} (also deletes its copy and index). Crews carry `artifacts` in `GET /config`. |
| GET | `/remote-reports` | `{reports, errors, sources, auto_folders, fetched_at, next_sync_at, refreshing}` from the saved indexes. No HTML. |
| GET | `/remote-reports/<source-id>/<id>` | `{html}` for one synced report. The file is looked up through the index, never taken from the request path. |
| POST | `/sync` | `{}` wakes the sync loop; `{id}` syncs one source in a thread (at most one waiting per source). Returns the same shape as `/remote-reports`. |
| POST | `/open` | `{source, id, source_id?}`: copies the report to `<data>/open/<source>.<id>.html` (copies older than a day are removed) and opens it in the system browser on the gateway host. |

Report keys: local = artifact slug, remote = `remote:<source-id>:<id>`.

The app data dir is `KIROCREW_APP_DATA_DIR`, else `<KIROCREW_HOME or ~/.kiro/crew>/apps/report-inbox/data`.
It holds `state.json`, `prefs.json`, `config.json`, `sync.json`, `versions.json`, `notes.json`, `index/` and `remote/`.
JSON files are written atomically and owner-only (`0600`).

## Delete semantics

- **Local** report: `DELETE /api/artifacts/<slug>`, so the artifact is gone for good. The UI confirms first.
  Then `forget` clears its state.
- **Remote** report: `delete` only hides it in this inbox. The remote copy is untouched.
  Deleting on the remote crew would need write access there, which is out of scope.
- Unverified: whether an app token may call artifact DELETE. The handler admits app tokens on
  write routes (`_non_owner_refusal`), but this has not been run against a live gateway.

## Security rules (do not weaken)

- Backend binds `127.0.0.1` only. Never `0.0.0.0`.
- Every non-health route checks the gateway's `X-KiroCrew-Proxy` HMAC (`verify_proxy_request`).
  If the host seam cannot be imported, the fallback **denies** everything. Keep it fail-closed.
- Report HTML renders in `<iframe sandbox="" srcDoc=...>`: no scripts, no same-origin. Never
  use `dangerouslySetInnerHTML` for report content and never loosen the sandbox.
- **Open in browser** (`POST /open`) is the one deliberate exception. The report opens in the
  system browser with scripts on, for reports that need them. This is accepted because every source is
  the owner's own agents. Keep it a user action. Never open reports automatically.
- Loose report files are served only through the index entry, and only from inside an allowed
  folder (`_report_file`): a workspace reports folder, a folder the user added, or the source's own
  `<data>/remote/<id>/` copy.
- SSH: host is validated by `SSH_HOST_RE` (no leading `-`, no option injection). Path by
  `REMOTE_PATH_RE` (no `..`). `rsync` runs as an argv list with `--` before operands, never through a shell.
  It runs with `--no-links`, and served files are checked by their resolved path, so a symlink can never point a
  report at another file on this computer. Symlinked files in local folders are skipped.
- SSH uses `BatchMode=yes` and never sets `StrictHostKeyChecking` itself. With ssh's default, batch mode
  refuses a host whose key is not in `~/.ssh/known_hosts`; have the user run `ssh <host> true` once.
  Do not pass `accept-new` or `no` to fix a first connection. Do not force `yes` either: it overrides hosts
  the user's ssh config sets up on purpose (for example cloud dev boxes reached through a `ProxyCommand` with
  `UserKnownHostsFile /dev/null`), and their sync then fails with "Host key verification failed".
- URL feeds: https only (http allowed for loopback), no credentials in the URL, redirects only
  to the same origin (`_SameHostRedirect`), size caps on feed (8 MB) and per-report HTML
  (`MAX_REPORT_HTML`, 25 MB, also the rsync `--max-size`).
- Do not put secrets in code or logs. Feed tokens are stored in the `0600` config file and never returned to the UI.

## Build, test, run

```bash
# UI bundle (commit ui/dist/index.mjs after)
cd ui && npm install --legacy-peer-deps && npm run build

# Backend syntax
python3 -m py_compile backend/server.py scripts/publish_feed.py

# Tests
uv run --project tests pytest tests   # backend, from the repo root
cd ui && npm test                     # UI helpers (vitest)

# Type check: needs the SDK types from a running gateway first (not committed)
curl -o ui/src/kirocrew-app-sdk.d.ts http://localhost:5476/vendor/kirocrew-app-sdk.d.ts
cd ui && npm run typecheck

# Preview with sample data (no install needed)
cd ui && npx vite build --config preview/vite.config.ts
python3 -m http.server 5180 --bind 127.0.0.1 --directory ui/preview/dist
```

`@kirocrew/app-sdk` is **not on npm**. The dashboard provides it at runtime, along with React and
lucide-react. Keep them external in `vite.config.ts`, and use `--legacy-peer-deps` to install.
`ui/preview/mock-sdk.ts` stands in for it in the preview. When you change an API call in
`App.tsx`, update the mock too.

Backend tests start `backend/server.py` as a real process (`tests/conftest.py`) and call it over HTTP,
signed the way the gateway signs: `HMAC_SHA256(secret, "<ts>:<METHOD>:<path>:<sha256(body)>")` in
`X-KiroCrew-Proxy: <ts>:<sig>`. `tests/fake_host/` stands in for Kiro Crew's `proxy_auth` module, and a fake
gateway in `conftest.py` receives the badge notes. Each test gets its own `KIROCREW_HOME` and data dir under
`tmp_path`, so tests never touch real data or the network. Pure rules that both sides must apply the same
way (series titles, agent names) are checked against `tests/fixtures/*.json` by both test suites. When you
change one side, add a case there.

## Install

The CLI install from an agent shell is refused by the gateway ("could not verify this process as
the local owner"). Install it yourself: **Apps → Discover → Manage app sources** → add this folder,
or run `kirocrew app install <path>` then `kirocrew app enable report-inbox` in your own terminal.
The first enable asks you to trust the app.

Install it only on the crew where you read reports. Remote crews need nothing installed.

## Known gaps / TODO

- SSH pulls work end to end with a crew from Kiro Crew's Remote Crews list (artifact folder auto-detected).
  App backends run in Kiro Crew's sandbox, and the strict tier hides `~/.ssh` keys (it keeps `known_hosts`).
  Check the sandbox tier when SSH fails.
- The backend reads `<data home>/artifacts/` and `workspace-*/reports/` from disk (duplicate titles,
  workspace reports, `/open`). That depends on Kiro Crew's internal layout and the sandbox. The supported
  route is the artifacts API or `permissions.hostData: ["artifacts.read"]`.
- Only the v1 proxy signature is checked. The gateway also sends a replay-proof v2 signature
  (`X-KiroCrew-Proxy-V2` + `X-KiroCrew-Proxy-Nonce`, `verify_proxy_request_v2` with one `ProxyPrincipalReplayCache`).
- `app.json` has no `platform` block (so the store says "not on Windows") and no `minKiroCrewVersion`.
  `ui.pages[].icon` is ignored for apps that are not built in.
- The page polls every 30 s even when hidden. It could pause while `useAppInfo().active === false`.
- `assets/icon.png` is transparent; the App Store publishing guide asks for an opaque icon.

## Publishing

A Kiro Crew app lives in its own GitHub repo. To list it in the official store, open an App Store listing
request issue on `kirodotdev/KiroCrew`. The catalog is maintainer-curated, with no self-serve PR.
Bump `version` in `app.json` for every update.

## Kiro Crew App Kit reference

Public docs for building Kiro Crew apps. The repo docs are newer and more detailed than kiro.dev.

- kiro.dev: [overview](https://kiro.dev/docs/crew/apps/), [first app](https://kiro.dev/docs/crew/apps/build-first-app/),
  [manifest](https://kiro.dev/docs/crew/apps/manifest/), [SDK / API](https://kiro.dev/docs/crew/apps/sdk/),
  [publishing](https://kiro.dev/docs/crew/apps/publishing/), [page index](https://kiro.dev/llms.txt)
- Repo [`docs/app-kit/`](https://github.com/kirodotdev/KiroCrew/tree/main/docs/app-kit): `getting-started.md`,
  `manifest-reference.md`, `api-reference.md`, `publishing-guide.md`, `migration-guide.md`, `issues-guide.md`, `examples/`.
  Platform internals: [`app-kit-platform.md`](https://github.com/kirodotdev/KiroCrew/blob/main/docs/system-specs/modules/app-kit-platform.md)

Main points:

- **What an app can add:** agents, skills, MCP servers, cron and background jobs, dashboard pages,
  side-panel tabs (`contributes.panelTabs`), file-menu items, composer controls, Command Bar rows, backend processes and hooks.
- **CLI:** `kirocrew app init <name> --ui` scaffolds. `kirocrew app install <path|git-url>`, then
  `kirocrew app enable <name>` (the app must be trusted first). `kirocrew app dev <name>` turns on live reload.
- **UI SDK:** the dashboard supplies `@kirocrew/app-sdk`, `@kirocrew/app-sdk/ui`, React, lucide-react and
  `@tanstack/react-query` at runtime. Keep them external. Types: `curl -o ui/src/kirocrew-app-sdk.d.ts http://localhost:5476/vendor/kirocrew-app-sdk.d.ts`
  (set `skipLibCheck: true`).
- **Hooks:**
  - `useAppApi` only allows paths in `permissions.api` and throws on any other path.
  - `useAppEvents` subscribes to live events.
  - `useAppInfo` gives app details: `active` (on screen), `update`, `session`. Treat a missing `active` as `true`.
  - `useTheme`, `useNavigate`, `useNotify` and `useNavBadge` handle theme, navigation, toasts and the sidebar badge.
  - `useAppNotifications` reads the app's own bell notifications.
  - `useChatLauncher` opens or creates chats.
- **Host feature checks:** read `APP_SDK_LEVEL` through `import * as sdk`. A named import of something the host lacks breaks the whole bundle.
- **Backend proxy:** the gateway forwards `/apps/<name>/api/*` and signs each request with
  `HMAC-SHA256(ts:METHOD:/api/path[?query]:sha256(body))`, keyed with the app secret. Timestamps must be within ±60 s.
  Check it with `verify_proxy_request()` from `kiro_crew.apps.proxy_auth`.
  Hooks that run inside the gateway also get `ctx.scrub.outbound`, `ctx.audit.record` and `ctx.cron.*`.
- **Permissions:** only `permissions.api` is enforced. `events`, `mcpTools`, `storage`, `cron` and `network` are advisory.
- **Install copy:** symlinks that point outside the app are dropped. `node_modules`, `.git`, `.venv` and `__pycache__`
  are excluded, so `ui/dist/` must be committed.
- **Python client:** `kirocrew-client` is not on PyPI. Install it from a KiroCrew checkout (`packages/kirocrew-client-py`).
- **Places where the docs disagree (check before relying on them):**
  - Publishing: kiro.dev says to open a PR to `src/kiro_crew/apps/app-registry.json`. The repo docs say the official
    registry is `kirodotdev/KiroCrewApps`. The Publishing section above says to open an issue.
  - Proxy header: kiro.dev names it `X-Crew-Proxy`, which is wrong. The gateway's `proxy_auth.py` uses `X-KiroCrew-Proxy`, as this app does.
  - Store icon: kiro.dev asks for a PNG of at least 256×256 with transparency. The scaffold creates an opaque 512×512 placeholder.
