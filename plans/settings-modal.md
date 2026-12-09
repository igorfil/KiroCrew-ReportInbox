# Settings modal

## Goal
Open the existing settings content in a centered, scrollable modal rather than inserting it above the report list. Reports continue updating in place, and the user can close the modal to return to the inbox without losing its position.

## Approved design

**Wireframe**
```text
┌──────────────────── Report Inbox app page ───────────────────────────────┐
│ Report Inbox                          Cards  Digest   ⚙ Settings   ⟳     │
│ Search reports     Inbox  Unread  Archived  Hidden                      │
│   ┌──────────────────────────────────────────────────────────────────┐   │
│   │ Settings [1]                                              [×]   │   │
│   ├──────────────────────────────────────────────────────────────────┤   │
│   │ BUILT IN                                                        │   │
│   │ This crew's artifacts                              Always on    │   │
│   │ Agent workspace folders                                  On     │   │
│   │                                                                 │   │
│   │ ADDED BY YOU                                                    │   │
│   │ DevSpace · Synced 2 min ago                       Sync  Remove  │   │
│   │ Auto-archive                          Read reports: Never       │   │
│   │ Desktop notifications                                 Turn on   │   │
│   │ Add a source · SSH crew  Folder  URL feed                       │   │
│   │ Name                 Host                  Add source           │   │
│   │                                                        ↕ [2]    │   │
│   └──────────────────────────────────────────────────────────────────┘   │
│     Dimmed report list remains in its original position [3]             │
└─────────────────────────────────────────────────────────────────────────┘
```

**Notes**
1. Open **Settings** as a centered modal, up to 760 px wide and 85% of the app viewport height. Use the existing card surface, border, 12 px corners and soft shadow; add only the title and close button.
2. The existing settings content scrolls inside the modal; the title and close button stay visible. The existing source, auto-archive and notification controls remain unchanged. Artifact types and hide rules are currently in the **Hidden** view, not this panel, so they stay there.
3. The report list stays in place and continues updating behind a dimmed backdrop. Close the modal to interact with it. **View sources** opens the same modal.
4. Close with × or Escape. Focus moves to the Settings heading on open, stays within the modal, and returns to the opener on close—or to Settings if the **View sources** link no longer exists. Background report shortcuts are inactive while it is open.
5. Use the app’s own styled dialog rather than the SDK Modal: the existing shortcuts popup already uses the app’s theme and shadow, and the standalone preview does not provide the SDK Modal. The new dialog still needs proper modal focus handling; the shortcuts popup itself is not a modal.

**States**

At widths below 680 px, the modal fills the app width with 16 px side margins; its content remains vertically scrollable and the existing form stacks as needed.
```text
┌─────────────────────────────┐
│ ┌─────────────────────────┐ │
│ │ Settings            [×] │ │
│ ├─────────────────────────┤ │
│ │ BUILT IN                │ │
│ │ This crew's artifacts   │ │
│ │ Agent workspace folders │ │
│ │            ⋮        ↕   │ │
│ └─────────────────────────┘ │
└─────────────────────────────┘
```

If a settings action fails, its existing error message appears inside the modal so it is not hidden behind the backdrop. Existing loading and empty-source messages remain unchanged.

**Why:** A modal gives the long settings content room without moving the reports. A side drawer would leave less room for source forms; a separate view would hide the inbox entirely.

Confirm the layout, or tell me what to change.

## Visual language

- Use the dashboard's existing theme colors: page `--bg`, card surface `--card`, primary text and icons `--text`, secondary text `--muted`, borders `--border`, errors `--danger`, and accent `--accent` with fallback `#4f46e5`.
- In the standalone preview, the light colors are `#f6f7f9` background, `#ffffff` card, `#17202a` text, `#667085` muted, `#e4e7ec` border, `#4f46e5` accent, and `#b42318` danger. The dark colors are `#111418` background, `#191d23` card, `#edf0f4` text, `#98a2b3` muted, `#2b313a` border, `#a5b4fc` accent, and `#fda29b` danger.
- Use the dashboard body font: existing content remains 14 px, normal weight, normal case, normal letter spacing and 1.5 line height. The modal title is 18 px, weight 600, normal case and normal letter spacing, in `--text`.
- Use the existing shortcuts popup's shadow: `--text` at 18% opacity, 8 px downward offset, 30 px blur, no spread. No glow, gradient, blur of content, or opening and closing animation.

## Items

### 1. Modal surface and backdrop

