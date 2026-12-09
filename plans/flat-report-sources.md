# Flat report sources

## Goal
Show every searched location as a removable source in one flat list. Users can add or restore a place by choosing its crew and location, while the inbox and unread badge reflect the same active sources. Keep the rest of Settings unchanged.

## Approved design

**Wireframe**
```text
┌──────────────────────── Settings ─────────────────────────────── [×] ┐
│ SOURCES                                               [+ Add source] │
│                                                                      │
│ This crew · Artifacts                                       [Remove] │
│ This crew · Researcher workspace                             [Remove] │
│ ~/workspace-researcher/reports                                       │
│ DevSpace · Artifacts                              [Sync crew] [Remove]│
│ Synced 2 min ago                                                     │
│ DevSpace · Writer workspace                       [Sync crew] [Remove]│
│ workspace-writer/reports                                             │
│ This crew · Custom folder: ~/reports                [Sync] [Remove]  │
│                                                                      │
│ AUTO-ARCHIVE                                                         │
│ Archive read reports older than                         [Never ▾]    │
│ ☐ Archive older reports in a series, including unread reports        │
│                                                                      │
│ DESKTOP NOTIFICATIONS                                                │
│ Notify me about new reports while this page is open.      [Turn on]  │
└──────────────────────────────────────────────────────────────────────┘
```

**Notes**
1. One flat list labels every place with its crew. Local artifacts, remote artifacts and discovered workspace folders appear as separate removable rows.
2. Removing one place stops showing its reports but does not delete the originals. **Add source** offers removed defaults for the selected crew so they can be restored.
3. Newly discovered workspace folders appear automatically. The master discovery toggle and **Manage folders** disclosure disappear; existing disabled-folder choices remain respected.
4. **Add source** asks for a crew first: **This crew**, an existing SSH crew, **New SSH crew**, or **URL feed**. It then offers artifacts, a detected workspace folder, or a custom folder as applicable. SSH host-key and feed-URL guidance remains.
5. An SSH crew remains available even if all its places are removed. The crew selector also offers **Remove crew**, with confirmation that all its places will be removed from the inbox.
6. Remote workspace and artifact rows share their crew’s sync status; **Sync crew** retries that crew. Errors and **Details** appear alongside the affected rows. Auto-archive and desktop notifications remain unchanged.

**States**

Add or restore a place:
```text
┌─ Add source ───────────────────────────────────────────── [Cancel] ┐
│ Crew       [This crew ▾]                                          │
│ Where      [Artifacts — removed ▾]                                 │
│                                                    [Add source]   │
└───────────────────────────────────────────────────────────────────┘
```

Failed sync:
```text
DevSpace · Artifacts
Could not connect. Last synced 2 days ago.     [Sync crew] [Remove]
▸ Details
```

No sources:
```text
No sources yet.                              [+ Add source]
```

While loading, show the existing loading indicator rather than an empty list. While syncing, retain the existing spinner and disable repeat sync.

**Why:** Every searched location becomes visible and individually removable, while restoring defaults stays straightforward.

Confirm the layout, or tell me what to change.

## Visual language

- Use the dashboard palette: `--card` for the modal surface, `--bg` for input backgrounds, `--text` for primary text and icons, `--muted` for secondary text, `--border` for borders, `--danger` for errors and destructive text, and `--accent` for focus and primary actions, with accent fallback `#4f46e5`.
- Preview light values: background `#f6f7f9`, card `#ffffff`, text `#17202a`, muted `#667085`, border `#e4e7ec`, accent `#4f46e5`, danger `#b42318`. Preview dark values: background `#111418`, card `#191d23`, text `#edf0f4`, muted `#98a2b3`, border `#2b313a`, accent `#a5b4fc`, danger `#fda29b`.
- Use the dashboard body font, 14 px, normal weight, normal case, normal letter spacing and 1.5 line height. Source names are 14 px, weight 600, `--text`. Locations, timestamps and helper text are 12 px, normal weight, `--muted`; errors use `--danger`. Section labels are 11 px, weight 600, uppercase, 0.06 em letter spacing, `--muted`.
- Keep the existing modal: `--card` surface, 1 px `--border` border, 12 px corners, and shadow in `--text` at 18% opacity with 8 px downward offset and 30 px blur. The backdrop is black at 35% opacity. No new gradient, glow or animation.
- Standard buttons have `--card` surface, `--text`, 1 px `--border` border, 8 px corners and 7 px vertical by 11 px horizontal padding. Destructive text uses `--danger`; the primary add button uses `--accent` background and border with `--bg` text. Hover changes the border to the accent. Keyboard focus has a 2 px accent outline offset by 2 px. Disabled buttons are 60% opaque.

## Items

### 1. Modal and source list

