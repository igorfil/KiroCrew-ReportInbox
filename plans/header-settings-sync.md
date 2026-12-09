# Header settings and sync controls

## Goal
Make the header's broader configuration panel discoverable as Settings and reduce the sync control to a compact icon, while preserving source-error visibility and sync feedback.

## Approved design

**Wireframe**
```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Report Inbox                               ┌──────────────┐ ┌─────────────┐ ┌───┐ │
│ 24 reports · Updated 2 min ago             │ Cards Digest │ │ ⚙ Settings ❶ │ │ ⟳ │ │
│                                            └──────────────┘ └─────────────┘ └─[2]┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Notes**
1. A 16 px gear precedes **Settings**. The existing red error-count badge remains inline after the label. Its accessible name is “Settings” or, for example, “Settings, 1 source with errors.” It opens the same panel.
2. A 16 px circular-arrows icon replaces the button text. Its tooltip and accessible name are **“Sync now”** when remote feeds exist and **“Refresh”** otherwise. The button retains the existing bordered surface and hover treatment.

The panel’s **Built in**, **Added by you**, and **Add a source** headings stay unchanged. The error banner’s **View sources** link also stays: it points to the source details within Settings. The standalone preview will need the icon library available locally.

**States**

Syncing, with the same button width:
```text
┌──────────────┐ ┌─────────────┐ ┌───┐
│ Cards Digest │ │ ⚙ Settings ❶ │ │ ◌ │
└──────────────┘ └─────────────┘ └───┘
                                  Syncing…
```

The spinner replaces the arrows; the disabled button is dimmed to 60% opacity and cannot be clicked again. Its tooltip and accessible name say **“Syncing…”**, and the change is announced without moving focus. The existing source-error badge and banner remain visible when applicable. Empty and error states elsewhere on the page do not change.

**Why:** The gear makes the broader settings panel easier to recognize, while the compact refresh control preserves its action and feedback.

Confirm the layout, or tell me what to change.

## Visual language

- Use the dashboard's theme colors: background `--bg`, button surface `--card`, text and icons `--text`, secondary text `--muted`, borders `--border`, error badge `--danger`, and focus and hover accent `--accent`, falling back to `#4f46e5` for the accent.
- In the standalone preview, light theme values are background `#f6f7f9`, card `#ffffff`, text `#17202a`, muted `#667085`, border `#e4e7ec`, accent `#4f46e5`, and danger `#b42318`. Dark theme values are background `#111418`, card `#191d23`, text `#edf0f4`, muted `#98a2b3`, border `#2b313a`, accent `#a5b4fc`, and danger `#fda29b`.
- Header action text uses the dashboard body font, 14 px, normal weight, normal case, normal letter spacing, and 1.5 line height. The badge number is 10 px, weight 700, normal letter spacing.
- Buttons have a 1 px border, 8 px corners, no shadow, and no gradient. Use 16 px outline icons with a 2 px stroke and no decorative effects.

## Items

### 1. Header and Settings button

- Layout: Keep the title and status at left and the Cards/Digest switch, Settings button, and sync button at right in that order. Keep the existing 10 px gaps between header actions and the existing header padding of 22 px top, 28 px sides, and 16 px bottom. Align action centers vertically.
- Appearance: Keep the button's `--card` surface, `--border` border and `--text` label and icon. Place the 16 px gear, **Settings** label, and conditional badge in one centered row with 7 px gaps and 7 px vertical by 11 px horizontal padding. The button expands naturally for the badge.
- Badge: Show only when at least one source has failed. Place the count after the label, not over the gear. Use `--danger` background, `--bg` number, 17 px height and minimum width, 5 px horizontal padding, and a fully rounded shape. Show the full integer without truncation.
- States: Hover changes the border to the accent. Keyboard focus shows a 2 px accent outline offset by 2 px. Pressed and open states retain the same surface and border; expose whether the panel is expanded. No loading, disabled, or empty treatment is added to this button.
- Behavior: Toggle the existing panel without changing its contents. Name the button **Settings** when there are no failed sources; otherwise include the count, for example **Settings, 1 source with errors** or **Settings, 2 sources with errors**. The badge itself is decorative to the accessible name.
- Acceptance criteria: The gear and Settings label are always visible. The exact error count appears inline when nonzero and is announced as source errors. Opening and closing the button changes the existing panel's visibility and expanded state.

### 2. Icon-only sync button

- Layout: Keep the button to the right of Settings. Make it 40 px wide and 37 px high, with the icon centered; the dimensions remain fixed when its state changes. Do not retain the previous wide text-button minimum width.
- Appearance: Use the same `--card` surface, 1 px `--border` border, 8 px radius and `--text` icon as the Settings button. The idle icon is a 16 px circular-arrows outline. No visible text appears inside the button.
- States: Hover changes the border to the accent. Keyboard focus shows a 2 px accent outline offset by 2 px. Pressed appearance is unchanged. While a manual refresh or remote sync is active, replace the arrows with the existing 11 px ring spinner, 2 px stroke, one transparent side; dim the complete button to 60% opacity, disable repeat activation, and expose the busy state. Restore the idle icon when activity ends. The spinner rotates once every 800 ms linearly; under reduced motion it rotates once every 2.4 seconds, matching the existing spinner.
- Tooltip and announcement: On hover and keyboard focus, expose **Sync now** when remote feeds exist and **Refresh** otherwise, matching the accessible name. During activity, the accessible name and hover tooltip say **Syncing…**; ensure the tooltip can still be shown when the button is disabled. Announce the transition to **Syncing…** politely without moving focus, including for local-only refreshes. Do not announce success if a sync fails; retain existing error feedback. Tooltip display must work for keyboard as well as pointer users and be dismissible with Escape.
- Behavior: Preserve the existing refresh action and its current local/remote behavior. Disable only while the existing manual-refresh or remote-refresh state is active.
- Acceptance criteria: Idle, busy, and disabled views occupy the same width. The appropriate tooltip and accessible name are available with and without remote feeds. A sync visibly spins, announces its start, and cannot be retriggered until it finishes.

### 3. Existing panel, errors, and preview

- Layout and appearance: Leave the panel's layout, its **Built in**, **Added by you**, and **Add a source** headings, source rows, settings, and the **View sources** warning link unchanged. Keep all other header controls, toolbar, report views, and screen states as they are.
- States and behavior: A source error still shows its count on Settings and the existing warning banner when the panel is closed. **View sources** still opens the same panel. No new empty or error layouts are introduced.
- Preview: The standalone preview must resolve the same gear and circular-arrows icons locally, and the installed dashboard must continue to use its provided icon set. Both views must render the same two controls.
- Acceptance criteria: Existing source and preference actions continue to work, the warning link opens the existing panel, and both the standalone preview and installed dashboard render the icons.

## Out of scope

Changes to panel headings or content, source management, sync logic, the rest of the header, report layouts, and other page states.
