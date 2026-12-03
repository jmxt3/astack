---
name: design-audit
description: Empirical UX, WCAG 2.2 AA accessibility, responsive layout, AI UI anti-pattern, and interface state audit for web and Electron UIs using /browser, chrome-devtools-plugin, and Playwright. Use for /design-audit when there is no visual-parity baseline yet.
disable-model-invocation: true
---

# Design Audit

[`control-ui`](../control-ui/SKILL.md) proves functional user flows work. [`visual-parity.md`](../astack-mode/playbooks/visual-parity.md) checks pixel-exact diffs against an existing baseline. `/design-audit` fills the gap for new or redesigned screens that have no pixel baseline yet: drive the running interface as a real user, audit WCAG 2.2 AA conformance and UI states empirically, flag generic AI UI anti-patterns, and cite concrete screenshots, DOM checks, and console/layout measurements (`principle-prove-it-works`).

## 1. Boot the real surface & route complementary tools

Follow [`control-ui`](../control-ui/SKILL.md) and any `.agents/skills/verify-<app>/` recipe to launch an isolated instance (`IsDaemon: true`, free port, seeded local state) and confirm readiness before auditing. Keep `TaskId` for mandatory teardown.

Route across available complementary tools without reimplementing them:
- **Antigravity `browser` subagent** (`invoke_subagent` with `TypeName: "browser"`): interactive flows, viewport resizing, DOM inspection, and screenshots.
- **`chrome-devtools-plugin` / `chrome-devtools-mcp` / `a11y-debugging`** (when installed): live accessibility tree inspection, computed contrast checks, focus order tracing, console error capture, and Core Web Vitals performance traces.
- **`playwright`** (when installed): repeatable multi-viewport checks (`1440x900`, `390x844`), keyboard traversal scripts, and automated regression checks.

## 2. Drive the checklist across viewports, WCAG 2.2 AA & states

Exercise [`references/a11y-and-states-checklist.md`](./references/a11y-and-states-checklist.md) against the live surface:

1. **Desktop & mobile viewports (`1440x900` and `390x844`):** verify zero horizontal overflow (`scrollWidth <= innerWidth`), zero clipped or overlapping controls, `100dvh` safe viewport height, and target sizes meeting WCAG 2.2 `SC 2.5.8` (`>= 24x24px` AA minimum; `>= 44x44px` on primary mobile touch controls).
2. **Keyboard & focus mechanics (`SC 2.1.1`, `SC 2.4.3`, `SC 2.4.7`):** tab sequentially through primary actions, confirm visible focus indicators (`:focus-visible`), verify `Escape` closes modals/popovers and restores trigger focus, and confirm zero focus traps.
3. **Semantic HTML, ARIA & contrast (`SC 1.4.3`, `SC 3.3.2`, `SC 4.1.2`):** verify heading hierarchy, explicit labels/instructions, accessible names/roles/values, `aria-live` updates, and measured contrast (`>= 4.5:1` body text, `>= 3:1` large text and UI controls).
4. **Assistive-tech `manual` honesty tag:** automated DOM and accessibility-tree checks never prove screen-reader speech, magnification reflow, or voice-control ergonomics. Tag assistive-tech items explicitly as `manual` unless you actually tested them with a real assistive tool—never mark them `pass` by inference.
5. **UI state coverage:** trigger and capture evidence for **empty**, **loading**, **error**, **validation failure**, and **populated** states (not only the happy path).
6. **AI UI anti-pattern scan:** flag generic templated patterns—gratuitous card-in-card nesting, low-contrast decorative badges, unmotivated neon gradients/glows, placeholder metrics/copy, missing `tabular-nums` on dynamic counters, and jarring uncalibrated animations.
7. **Console & layout stability:** confirm zero uncaught console errors, hydration warnings, or unexpected layout shifts during interactions.
8. **Capture hygiene:** save intermediate theme/viewport verification screenshots inside `<artifact-dir>/scratch/`, copying only curated proof captures into `<artifact-dir>/` when embedding them in carousels.

## 3. Report & fix boundary

- Report each finding with WCAG 2.2 SC code (when applicable), viewport, route/component, observed failure (screenshot or DOM metric), verification status (`verified` vs `manual`), user impact, and smallest CSS/HTML/component fix.
- Tear down the started daemon via `manage_task(Action: "kill", TaskId)` while preserving captured screenshots/artifacts (`control-ui` Cleanup).
- When fixing issues, follow `/astack-mode` (`feature` / `bug-fix`), re-run the affected viewport checks after edits, and run `/deslop` + `/no-comments` before committing.