- Layout: Keep the existing centered modal, 760 px maximum width, 85% maximum app-area height, 56 px fixed title bar, 16 px body padding and vertical body scrolling. Place **Sources** at the top, with **+ Add source** right-aligned on the same line. Follow with one flat list, then the unchanged auto-archive and desktop-notification sections. Maintain 16 px between sections.
- Appearance: Use 10 px vertical padding per source row, 1 px `--border` row separators and 8 px gaps between right-aligned actions. Show a bold **crew · place** line and, where useful, a 12 px muted path or status line beneath. Wrap long names, paths, addresses and action buttons without clipping. Use the existing bordered buttons; do not add cards, badges or nested groups.
- Data display: Order local crew places first, followed by SSH crews in their existing order, then URL feeds; within a crew show artifacts, discovered workspace folders, then custom folders. Each active location appears once. A URL feed is labeled **URL feed · name**, with its address beneath. Local artifacts are **This crew · Artifacts**; workspaces use their agent name and full path. Distinguish custom folders from workspace folders.
- States: Show existing loading feedback until active sources and preferences are known; do not show a false empty list on failure. When all places are removed, show **No sources yet.** beside **+ Add source**. Existing error feedback remains available inside the modal. Buttons show the standard hover, focus and disabled appearances. No selected row or loading skeleton is added.
- Behavior: Remove the separate workspace master control and folder-management disclosure. The local artifact library, each detected local workspace folder, each SSH crew's artifacts, each detected remote workspace folder, custom folders and URL feeds appear as separate entries when active. Artifact libraries remain entries even if currently empty; show discovered workspace folders even when they contain no reports.
- Acceptance criteria: Every active searched location has one visible row and a **Remove** action. No hidden source continues supplying reports. Auto-archive and desktop notifications retain their current position, text, values and behavior.

### 2. Remove and restore individual places

- Layout and appearance: Put **Remove** at the right of every source row, using danger-colored text on the standard button surface. When removing a custom folder or URL feed, retain the existing removal confirmation. For built-in artifacts and detected workspaces, use a confirmation that names the crew and place and says **Reports from this place will disappear from the inbox. The original reports will not be deleted.** Offer **Cancel** and **Remove**.
- Behavior: Removing local artifacts excludes their reports from the inbox without deleting them. Removing an SSH crew's artifact place stops that artifact library independently of its workspace and custom-folder places; the crew itself remains available. Removing a detected workspace excludes only that folder. Removing a custom folder or URL feed keeps the existing source-removal behavior and never deletes original reports. A removed default is offered as **Artifacts — removed** or **[workspace name] — removed** under its crew in the add flow; selecting it and choosing **Add source** restores it.
- States: During a pending change, disable the affected row's action and retain the row until the outcome is known. On failure, keep the row and show the existing dismissible error; do not suggest the place was removed. On success, remove the row and update reports without requiring a page reload. When a restored default is temporarily unavailable, keep its selection and show an actionable error rather than claiming it is active.
- Persistence and consistency: Each default's active or removed state survives refresh and restart independently. Removing local artifacts also removes their contribution to unread counts, desktop notifications and dashboard notification badges; restoring them makes eligible reports visible again. Removing SSH artifacts must not remove or interrupt that crew's workspace or custom-folder reports. Exclude removed places even if an old synced copy is retained after an error or a sync was already in progress. A successful restore resumes the same place without changing saved read, archive, hide or deletion marks.
- Acceptance criteria: Remove and restore local artifacts, one local workspace, one remote artifact library and one remote workspace independently; after restart the list, report contents and unread badge all reflect each choice. No removed source returns because of a delayed sync or retained last-good copy. Originals are never deleted by removing a place.

### 3. Workspace discovery and existing choices

- Layout and appearance: Newly found workspace folders join the same flat list under their crew, without an **Auto** pill or a nested disclosure. Show the workspace name and full path, wrapping rather than truncating.
- Behavior: Discover workspace folders automatically on this crew and configured SSH crews. New, previously unseen folders become active by default. An individually removed folder remains removed when rediscovered and is offered for restoration in the add flow. Maintain a list of known remote folders independently of whether they currently contain an indexed report, so empty or removed places can still be shown or restored.
- Existing installations: Preserve previously disabled individual workspace folders. If the earlier global discovery choice was off, do not silently start showing its already existing folders: discover them as removed choices first; after that initial discovery for each crew succeeds, subsequently new folders may appear automatically. If a crew is offline, defer its initial discovery until it can be reached rather than treating unknown folders as enabled. Preserve enabled folders when the earlier global choice was on.
- States: Show discovery or connection errors where the affected crew's active rows can be seen, retaining any last-known folder rows. If discovery is pending, keep the existing progress indicator; do not interpret an incomplete discovery as proof that a folder was removed.
- Acceptance criteria: A newly detected folder appears automatically; a user-removed folder does not reappear after sync or restart. Existing disabled choices remain disabled after the change, including when a crew was temporarily unreachable. A detected empty folder can be removed and restored.

### 4. Add source and crew management