- Layout: Center the modal within the visible Report Inbox app area, not across the entire dashboard. Its width is the smaller of 760 px and the app area's width minus 32 px. Its maximum height is 85% of the app area's visible height. It grows to fit shorter content and never pushes the toolbar or reports. At app widths below 680 px, maintain 16 px side margins. Keep the modal within the visible app area at shorter heights as well.
- Appearance: The surface is `--card`, with a 1 px `--border` outline, 12 px corners and the soft shadow defined above. Cover the app area behind it with a black backdrop at 35% opacity; dashboard chrome outside the app area is not dimmed. Keep report content visible through the backdrop.
- Behavior: Opening either **Settings** or **View sources** opens the same modal. Dimmed app content cannot be activated while it is open. Do not close on backdrop click, so an accidental click does not discard a partially completed source form. The report list remains mounted in its current layout and scroll position and continues receiving updates. Closing does not cancel an ongoing sync.
- States: Closed means no backdrop or modal. Open means the modal is above the app content and receives all keyboard interaction. Source loading, source errors, and empty-source text remain the existing content states, not new modal-wide layouts.
- Acceptance criteria: Both entry points open one centered modal. The toolbar and reports do not shift when it opens or closes. Report updates continue while the modal is open, and the user returns to the same inbox position after closing it.

### 2. Title and close control

- Layout: Use a fixed header within the modal, 56 px high, with 16 px horizontal padding and a 1 px `--border` divider beneath it. Left-align **Settings** and vertically center it. Place the close control at the right, vertically centered.
- Appearance: The close control is 36 × 36 px with an 8 px radius, `--card` background, 1 px `--border` border and a centered 16 px `--text` × icon. The accessible name is **Close settings**.
- States: Hover changes the border to the accent; keyboard focus has a 2 px accent outline offset by 2 px. The button remains enabled during sync and source operations. No separate selected, loading, or disabled visual treatment is introduced.
- Behavior: The close button and Escape close the modal, including when focus is in an input. Focus initially moves to the Settings heading. Tab and Shift+Tab stay within the modal, including its scrollable content; when a control receives focus, scroll it into view without hiding it under the header. Return focus to the opening control after close; if **View sources** has disappeared, return focus to the header Settings button. Suppress report shortcuts while the modal is open so typing or pressing Escape does not act on reports behind it.
- Acceptance criteria: The title and close button remain visible at every scroll position. Keyboard users can reach every setting, close using Escape, and return to the appropriate control. The modal is announced as **Settings** and background app controls are not reachable while it is open.

### 3. Settings content and scrolling

- Layout: Place the existing settings content directly below the title divider with 16 px padding. Scroll this body vertically when content exceeds the available modal height; do not scroll the backdrop or require horizontal scrolling. Retain the existing section order, rows, text, controls, divider spacing and source actions. Do not add a nested card border or extra outer margin around the existing content.
- Appearance: Preserve existing `--card` surface, `--text` and `--muted` text, `--border` row dividers, and source-state colors. Existing section labels stay 11 px, weight 600, uppercase, with 0.06 em letter spacing. Source descriptions stay 12 px; existing buttons and fields keep their current visual treatments.
- Narrow fit: Stack the add-source form fields when the modal body is too narrow for its existing multi-column layout. Allow source rows, their actions, and long paths to wrap as needed within the body, with no horizontal clipping. This applies based on the available modal width, even when the full browser is wider.
- States and behavior: Preserve existing auto-folder, source sync, add and remove, auto-archive, and desktop notification behavior and their existing loading, disabled, empty and error text. Keep hide rules and artifact-type controls in the Hidden view; do not move them into Settings. Closing and reopening does not reset already saved settings or change report filters.
- Acceptance criteria: Every existing settings control is reachable by scrolling at desktop and narrow app widths. The add-source fields, action buttons and long paths are readable without horizontal scrolling. The header remains stationary while the body scrolls.

### 4. Feedback and overlay coordination

- Layout and appearance: While the modal is open, show the existing dismissible error message inside it, directly below the title divider and visible without scrolling to the top; use its existing danger text, 1 px danger border, 8 px radius, and 10 px vertical by 12 px horizontal padding. Do not show a second copy behind the modal. When closed, retain the existing page-level error presentation.
- Behavior: Announce errors once without moving focus. Source success and sync notifications must remain visible and announced above the backdrop while the modal is open; any available action on a notification must remain keyboard reachable. Existing source-error badge and warning banner remain unchanged, and **View sources** continues to open the modal. Ensure pre-existing shortcut and toast layers do not obscure the modal title or close control.
- Acceptance criteria: A failed add, remove or setting change produces a visible, dismissible error inside the modal, including when the source form is scrolled to the bottom. A successful source addition shows its existing syncing notification. Closing the modal restores normal page feedback without duplicate announcements.

### 5. Runtime and preview

- Use the app's own themed dialog pattern rather than introducing the dashboard's Modal. The standalone preview and installed dashboard must show the same modal, focus behavior and feedback.
- Acceptance criteria: Opening, scrolling, closing, focus return, source errors and narrow-width layout work in both the standalone preview and the installed dashboard.

## Out of scope

Redesigning or moving settings contents, changing source or sync logic, changing report layouts or filters, adding dashboard routes or browser windows, and redesigning the existing shortcuts popup.
