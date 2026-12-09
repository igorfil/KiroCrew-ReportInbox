# Minimal, functional Settings

## Goal
Make Settings a concise place to manage report sources, workspace discovery, automatic archiving, and browser desktop notifications. Remove passive or repetitive information without removing useful actions or changing how reports are collected, synced, archived, or notified.

## Approved design

**Wireframe**
```text
┌──────────────────────── Settings ──────────────────────────────── [×] ┐
│ SOURCES [1]                                                          │
│ DevSpace · SSH · user@devspace                                       │
│ Synced 2 min ago                                     [Sync] [Remove] │
│                                               [+ Add source] [2]     │
│                                                                      │
│ ☑ Find reports in agent workspace folders [3]                        │
│   This computer and added SSH crews                                  │
│   ▸ Manage folders (2)                                               │
│                                                                      │
│ AUTO-ARCHIVE [4]                                                      │
│ Archive read reports older than        [Never ▾]                     │
│ ☐ Archive older reports in a series, including unread reports        │
│   Runs while Report Inbox is open. Manually unarchived reports stay.  │
│                                                                      │
│ DESKTOP NOTIFICATIONS [5]                                            │
│ Notify me about new reports while this page is open.       [Turn on] │
└──────────────────────────────────────────────────────────────────────┘
```

**Notes**

| Decision | Row or control | Reason |
|---|---|---|
| **Remove** | Local artifacts row, count and “Always on” pill | Informational only; there is no decision to make. Local artifacts remain available. |
| **Keep** | Added source name, type, location and last sync | Identifies each connection and whether it is current. |
| **Keep** | Per-source **Sync** and **Remove** | Sync targets one source; the header sync targets all and is inaccessible while the modal is open. Remove retains its confirmation. |
| **Keep** | Source error, last good sync and expandable details | Needed to diagnose a failure; retry remains available. Changing a saved address still requires removing and adding the source again. |
| **Change** | Workspace-folder master checkbox | A real choice: include or exclude automatically discovered local and SSH workspace reports. Give the checkbox a descriptive label rather than “On.” |
| **Change** | Individual workspace folders | Keep each folder’s identity, path and Turn off/on action under **Manage folders**; remove the redundant “Auto” pill and report counts. |
| **Keep** | Workspace discovery errors | They explain why expected folders may be missing. |
| **Change** | Add-source form | Hide it until **Add source** is selected; retain SSH crew, Folder and URL feed, all current fields and their optional settings. |
| **Change** | Form help | Keep actionable requirements close to the relevant fields: SSH host-key trust, automatic artifact-folder discovery, folder behavior and HTTPS requirements. Remove the script reference. |
| **Keep** | Read-report auto-archive | It saves repeated cleanup; clarify that age is based on the report date and the inbox must be open. |
| **Keep** | Archive older series reports | A separate choice that can archive unread reports; make that consequence explicit. |
| **Change** | Desktop notifications | This is separate from the backend-powered sidebar badge: it uses browser permission and works while the page is open. Keep **Turn on**; when granted or blocked, explain that browser site permissions control it. Hide if unsupported. |

Use the existing modal’s card surface and 12 px corners; section labels remain 11 px muted uppercase, with 14 px body text and existing bordered buttons. No backend preferences or APIs change.

**States**

Add source expanded:
```text
┌─ Add source ─────────────────────────────────────────────── [Cancel] ┐
│ [SSH crew] [Folder] [URL feed]                                      │
│ Name                 Host                    Artifact folder         │
│ [DevSpace          ] [user@devspace       ] [Optional             ] │
│ Leave the folder empty to detect it. Trust the SSH host key first:  │
│ ssh user@devspace true                                 [Add source] │
└─────────────────────────────────────────────────────────────────────┘
```
Folder and URL selections show their existing fields and relevant help. Closing the form preserves unsent entries while the modal remains open.

