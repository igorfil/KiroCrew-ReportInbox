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
| `ui/dist/index.mjs` | Built bundle the dashboard loads. **Committed** — the store installs it without building. |
| `ui/preview/` | Standalone preview with a mock SDK and sample data. Not shipped. |
| `skills/publish-report/SKILL.md` | Tells agents how to publish a report. |
| `agents/report-publisher.json` | Agent that writes and publishes reports. |
| `scripts/publish_feed.py` | Legacy helper for HTTPS JSON feeds. See "Remote sources". |
| `agents/sample-agent.json`, `skills/sample-skill/` | Scaffold leftovers, not referenced by `app.json`. Safe to delete. |

## How reports flow

### Local crew
1. An agent calls `artifact_save` with `kind="html"` and tags `["report-inbox", "agent:<name>"]`.
2. The page lists them via `GET /api/artifacts?tag=report-inbox&kind=html&snippet=1`.
3. The body is fetched on open via `GET /api/artifacts/<slug>`.

### Remote crews
Apps cannot read another crew's artifact library through Kiro Crew. Each remote crew is a
separate gateway, and app installs do not sync between crews. So the backend pulls remote reports itself.
Two source types exist in `config.json`:

- **SSH source** (`host`, optional `path`) — the preferred one. The backend runs `rsync` over SSH and
  copies only `*/meta.json` and `*/current.html` from the remote artifact folder
  into `<data>/remote/<source-id>/`. It then keeps entries
  tagged `report-inbox` with `kind == "html"`. Remote agents just use `artifact_save` as usual.
  Nothing is installed on the remote.
- **Artifact folder auto-detect.** A source with an empty `path` (the default) has its folder found
  on the remote. Kiro Crew has no setting for it: it is always `<data home>/artifacts`, where the
  data home is `KIROCREW_HOME` or `~/.kiro/crew`. `KIROCREW_HOME` may be set only in the service
  definition, which a plain SSH shell never sees. So `DETECT_SCRIPT` (read-only, sent to `sh -s` on stdin)
  checks, in order: `/etc/kirocrew/kirocrew.env`, the systemd unit and its drop-ins (system, then user),
  the launchd plist `~/Library/LaunchAgents/dev.kirocrew.gateway.plist`, `$KIROCREW_HOME` in the SSH
  shell, then `~/.kiro/crew`. The first candidate whose `artifacts/` folder exists wins. The result
  is cached per host for `DETECT_TTL_SECS` (10 min) and cleared on any config change. If Kiro
  Crew's layout changes, update `DETECT_SCRIPT`. An explicit `path` skips detection.
- **URL feed** (`url`, optional `token`) — an HTTPS JSON file `{"reports":[{id,title,agent,description,created_at,updated_at,html}]}`.
  Kept for hosts without SSH. `scripts/publish_feed.py` writes this format.

Remote fetches are cached for `FEED_CACHE_SECS` (15 s). A refresh runs in a background thread,
one at a time. `/remote-reports` waits up to `REMOTE_WAIT_SECS` (20 s, under the gateway's 30 s
proxy timeout) and then returns the last cached result, so a slow SSH sync shows up on a later poll.
The page polls everything every 30 s, and local reports never wait for remote ones.
One failing source never hides the others. Errors come back in `errors[]` and show under **Sources**.

## Backend API

All routes sit behind the gateway proxy at `/apps/report-inbox/api/*`. They arrive as `/api/*`
and the backend strips that prefix.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Unsigned liveness probe. Must stay unauthenticated and cheap. |
| GET | `/state` | `{read, archived, deleted}` report keys. |
| POST | `/state` | `{action, key}`; actions: `read`, `unread`, `archive`, `unarchive`, `delete`, `restore`, `forget`, `set`. |
| GET | `/config` | Sources, with tokens redacted to `has_token`. |
| POST | `/config` | `add_ssh_feed` {name, host, path? (empty = auto-detect)}, `add_feed` {name, url, token?}, `remove_feed` {id}. |
| GET | `/remote-reports` | `{reports, errors}` merged from all remote sources. |

Report keys: local = artifact slug, remote = `remote:<source-id>:<id>`.

State and config live in the app data dir (`KIROCREW_APP_DATA_DIR`, else
`~/.kiro/crew/apps/report-inbox/data`). Files are written atomically and owner-only (`0600`).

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
- SSH: host is validated by `SSH_HOST_RE` (no leading `-`, no option injection). Path by
  `REMOTE_PATH_RE` (no `..`). `rsync` runs as an argv list with `--` before operands, never through a shell.
- SSH uses `BatchMode=yes` and `StrictHostKeyChecking=yes`. The host key must already be in
  `~/.ssh/known_hosts`. Do not switch to `accept-new` or `no` to fix a first connection. Have
  the user run `ssh <host> true` once instead.
- URL feeds: https only (http allowed for loopback), no credentials in the URL, redirects only
  to the same origin (`_SameHostRedirect`), size caps on feed (8 MB) and per-report HTML (2 MB).
- Do not put secrets in code or logs. Feed tokens are stored in the `0600` config file and never returned to the UI.

## Build, test, run

```bash
# UI bundle (commit ui/dist/index.mjs after)
cd ui && npm install --legacy-peer-deps && npm run build

# Backend syntax
python3 -m py_compile backend/server.py scripts/publish_feed.py

# Preview with sample data (no install needed)
cd ui && npx vite build --config preview/vite.config.ts
python3 -m http.server 5180 --bind 127.0.0.1 --directory ui/preview/dist
```

`@kirocrew/app-sdk` is **not on npm**. The dashboard provides it at runtime, along with React and
lucide-react. Keep them external in `vite.config.ts`, and use `--legacy-peer-deps` to install.
`ui/preview/mock-sdk.ts` stands in for it in the preview. When you change an API call in
`App.tsx`, update the mock too.

Backend test: `backend/server.py` can be imported and driven with a signed request. Sign it as
`HMAC_SHA256(secret, "<ts>:<METHOD>:<path>:<sha256(body)>")` and send it in `X-KiroCrew-Proxy: <ts>:<sig>`,
with `KIROCREW_PROXY_SECRET` set. Point `KIROCREW_APP_DATA_DIR` at a temp dir so tests never touch real data.

## Install

The CLI install from an agent shell is refused by the gateway ("could not verify this process as
the local owner"). Install it yourself: **Apps → Discover → Manage app sources** → add this folder,
or run `kirocrew app install <path>` then `kirocrew app enable report-inbox` in your own terminal.
The first enable asks you to trust the app.

Install it only on the crew where you read reports. Remote crews need nothing installed.

## Known gaps / TODO

- The **Sources** UI only has the URL-feed form. It needs a form for SSH sources (name, host, path),
  posting `add_ssh_feed`. The backend already supports it.
- The SSH pull has not succeeded end to end yet. It stopped on host-key verification for the DevSpace host.
- README still describes the URL-feed path as the main one. Update it to lead with SSH.
- `remote` cache dir is never pruned when a source is removed.
- Replace the placeholder `assets/icon.png` and add screenshots before listing in the App Store.

## Publishing

A Kiro Crew app lives in its own GitHub repo. To list it in the official store, open an App Store listing
request issue on `kirodotdev/KiroCrew`. The catalog is maintainer-curated, with no self-serve PR.
Bump `version` in `app.json` for every update.
