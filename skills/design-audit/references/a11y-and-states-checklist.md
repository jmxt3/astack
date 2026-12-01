# Design, WCAG 2.2 AA Accessibility & State Audit Checklist

Use alongside [`control-ui`](../../control-ui/SKILL.md) and complementary browser tools (`browser` subagent, `chrome-devtools-plugin` / `chrome-devtools-mcp` / `a11y-debugging`, `playwright`) when driving a live screen during `/design-audit`.

## 1. Layout, Responsive Geometry & Target Size (`SC 2.5.8`)
- Check desktop (`1440x900`) and mobile (`390x844`) viewports.
- Confirm `document.documentElement.scrollWidth <= window.innerWidth` (zero unintended horizontal scroll) and mobile-safe height (`100dvh` instead of rigid `100vh` where scroll/toolbar chrome applies).
- **`SC 2.5.8` (Target Size — Minimum, Level AA):** confirm interactive targets are at least `24x24px` (or adequately spaced) on desktop and `>= 44x44px` on primary mobile touch controls, with zero clipping or text-wrap collisions.
- Confirm sticky headers/footers do not obscure focused inputs or primary CTAs when scrolling.

## 2. Keyboard & Focus Mechanics (`SC 2.1.1`, `SC 2.4.3`, `SC 2.4.7`)
- **`SC 2.1.1` (Keyboard):** verify every interactive control, tab, menu, and disclosure is operable via keyboard alone (`Tab`, `Shift+Tab`, `Enter`, `Space`, arrow keys, `Escape`).
- **`SC 2.4.3` (Focus Order):** tab from top of page through every interactive element in logical visual/reading order with zero hidden focus traps.
- **`SC 2.4.7` (Focus Visible):** confirm every focusable element renders a visible high-contrast focus ring (`:focus-visible`, never bare `outline: none` without a visible replacement).
- Open drawers, dialogs, and dropdowns via keyboard (`Enter` / `Space`), confirm focus moves inside, and verify `Escape` closes and restores focus to the trigger.

## 3. Semantics, Labels & Contrast (`SC 1.4.3`, `SC 3.3.2`, `SC 4.1.2`)
- **`SC 1.4.3` (Contrast — Minimum):** verify rendered text contrast against actual backgrounds (`>= 4.5:1` normal body text, `>= 3:1` large text `>= 18pt`/`14pt bold` and active UI borders/icons).
- **`SC 3.3.2` (Labels or Instructions):** verify every input, select, and toggle has a visible `<label>` or clear instructions and inline validation messages bound via `aria-describedby`.
- **`SC 4.1.2` (Name, Role, Value):** verify one clear `<h1>`, non-skipping heading levels (`h1` -> `h2` -> `h3`), accessible names on icon-only buttons, accurate `aria-expanded` / `aria-selected` / `aria-pressed` states, and `aria-live` announcements for dynamic status changes.
- **Assistive-tech `manual` honesty rule:** label screen-reader narration (NVDA, VoiceOver, JAWS), zoom/reflow ergonomics, and voice-control verification explicitly as `manual` unless physically verified with that assistive technology. Never upgrade an automated DOM/AXTree check into a screen-reader `pass`.

## 4. Non-Happy-Path Interface States
- **Empty state:** helpful next action rather than blank whitespace.
- **Loading state:** disables duplicate submits (`double-click` safety) and indicates progress clearly.
- **Error / network failure state:** actionable plain-language message without leaking stack traces or locking the user out of recovery.
- **Validation state:** inline field errors bound via `aria-describedby` and visible above the fold.

## 5. AI UI Anti-Pattern Scan
Flag and replace generic templated UI defects before shipping:
- **Card-in-card clutter:** redundant nested borders/shadows wrapping single sentences instead of clean spacing and typographic hierarchy.
- **Decorative noise:** unmotivated purple/neon gradients, pulsing rings on static badges, or inconsistent transition timings across sibling controls.
- **Fake precision or jitter:** numeric metrics/timers/counts missing `font-variant-numeric: tabular-nums`, or placeholder/mocked telemetry shown as live state.
- **Low-contrast muted chrome:** secondary metadata, disabled-looking active controls, or subtle pills failing `SC 1.4.3` in either light or dark host themes.
- **Dead interaction feedback:** clickable buttons/tabs lacking hover, `:active`, or `:focus-visible` states.