Folder management expanded:
```text
▾ Manage folders (2)
  Researcher · This computer · ~/workspace-research/reports [Turn off]
  Writer · DevSpace · ~/workspace-writer/reports            [Turn on]
```
When discovery is off, the individual list is hidden; its saved choices return when discovery is turned back on.

Source error:
```text
DevSpace · SSH · user@devspace
Could not connect. Check the SSH connection. Last synced 2 days ago.
▸ Details                                                [Sync] [Remove]
```

No added sources: **“No added sources yet.”** remains next to **Add source**. While loading or syncing, retain the existing progress indicators. Notification states show **Turn on**, **On — manage in browser site permissions**, or **Blocked — allow in browser site permissions**, as applicable.

**Why:** The modal leads with actions and troubleshooting, while retaining the controls that change what the inbox collects or does.

Confirm the layout, or tell me what to change.

## Visual language

- Use the dashboard palette: `--card` for surfaces, `--bg` for input backgrounds, `--text` for primary text and icons, `--muted` for secondary text, `--border` for borders, `--danger` for errors and destructive text, and `--accent` for focus and primary actions, with accent fallback `#4f46e5`.
- Preview light values: background `#f6f7f9`, card `#ffffff`, text `#17202a`, muted `#667085`, border `#e4e7ec`, accent `#4f46e5`, danger `#b42318`. Preview dark values: background `#111418`, card `#191d23`, text `#edf0f4`, muted `#98a2b3`, border `#2b313a`, accent `#a5b4fc`, danger `#fda29b`.
- Use the dashboard body font at 14 px, normal weight, normal case, normal letter spacing and 1.5 line height. Section headings use `--muted`, 11 px, weight 600, uppercase, 0.06 em letter spacing. Secondary descriptions and statuses use `--muted`, 12 px, normal weight and normal letter spacing; errors use `--danger` instead. Form field labels use `--muted`, 12 px; values use `--text`, 14 px.
- Preserve the modal's 1 px `--border` border, 12 px radius and `--card` surface, with a shadow in `--text` at 18% opacity, 8 px downward offset and 30 px blur. Its backdrop is black at 35% opacity. Do not add gradients or glows. No new animation; retain existing sync-spinner motion.
- Standard buttons use `--card`, `--text`, 1 px `--border` border, 8 px radius and 7 px vertical by 11 px horizontal padding. Primary add uses `--accent` surface and border with `--bg` text. Remove uses `--danger` text. Hover changes the border to `--accent`; keyboard focus shows a 2 px accent outline offset by 2 px. Disabled controls use 60% opacity. Checkboxes and selects retain the existing dashboard appearance and focus treatment.

## Items

### 1. Modal structure and section order

- Layout: Keep the existing centered modal, 760 px maximum width, 85% maximum app-area height, fixed 56 px title bar, 16 px body padding, and independent vertical body scrolling. Keep the title **Settings** at left and close control at right. Inside, order **Sources**, **Auto-archive**, then **Desktop notifications**, with 16 px between sections. Do not add an outer card or border around the body.
- Appearance: Use the visual language above; retain 1 px `--border` separators between source rows. Each section heading has 16 px top spacing and 2 px below; the first heading has no top spacing. No motion is added when disclosures open or close.
- Behavior: Preserve existing modal focus, Escape and close behavior and the **View sources** entry point. All controls remain within the existing scrollable body. On narrow modal widths, wrap rows and stack form fields; do not clip or require horizontal scrolling.
- Acceptance criteria: Opening Settings leaves reports in place. Scrolling reaches every control while the title and close button remain visible. Sections appear in the approved order, and the existing local artifacts row, its count and its **Always on** pill do not appear.

### 2. Added sources and source feedback