- Layout: Open an inline form immediately below the source heading and above the list. Show **Add source** and **Cancel** on its first line; then **Crew**, **Where** and the applicable fields. Use 10 px gaps. Stack fields into one column when the modal body is 680 px or narrower. The initial crew is **This crew**. Preserve entered values if the user cancels and reopens the form while the modal remains open.
- Appearance: Form labels are 12 px `--muted`, field values 14 px `--text`; inputs and selects have `--bg` fill, 1 px `--border` border, 8 px corners and 8 px vertical by 10 px horizontal padding. Help text is 12 px `--muted`. **Add source** is the existing primary button; **Cancel** is a standard button. Focus and disabled states use the visual language above.
- Crew choices: Offer **This crew**, each configured SSH crew, **New SSH crew**, and **URL feed**. Existing crews remain selectable even when none of their places is active. Selecting an existing SSH crew also exposes **Remove crew**. A new SSH crew requires a name and host and shows the existing instruction to trust its host key first.
- Where choices: For a crew, show inactive **Artifacts**, known removed workspace folders, and **Custom folder**. Mark already active default places as **Already added** and prevent duplicate submission. For a new SSH crew, preselect **Artifacts**, with its existing optional artifact-folder override; choosing a custom folder instead does not silently add an artifact row. Discover workspace folders for the new crew automatically. For a custom folder, retain the name and folder fields, applicable path validation, and the explanation that only HTML files directly in the folder are read and originals are unchanged. For **URL feed**, show the existing name, URL and optional token fields, with **HTTPS only, except on localhost**; no crew location selector is shown.
- Whole crew removal: **Remove crew** is separate from removing a place. Confirm with the crew name and **All places on this crew will be removed from the inbox. Original reports will not be deleted.** Offer **Cancel** and **Remove crew**. On confirmation, remove the crew and all its artifact, workspace and custom-folder entries. Local places and URL feeds remain. If the removal fails, retain the crew and its rows and show the error.
- States: The form starts closed. Show **Adding…** and disable repeat submission while saving. Keep inputs on failure and show the existing dismissible error. On successful addition or restoration, close the form, update the list and show the existing confirmation; preserve the current successful-form reset. Expose open and closed disclosure state and return focus to a visible control after cancel or success.
- Acceptance criteria: A user can restore each removed default, add a custom folder to this crew or an existing SSH crew, register a new SSH crew and add a URL feed. Selecting an active default cannot create a duplicate. Removing one place leaves its crew and other places intact; removing a crew removes all and only its places.

### 5. Sync and error feedback

- Layout: Right-align **Sync crew** and **Remove** on SSH artifact and workspace rows, with 8 px gap; repeat the same crew status beneath each relevant active row. Custom folder and URL feed rows retain their own **Sync** and **Remove** actions. The local artifacts row needs no separate sync action; its existing page refresh still applies.
- Appearance: Normal status is 12 px `--muted`. In progress, show the existing 11 px spinner and **Syncing…** in the accent. Errors use 12 px `--danger`; **Details** is muted and expands raw error text in an 11 px block on `--bg`, with 6 px vertical by 8 px horizontal padding and 6 px corners. Wrap full error text and paths.
- Behavior: **Sync crew** retries the selected SSH crew, including its active artifact and workspace places, and does not enable a removed place. Custom-folder and URL-feed **Sync** retain their source-specific behavior. Keep a last-good sync timestamp and expandable error details when available; never imply a first sync has succeeded. Errors must remain visible even if that crew's artifact place was removed but a workspace place remains active.
- States: Disable repeat sync while the relevant crew or source is syncing. Show **Not synced yet** before an initial successful sync and retain last-known source rows on a failed refresh. When only part of a crew succeeds, identify the affected place and do not hide unrelated successful reports.
- Acceptance criteria: A connection failure remains diagnosable and retryable from an active place. Syncing one SSH crew does not re-enable its removed artifact library or folders. Custom source sync remains independent.

### 6. Notification and report consistency

- Behavior: Changing source availability updates the visible inbox, its unread count, browser desktop notifications and the dashboard's unread-notification badge from the same set of active places. Stop issuing notifications for removed places, and clear their existing unread-notification contributions. Preserve reports from all other places and retain independent duplicate handling when an active workspace report matches a removed artifact.
- States: While an availability change is being saved, show pending feedback rather than a misleading success. Failed saves leave the previous source and badge state in effect. A remote sync failure keeps last-good reports for still-active places, but never revives reports from removed places.
- Acceptance criteria: With local artifacts removed and an independently active workspace present, only the workspace contributes to the inbox and badge. Restoring artifacts makes eligible artifacts contribute again. The same check succeeds for removed SSH artifacts while the crew's workspace stays active, including after a failed remote sync and restart.

## Out of scope

Changes to auto-archive and desktop-notification settings, report layouts, filter and hide rules, source-content deletion semantics, new dashboard routes, and unrelated page design.
