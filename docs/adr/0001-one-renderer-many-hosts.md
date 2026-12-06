# ADR 0001: One Payload Layer, One Renderer Layer, Many Host Shells

- **Status:** Accepted (`v0.5 Wave 1`)
- **Date:** 2026-12-06
- **Deciders:** AStack maintainers

## Context

Antigravity supports four MCP App surfaces (`inline` chat cards, `aux_pane` Workbench, `global` Control Tower, and `file` viewers) plus standalone static HTML exports for local proof sharing and Remote Agents sessions. Previously, `scripts/mcp/tools.mjs` shaped payloads inline, `scripts/mcp/src/theme.js` imported `@modelcontextprotocol/ext-apps` at module top level, and CLI scripts rendered only Markdown or JSON.

## Decision

Adopt a strict three-layer UI architecture:

1. **Shared Payload Layer (`scripts/trust/internal/payloads.mjs`, exported via `scripts/trust/index.mjs`):**
   `buildDossierPayload` and `buildAuditPayload` produce identical structured view models across MCP tool handlers, `--format html` static artifacts, and `.astack-proof` snapshots.
2. **SDK-Free Renderer Layer (`scripts/mcp/src/dom.js`, `theme-css.js`, `views/*.js`):**
   Every view exports `render(root, data, actions)` with zero imports from `@modelcontextprotocol/ext-apps` or `node_modules/`. Esbuild `metafile` verification in `scripts/mcp/build-ui.mjs` enforces zero `node_modules/` inputs on all view-only and static builds.
3. **Thin Host Shells (`shell-mcp.js` and `shell-static.js`):**
   - `shell-mcp.js` owns all `@modelcontextprotocol/ext-apps` transport, theme synchronization, capability detection, and single-bundle view routing via `<meta name="astack-view" content="...">` injected at `resources/read` serve time from `scripts/mcp/ui/astack-app.html` (Q1 single shared bundle choice, keeping repo HTML total under `1 MiB` instead of repeating the ~680 KB SDK per view).
   - `shell-static.js` boots the same view modules from safely serialized `<script type="application/json" id="astack-data">` inside standalone `< 150 KB` HTML files with zero network URLs and full `<noscript>` Markdown fallbacks.

## Consequences & Boundaries

- **CLI Security Gate (Fail-Closed):** Because MCP clients without `io.modelcontextprotocol/ui` may ignore `_meta.ui.visibility`, `scripts/mcp/server.mjs` defaults `context.uiSupported = false` (including before `initialize`), filters `isUiOnlyTool` definitions out of `tools/list`, and rejects them with `isError: true` on `tools/call`.
- **Gate H1 Trust-Mutation Boundary:** Read-only `open_astack_control_tower` ships first. Trust-mutating MCP tools (`apply_trust_settings`, `record_trust_outcome`) remain gated behind manual Gate H1 verifying (A) the host blocks model calls to app-only tools and (B) whether app-initiated `callServerTool` calls fire AStack lifecycle hooks (`PreToolUse` / `PostToolUse`).
- **Rejected Alternatives:**
  - *Separate per-view HTML MCP bundles (~6.3 MB total across 9 views):* rejected in favor of serve-time `<meta name="astack-view">` selection in `astack-app.html`.
  - *Inline `<script>` data injection at serve time:* rejected to preserve Content Security Policy safety and byte reproducibility (`check:mcp-ui`).
  - *Custom `.agents/environment.json` generator:* rejected because Antigravity natively provides a Remote Agents environment setup flow; AStack Doctor emits an `info`-level recommendation instead.
  - *Remote HTTP MCP in core `astack`:* rejected to keep zero-network local `stdio` operation intact (`scripts/validate-astack.mjs`).