- Layout: Under **Sources**, display one row per added source, with name, type and host, folder or feed address left-aligned; place the latest status below in 12 px text. Align **Sync** and **Remove** to the right with an 8 px gap; wrap them beneath the source when the row is too narrow. Rows have 10 px vertical padding and a 1 px bottom separator. Place **+ Add source** right-aligned below the list, 10 px from the preceding row.
- Appearance: Source names use 14 px `--text`, weight 600; type, location and successful status use 12 px `--muted`. Failure text uses 12 px `--danger`; its expandable **Details** label is muted, with raw details in an 11 px text block on `--bg`, padded 6 px vertically and 8 px horizontally with 6 px corners. Do not display report counts or decorative pills. Wrap long names, addresses and error details rather than truncating them.
- States: Show **Not synced yet** before the first completed sync; show the existing relative last-sync time on success. While a source syncs, show the existing 11 px accent spinner and **Syncing…**; disable the corresponding **Sync** when that source or a global remote sync is running. On failure, retain the existing plain-language error, last successful sync time if available, and expandable raw details. If no successful sync exists, do not imply one. When there are no added sources, show **No added sources yet.** in muted text beside the add action. During initial loading, retain the existing loading feedback rather than claiming there are no sources.
- Behavior: **Sync** targets only its row's source. **Remove** retains the current confirmation and the current effect on the source and its reports. The error-details disclosure opens and closes without affecting the source. Do not introduce source editing: changing a saved address still requires remove and re-add. The local crew's built-in artifacts continue to appear in the inbox even though their informational settings row is removed.
- Acceptance criteria: Users can identify, sync and remove every added source. A failed source displays actionable error text, optional last-good sync and expandable details. Removing the passive row does not disable or hide local artifacts from the inbox.

### 3. Add-source disclosure and form

- Layout: **+ Add source** opens an inline form immediately below the source list and above workspace discovery; the closed state shows no fields. In the open state, show **Add source** at left and **Cancel** at right, followed by the **SSH crew**, **Folder**, **URL feed** segmented selector. Use a 10 px gap between form fields and 14 px spacing above the form. Keep fields in the existing horizontal arrangement when they fit; stack to one column when the modal body is 680 px or narrower. Put each short, relevant help message immediately below its related field or group. Place the primary **Add source** submission after the fields.
- Appearance: The expanded form sits on `--card` without a second card border. Selector has a 1 px `--border` border, 9 px corners and 3 px padding; its selected option uses `--bg` and `--text`, unselected options use `--muted`. Inputs have `--bg` fill, 1 px `--border` border, 8 px corners and 8 px vertical by 10 px horizontal padding. Labels are 12 px muted; values are 14 px primary text. Help uses 12 px muted text and wraps fully.
- Fields and help: Retain required **Name** for all types. SSH crew retains required **Host** and optional **Artifact folder**; explain that the folder is found automatically if empty and that the SSH host key must already be trusted, including the existing example command. Folder retains required **Folder** and optional **SSH host**; explain that it reads HTML files directly in the folder, not subfolders or the index file, and leaves files unchanged; show the host-key instruction when a host is entered. URL feed retains required **Feed URL** and optional **Bearer token**; state that HTTPS is required except for localhost. Remove the script reference without removing the feed option.
- States: Initially closed. **Cancel** closes the form without clearing unsent entries while the modal stays open; reopening restores them. Switching type preserves the existing field behavior. During submission, show **Adding…** and disable the submit action as before. A failed submission keeps entered values and shows the existing dismissible modal error. A successful addition retains existing form clearing, feedback and sync behavior.
- Behavior: The three source types and their required and optional fields retain their existing meaning and validation. Expose the disclosure's open or closed state; move focus appropriately when it opens or closes so no focused control disappears without a usable destination.
- Acceptance criteria: A user can add each of the three source types, including optional fields. The form is hidden on initial open, can be reopened after cancel without losing typed data, and keeps actionable connection help visible near the relevant inputs.

### 4. Workspace discovery

- Layout: Place the discovery checkbox below the add-source area with 16 px top spacing. Label it **Find reports in agent workspace folders**, followed below by **This computer and added SSH crews** in 12 px muted text, indented to align with the label. When enabled, place **Manage folders (N)** immediately below, left-aligned with the helper; N is the total number of detected folders, including individually disabled ones.
- Appearance: Keep checkbox and disclosure in `--text` on `--card`; use a small disclosure chevron and an accent focus outline. Expanded folder rows are indented 18 px with a 2 px `--border` left rule and 10 px vertical padding. Each shows agent name in 14 px weight 600, and computer or crew plus full path in 12 px muted text. Place **Turn off** or **Turn on** at right, wrapping below if needed. Disabled folders retain the existing 60% dimmed name and path; their button remains enabled. Remove the **Auto** pill and folder report counts.
- States: The master checkbox reflects the saved discovery preference. With discovery off, hide the disclosure and folder list without changing individual folder choices. With discovery on and no detected folders, show **No workspace report folders found yet.** instead of an empty list. With folders, the disclosure is initially collapsed; expanding it reveals enabled and disabled rows. Show any workspace-discovery error beside the master control even if the list is collapsed; do not hide existing error feedback.
- Behavior: Toggling discovery retains the existing save and refresh behavior for local and added SSH workspace folders. Each folder action retains the existing individual preference and refresh; it changes only that folder and is reversible. Switching discovery back on restores the saved per-folder choices.
- Acceptance criteria: Users can stop all automatic workspace collection or turn an individual detected folder off and on. Disabled folders remain identifiable and reversible. Errors and the empty state explain missing folders, and no decorative pill or report count is shown.

### 5. Auto-archive

- Layout: Under **Auto-archive**, show **Archive read reports older than** and its select on one line when space permits. Show the older-series checkbox on the next line and the explanatory helper below. Use 8 px gaps between controls and 12 px before the helper.
- Appearance: Labels and checkbox text are 14 px `--text`; helper is 12 px `--muted`. The select retains `--card` fill, 1 px `--border` border, 8 px radius, and 7 px vertical by 10 px horizontal padding. Wrap the checkbox label without clipping.
- States and behavior: Preserve the independent saved choices: **Never**, **After 1 day**, **After 3 days**, **After 7 days**, and **After 30 days**, and the checkbox **Archive older reports in a series, including unread reports**. The age is measured from the report date, not from when it was read. Keep the explanatory text **Runs while Report Inbox is open. Manually unarchived reports stay.**; retain the existing browser-local protection for manually unarchived reports and existing save errors. Changing either control takes effect without a separate save button.
- Acceptance criteria: Each age option remains selectable and the series checkbox works independently of the age choice. The on-screen wording makes clear that older unread series reports can be archived and that automatic archiving runs while the inbox is open.

### 6. Desktop notifications

- Layout: Place this section last. Show **Notify me about new reports while this page is open.** on the left and **Turn on** on the right when permission is undecided. Wrap status or button beneath the text when space is limited.
- Appearance: Use the 11 px muted section label, 14 px primary explanatory text and 12 px muted permission status. **Turn on** uses the standard bordered button. No status badge or decorative switch.
- States and behavior: When browser permission is undecided, **Turn on** requests the existing browser permission. When granted, replace the action with **On — manage in browser site permissions**; when denied, show **Blocked — allow in browser site permissions**. When the browser notification API is unsupported, omit this section. Do not imply an in-app off switch exists or change existing browser permissions. The desktop notification behavior is separate from the backend-powered dashboard bell and sidebar badge and continues only while the page is running.
- Acceptance criteria: Permission can be requested when available; granted and blocked states give the correct browser-settings guidance. The backend notification badge remains unchanged and existing browser notifications are not silently disabled.

## Out of scope

Backend behavior, API or preference changes; edits to the report list, Hidden view, header or dashboard notifications; source editing; new source types; changing the Settings modal's opening, closing or focus model.
