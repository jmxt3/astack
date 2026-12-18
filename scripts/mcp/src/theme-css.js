export const BASE_THEME_CSS = `
  :root, :host {
    color-scheme: light dark;
    --bg: var(--color-background-primary, #ffffff);
    --bg-2: var(--color-background-secondary, #f5f6f8);
    --bg-3: var(--color-background-tertiary, #eceef2);
    --fg: var(--color-text-primary, #1b1d21);
    --fg-muted: var(--color-text-secondary, #5a6069);
    --fg-faint: var(--color-text-tertiary, #575e69);
    --border: var(--color-border-primary, rgba(27, 29, 33, 0.14));
    --accent: var(--color-ring-primary, #2563eb);
    --ok: var(--color-text-success, #14532d);
    --ok-bg: var(--color-background-success, rgba(22, 163, 74, 0.12));
    --warn: var(--color-text-warning, #853b06);
    --warn-bg: var(--color-background-warning, rgba(180, 83, 9, 0.12));
    --err: var(--color-text-danger, #991b1b);
    --err-bg: var(--color-background-danger, rgba(220, 38, 38, 0.12));
    --font: var(--font-sans, system-ui, -apple-system, sans-serif);
    --mono: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  }
  :root[data-theme="dark"], :host([data-theme="dark"]), :host-context(:root[data-theme="dark"]) {
    --bg: var(--color-background-primary, #131519);
    --bg-2: var(--color-background-secondary, #1a1d23);
    --bg-3: var(--color-background-tertiary, #232730);
    --fg: var(--color-text-primary, #eef0f4);
    --fg-muted: var(--color-text-secondary, #a2a8b4);
    --fg-faint: var(--color-text-tertiary, #8d95a2);
    --border: var(--color-border-primary, rgba(238, 240, 244, 0.14));
    --accent: var(--color-ring-primary, #60a5fa);
    --ok: var(--color-text-success, #4ade80);
    --ok-bg: var(--color-background-success, rgba(74, 222, 128, 0.14));
    --warn: var(--color-text-warning, #fbbf24);
    --warn-bg: var(--color-background-warning, rgba(251, 191, 36, 0.14));
    --err: var(--color-text-danger, #f87171);
    --err-bg: var(--color-background-danger, rgba(248, 113, 113, 0.15));
  }
  * { box-sizing: border-box; }
  :host, html, body { margin: 0; padding: 0; background: var(--bg); color: var(--fg); font-family: var(--font); font-size: 13px; line-height: 1.45; }
  .shell { padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .hdr { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
  .title { font-size: 14px; font-weight: 600; margin: 0; display: flex; align-items: center; gap: 8px; }
  .badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; background: var(--bg-2); border: 1px solid var(--border); color: var(--fg-muted); }
  .pill.ok { color: var(--ok); background: var(--ok-bg); border-color: color-mix(in srgb, var(--ok) 32%, transparent); }
  .pill.warn { color: var(--warn); background: var(--warn-bg); border-color: color-mix(in srgb, var(--warn) 32%, transparent); }
  .pill.err { color: var(--err); background: var(--err-bg); border-color: color-mix(in srgb, var(--err) 32%, transparent); }
  .card { background: var(--bg-2); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; }
  .card-title { margin: 0 0 6px; font-size: 12px; font-weight: 600; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 0.03em; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 0; border-top: 1px solid var(--border); font-variant-numeric: tabular-nums; }
  .row:first-child { border-top: 0; }
  .btn { appearance: none; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font: inherit; font-size: 12px; font-weight: 500; padding: 5px 10px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease, transform 0.12s ease; }
  .btn:hover:not(:disabled) { background: var(--bg-3); border-color: var(--accent); }
  .btn:active:not(:disabled) { transform: scale(0.98); }
  .btn:focus-visible, .tab:focus-visible, .link-btn:focus-visible, summary:focus-visible, select:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn.primary { background: color-mix(in srgb, var(--accent) 16%, var(--bg)); border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); }
  .link-btn { appearance: none; border: 0; background: transparent; color: var(--accent); font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; padding: 0; cursor: pointer; text-align: left; word-break: break-all; transition: color 0.12s ease; }
  .link-btn:hover { text-decoration: underline; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .status-line { font-size: 11.5px; color: var(--fg-muted); min-height: 16px; }
  .muted { color: var(--fg-muted); }
  .mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
  .num { font-variant-numeric: tabular-nums; }
  details { border: 1px solid var(--border); border-radius: 7px; background: var(--bg-2); padding: 6px 10px; }
  summary { cursor: pointer; font-weight: 600; font-size: 12.5px; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .tabs { display: flex; flex-wrap: wrap; gap: 6px; }
  .tab { padding: 3px 9px; border-radius: 999px; font-size: 11.5px; font-variant-numeric: tabular-nums; border: 1px solid var(--border); background: var(--bg); color: var(--fg-muted); cursor: pointer; transition: background-color 0.12s ease, border-color 0.12s ease, color 0.12s ease, transform 0.12s ease; }
  .tab:hover { background: var(--bg-3); color: var(--fg); }
  .tab:active { transform: scale(0.98); }
  .tab.active { background: var(--bg-3); color: var(--fg); border-color: var(--accent); font-weight: 600; }
  .empty { color: var(--fg-faint); font-size: 12px; margin: 0; }
  .banner { border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; background: var(--bg-2); }
  .banner.ok { background: var(--ok-bg); border-color: color-mix(in srgb, var(--ok) 36%, transparent); }
  .banner.warn { background: var(--warn-bg); border-color: color-mix(in srgb, var(--warn) 38%, transparent); }
  .banner.err { background: var(--err-bg); border-color: color-mix(in srgb, var(--err) 40%, transparent); }
  .banner-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
  .banner-left { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .banner-tag { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 4px; font-size: 11px; font-weight: 700; letter-spacing: 0.03em; border: 1px solid currentColor; }
  .banner.ok .banner-tag { color: var(--ok); }
  .banner.warn .banner-tag { color: var(--warn); }
  .banner.err .banner-tag { color: var(--err); }
  .banner-title { margin: 0; font-size: 13.5px; font-weight: 600; color: var(--fg); }
  .banner-line { margin: 0; font-size: 12px; color: var(--fg); }
  .intent-strip { background: var(--bg-2); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; }
  .intent-left { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
  .intent-goal { font-weight: 500; color: var(--fg); }
  .rollback-wrap { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .rollback-code { font-family: var(--mono); font-size: 11.5px; padding: 2px 6px; border-radius: 4px; background: var(--bg); border: 1px solid var(--border); color: var(--fg); }
  .btn-sm { padding: 2px 8px; font-size: 11.5px; }
  .card-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
  .card-head .card-title { margin: 0; }
  .pill-strip { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; }
  .signal-row { border: 1px solid var(--border); border-radius: 6px; padding: 6px 8px; background: var(--bg); display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 6px; margin-top: 6px; }
  .signal-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .signal-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .stale-alert { border: 1px solid color-mix(in srgb, var(--err) 40%, transparent); background: var(--err-bg); color: var(--err); border-radius: 6px; padding: 6px 8px; font-size: 12px; font-weight: 600; margin-bottom: 6px; }
  .pin-box { border: 1px solid var(--border); border-radius: 7px; padding: 7px 9px; background: var(--bg); display: flex; flex-direction: column; gap: 5px; margin-bottom: 6px; }
  .pin-title { font-size: 12px; font-weight: 600; color: var(--fg); }
  .file-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 0; border-top: 1px solid var(--border); }
  .file-row:first-of-type { border-top: 0; }
  .file-left { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-width: 0; }
  .finding-card { border: 1px solid var(--border); border-radius: 6px; padding: 7px 9px; background: var(--bg); display: flex; flex-direction: column; gap: 3px; margin-top: 6px; }
  .finding-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
  .finding-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; }
  .dropped-details { margin-top: 8px; }
  .dropped-list { margin: 6px 0 0; padding-left: 16px; display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--fg-muted); }
  .cluster-sub { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--border); display: flex; flex-direction: column; gap: 3px; }
  .cluster-sub:first-child { margin-top: 6px; padding-top: 0; border-top: 0; }
  .cluster-sub-title { font-size: 11.5px; font-weight: 600; color: var(--fg-muted); }
  .axis-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin-bottom: 8px; }
  @media (max-width: 520px) { .axis-grid { grid-template-columns: minmax(0, 1fr); } }
  .axis-card { appearance: none; display: flex; flex-direction: column; align-items: stretch; gap: 4px; padding: 7px 9px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); text-align: left; cursor: pointer; min-width: 0; font: inherit; }
  .axis-card:hover { border-color: var(--accent); }
  .axis-card.active { outline: 2px solid var(--accent); outline-offset: -1px; }
  .axis-card.err { border-color: color-mix(in srgb, var(--err) 38%, transparent); }
  .axis-card.warn { border-color: color-mix(in srgb, var(--warn) 38%, transparent); }
  .axis-card.ok { border-color: color-mix(in srgb, var(--ok) 35%, transparent); }
  .axis-head { display: flex; align-items: center; justify-content: space-between; gap: 5px; }
  .axis-label { font-size: 12px; font-weight: 600; color: var(--fg); }
  .axis-sub { font-size: 11px; color: var(--fg-muted); overflow-wrap: anywhere; }
  .workbench-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }
  .critic-summary { border: 1px solid var(--border); border-radius: 7px; padding: 8px 10px; background: var(--bg); display: flex; flex-direction: column; gap: 5px; margin-bottom: 6px; }
  .item-title { font-size: 12.5px; font-weight: 500; color: var(--fg); overflow-wrap: anywhere; }
  .item-details { margin-top: 4px; padding: 4px 8px; font-size: 11.5px; }
  .kpi-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  @media (max-width: 720px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .kpi-card { background: var(--bg-2); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; display: flex; flex-direction: column; gap: 2px; }
  .kpi-label { font-size: 11px; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 0.03em; }
  .kpi-value { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .matrix-table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
  .matrix-table th, .matrix-table td { text-align: left; padding: 6px 8px; border-top: 1px solid var(--border); }
  .matrix-table thead th { border-top: 0; font-size: 11px; text-transform: uppercase; color: var(--fg-muted); letter-spacing: 0.03em; }
  .split-pane { display: grid; grid-template-columns: minmax(260px, 1fr) minmax(260px, 1fr); gap: 10px; }
  @media (max-width: 760px) { .split-pane { grid-template-columns: minmax(0, 1fr); } }
  .svg-wrap { width: 100%; overflow-x: auto; border: 1px solid var(--border); border-radius: 8px; background: var(--bg); padding: 8px; }
  .cmd-strip, .cmd-full { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .cmd-banner { border: 1px solid color-mix(in srgb, var(--warn) 38%, transparent); background: var(--warn-bg); color: var(--fg); border-radius: 6px; padding: 6px 8px; font-size: 12px; }
  .cmd-pills { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
  .cmd-pill { appearance: none; display: inline-flex; align-items: center; gap: 6px; min-height: 32px; max-width: 100%; padding: 4px 9px; border-radius: 999px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font: inherit; font-size: 12px; cursor: pointer; transition: border-color 0.12s ease, background-color 0.12s ease; }
  .cmd-pill:hover:not(:disabled) { border-color: var(--accent); background: var(--bg-3); }
  .cmd-pill:focus-visible, .cmd-input:focus-visible, .cmd-search:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .cmd-pill:disabled { opacity: 0.55; cursor: not-allowed; }
  .cmd-pill.cmd-mode-instant { border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); background: color-mix(in srgb, var(--accent) 12%, var(--bg)); }
  .cmd-pill-name { overflow-wrap: anywhere; text-align: left; font-weight: 600; }
  .cmd-pill-badge { font-size: 11px; color: var(--fg-muted); font-weight: 500; white-space: nowrap; }
  .cmd-sublabel { font-size: 11.5px; font-weight: 600; color: var(--fg-muted); margin-top: 2px; }
  .cmd-more-toggle { align-self: flex-start; margin-top: 2px; min-height: 28px; }
  .cmd-composer { display: flex; flex-direction: column; gap: 6px; background: var(--bg-2); border: 1px solid var(--border); border-radius: 8px; padding: 8px 10px; min-width: 0; }
  .cmd-composer-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .cmd-input-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: stretch; }
  .cmd-input, .cmd-search { flex: 1 1 200px; min-width: 0; width: 100%; min-height: 34px; padding: 6px 9px; border-radius: 6px; border: 1px solid var(--border); background: var(--bg); color: var(--fg); font-family: var(--mono); font-size: 12px; }
  .cmd-search-wrap { display: flex; }
  .cmd-search { font-family: var(--font); }
  .cmd-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12px; color: var(--fg); }
  .cmd-checkbox { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; min-height: 28px; }
  .cmd-copy-alert { border-color: var(--err); color: var(--err); background: var(--err-bg); font-weight: 600; }
  .cmd-sections { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .cmd-stage-body { display: flex; flex-direction: column; gap: 7px; margin-top: 8px; min-width: 0; }
  .cmd-preset-list { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .cmd-preset { border: 1px solid var(--border); border-radius: 6px; padding: 7px 9px; background: var(--bg); display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .cmd-preset-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }
  .cmd-preset-info { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
  .cmd-preset-title { font-size: 12px; font-weight: 600; color: var(--fg); }
  .cmd-preset-cmd { font-size: 11px; color: var(--fg-muted); }
  .cmd-preset-desc { font-size: 11.5px; color: var(--fg-muted); overflow-wrap: anywhere; }
  .cmd-preset-actions { display: flex; flex-wrap: wrap; gap: 5px; }
`;

export const CONTROL_TOWER_CSS = `
  :root, :host {
    --ct-canvas: var(--bg-2);
    --ct-surface: var(--bg);
    --ct-surface-hover: var(--bg-2);
    --ct-surface-active: var(--bg);
    --ct-field: var(--bg);
    --ct-modal-bg: var(--bg-2);
    --ct-nav-hover: var(--bg-3);
    --ct-save-bg: var(--accent);
    --ct-card-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
  }
  :root[data-theme="dark"], :host([data-theme="dark"]), :host-context(:root[data-theme="dark"]) {
    --ct-canvas: var(--bg);
    --ct-surface: var(--bg-2);
    --ct-surface-hover: var(--bg-3);
    --ct-surface-active: var(--bg-3);
    --ct-field: var(--bg);
    --ct-modal-bg: var(--bg-2);
    --ct-nav-hover: var(--bg-2);
    --ct-save-bg: color-mix(in srgb, var(--accent) 62%, #0f172a);
    --ct-card-shadow: none;
  }
  html:has(.ct-shell), body:has(.ct-shell) { background: var(--ct-canvas); min-height: 100%; }
  .ct-shell { max-width: 980px; margin: 0 auto; padding: 20px 24px 28px; display: flex; flex-direction: column; gap: 16px; }
  .ct-shell .card { background: var(--ct-surface); box-shadow: var(--ct-card-shadow); }
  .ct-topbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .ct-topbar-left { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; min-width: 0; }
  .ct-topbar-right { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .ct-brand { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: var(--fg); }
  .ct-select-pill { appearance: auto; background: var(--ct-surface); color: var(--fg); border: 1px solid var(--border); border-radius: 8px; padding: 5px 10px; font-family: var(--mono); font-size: 12px; cursor: pointer; max-width: 240px; box-shadow: var(--ct-card-shadow); }
  .ct-select-pill:hover { border-color: var(--accent); }
  .ct-verify-btn { appearance: none; background: transparent; border: 0; padding: 4px 6px; border-radius: 6px; color: var(--fg-muted); font: inherit; font-size: 12px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; }
  .ct-verify-btn:hover { background: var(--ct-nav-hover); color: var(--fg); }
  .ct-dot { width: 7px; height: 7px; border-radius: 999px; display: inline-block; flex: 0 0 auto; }
  .ct-dot.ok { background: var(--ok); }
  .ct-dot.warn { background: var(--warn); }
  .ct-dot.err { background: var(--err); }
  .ct-dot.accent { background: var(--accent); }
  .ct-icon-btn { appearance: none; width: 30px; height: 30px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--fg-muted); display: inline-flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; }
  .ct-icon-btn:hover:not(:disabled) { background: var(--ct-surface); border-color: var(--border); color: var(--fg); }
  .ct-icon-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .ct-grade-btn { appearance: none; display: inline-flex; align-items: center; gap: 6px; padding: 6px 13px; border-radius: 8px; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, var(--ct-surface)); border: 1px solid color-mix(in srgb, var(--accent) 42%, transparent); transition: background-color 0.12s ease, border-color 0.12s ease; }
  .ct-grade-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 22%, var(--ct-surface)); border-color: var(--accent); }
  .ct-grade-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .ct-gate-banner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; border-radius: 10px; background: var(--ct-surface); border: 1px solid var(--border); box-shadow: var(--ct-card-shadow); }
  .ct-gate-left { display: flex; align-items: center; gap: 9px; font-size: 12.5px; color: var(--fg-muted); min-width: 0; }
  .ct-gate-left strong { color: var(--fg); font-weight: 600; }
  .ct-gate-icon { color: var(--warn); flex: 0 0 auto; display: inline-flex; }
  .ct-help-box { padding: 12px 14px; border-radius: 10px; background: var(--ct-surface); border: 1px solid color-mix(in srgb, var(--warn) 35%, var(--border)); display: flex; flex-direction: column; gap: 8px; font-size: 12.5px; color: var(--fg-muted); box-shadow: var(--ct-card-shadow); }
  .ct-help-box.info { border-color: color-mix(in srgb, var(--accent) 35%, var(--border)); }
  .ct-help-box strong { color: var(--fg); }
  .ct-help-list { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
  .ct-help-code { font-family: var(--mono); font-size: 11.5px; background: var(--bg-3); color: var(--fg); padding: 1px 5px; border-radius: 4px; overflow-wrap: anywhere; }
  .ct-help-note { font-size: 11.5px; color: var(--fg-faint); margin-top: 2px; }
  .ct-hero { display: flex; flex-direction: column; gap: 4px; padding-top: 6px; }
  .ct-hero-title { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: -0.015em; color: var(--fg); }
  .ct-hero-sub { margin: 0; font-size: 13px; color: var(--fg-muted); }
  .ct-hero-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 4px; font-size: 12px; color: var(--fg-faint); }
  .ct-inline-link { appearance: none; border: 0; background: transparent; color: var(--accent); font: inherit; font-size: 12px; padding: 2px 5px; border-radius: 6px; cursor: pointer; }
  .ct-inline-link:hover { background: var(--ct-nav-hover); text-decoration: underline; }
  .ct-inline-select { appearance: auto; background: transparent; color: var(--fg-muted); border: 1px solid transparent; border-radius: 6px; padding: 2px 6px; font: inherit; font-size: 12px; cursor: pointer; }
  .ct-inline-select:hover:not(:disabled) { background: var(--ct-surface); border-color: var(--border); color: var(--fg); }
  .ct-inline-select:disabled { opacity: 0.7; cursor: default; }
  .ct-table-card { background: var(--ct-surface); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: var(--ct-card-shadow); }
  .ct-matrix-head, .ct-matrix-row { display: grid; grid-template-columns: minmax(170px, 1.35fr) minmax(240px, 2.2fr) 54px minmax(150px, 1.15fr) 22px; align-items: center; gap: 10px; padding: 11px 16px; }
  .ct-matrix-head { font-size: 11.5px; font-weight: 500; color: var(--fg-faint); border-bottom: 1px solid var(--border); padding-top: 10px; padding-bottom: 10px; }
  .ct-stage-labels { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); text-align: center; }
  .ct-matrix-row { width: 100%; border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--fg); font: inherit; text-align: left; cursor: pointer; transition: background-color 0.12s ease; }
  .ct-matrix-row:first-of-type { border-top: 0; }
  .ct-matrix-row:hover { background: var(--ct-surface-hover); }
  .ct-row-open-btn { appearance: none; border: 0; background: transparent; color: inherit; font: inherit; padding: 0; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .ct-row-open-btn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .ct-area-cell { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .ct-area-name { font-size: 13px; font-weight: 600; color: var(--fg); }
  .ct-area-id { font-family: var(--mono); font-size: 11px; color: var(--fg-faint); }
  .ct-track { position: relative; height: 28px; width: 100%; }
  .ct-track-line { position: absolute; top: 50%; height: 2px; transform: translateY(-50%); background: var(--border); border-radius: 1px; }
  .ct-track-line.active { background: var(--accent); height: 2.2px; }
  .ct-track-line.policy { height: 0; border-top: 2px dotted var(--fg-faint); background: transparent; opacity: 0.7; }
  .ct-track-node { position: absolute; top: 50%; transform: translate(-50%, -50%); border-radius: 999px; }
  .ct-track-node.passed { width: 6px; height: 6px; background: var(--accent); }
  .ct-track-node.current { width: 9px; height: 9px; background: var(--accent); box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 26%, transparent); }
  .ct-track-node.future { width: 5px; height: 5px; background: var(--fg-faint); opacity: 0.65; }
  .ct-track-node.policy { width: 6px; height: 6px; background: var(--ct-surface); border: 1.5px solid var(--fg-faint); opacity: 0.75; }
  .ct-track-ceil { position: absolute; top: 50%; transform: translate(-50%, -50%); width: 2.5px; height: 16px; border-radius: 2px; background: var(--fg); z-index: 2; }
  .ct-track-lock { position: absolute; top: 50%; transform: translateY(-50%); color: var(--fg-faint); display: inline-flex; align-items: center; }
  .ct-score-cell { font-family: var(--mono); font-size: 13px; font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; color: var(--fg); }
  .ct-next-cell { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--fg-muted); min-width: 0; }
  .ct-mini-bar { width: 22px; height: 4px; border-radius: 99px; background: var(--bg-3); overflow: hidden; flex: 0 0 auto; display: inline-block; }
  .ct-mini-fill { display: block; height: 100%; border-radius: 99px; background: var(--accent); }
  .ct-chev { color: var(--fg-faint); font-size: 16px; text-align: right; line-height: 1; }
  .ct-footer-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; font-size: 11.5px; color: var(--fg-faint); }
  .ct-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; }
  .ct-legend-item { display: inline-flex; align-items: center; gap: 6px; }
  .ct-legend-tick { width: 2px; height: 10px; border-radius: 1px; background: var(--fg); display: inline-block; }
  .ct-legend-dots { width: 14px; border-top: 2px dotted var(--fg-faint); display: inline-block; }
  .ct-detail-grid { display: grid; grid-template-columns: 186px minmax(0, 1fr); gap: 24px; align-items: start; }
  .ct-sidebar { display: flex; flex-direction: column; gap: 10px; }
  .ct-back-btn { appearance: none; border: 0; background: transparent; color: var(--accent); font: inherit; font-size: 12.5px; font-weight: 500; padding: 4px 6px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 5px; align-self: flex-start; }
  .ct-back-btn:hover { background: var(--ct-nav-hover); }
  .ct-nav-list { display: flex; flex-direction: column; gap: 2px; }
  .ct-nav-item { appearance: none; width: 100%; border: 1px solid transparent; background: transparent; color: var(--fg-muted); font: inherit; font-size: 12.5px; padding: 7px 9px; border-radius: 7px; cursor: pointer; display: flex; align-items: center; justify-content: space-between; gap: 8px; text-align: left; }
  .ct-nav-item:hover { background: var(--ct-nav-hover); color: var(--fg); }
  .ct-nav-item.active { background: var(--ct-surface-active); border-color: var(--border); color: var(--fg); font-weight: 600; box-shadow: var(--ct-card-shadow); }
  .ct-nav-left { display: inline-flex; align-items: center; gap: 8px; min-width: 0; }
  .ct-bars { display: inline-flex; align-items: flex-end; gap: 2px; height: 11px; }
  .ct-bar { width: 2.5px; border-radius: 1px; background: var(--border); }
  .ct-bar.on { background: var(--fg); }
  .ct-nav-item.active .ct-bar.on { background: var(--accent); }
  .ct-sidebar-meta { border-top: 1px solid var(--border); padding-top: 10px; margin-top: 4px; display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: var(--fg-faint); }
  .ct-detail-main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .ct-detail-kicker { font-family: var(--mono); font-size: 12px; color: var(--fg-faint); }
  .ct-detail-title { margin: 2px 0 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: var(--fg); }
  .ct-summary-strip { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); background: var(--ct-surface); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: var(--ct-card-shadow); }
  .ct-summary-cell { padding: 14px 16px; display: flex; flex-direction: column; gap: 4px; border-left: 1px solid var(--border); min-width: 0; }
  .ct-summary-cell:first-child { border-left: 0; }
  .ct-summary-label { font-size: 11.5px; color: var(--fg-faint); }
  .ct-summary-value { font-size: 20px; font-weight: 700; letter-spacing: -0.015em; color: var(--fg); font-variant-numeric: tabular-nums; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .ct-summary-sub { font-size: 12px; color: var(--fg-muted); }
  .ct-seg { display: inline-flex; align-items: center; gap: 4px; margin-top: 2px; }
  .ct-seg-btn { appearance: none; border: 1px solid var(--border); background: var(--ct-field); color: var(--fg-muted); font: inherit; font-family: var(--mono); font-size: 12px; font-weight: 600; padding: 4px 9px; border-radius: 6px; cursor: pointer; }
  .ct-seg-btn:hover:not(:disabled) { border-color: var(--accent); color: var(--fg); }
  .ct-seg-btn.active { background: color-mix(in srgb, var(--accent) 12%, var(--ct-surface)); border-color: var(--accent); color: var(--fg); }
  .ct-seg-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .ct-section-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
  .ct-section-title { margin: 0; font-size: 14px; font-weight: 600; color: var(--fg); }
  .ct-section-sub { margin: 2px 0 8px; font-size: 12px; color: var(--fg-muted); }
  .ct-list-card { background: var(--ct-surface); border: 1px solid var(--border); border-radius: 12px; overflow: hidden; box-shadow: var(--ct-card-shadow); }
  .ct-check-row, .ct-grade-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 14px; border-top: 1px solid var(--border); font-size: 12.5px; }
  .ct-check-row:first-child, .ct-grade-row:first-child { border-top: 0; }
  .ct-check-left { display: flex; align-items: center; gap: 10px; color: var(--fg); min-width: 0; }
  .ct-check-right { font-size: 12px; color: var(--fg-muted); font-variant-numeric: tabular-nums; text-align: right; }
  .ct-grade-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
  .ct-grade-label { font-weight: 600; color: var(--fg); min-width: 82px; flex: 0 0 auto; }
  .ct-grade-note { color: var(--fg-muted); overflow-wrap: anywhere; }
  .ct-grade-time { font-size: 12px; color: var(--fg-faint); white-space: nowrap; }
  .ct-show-all { appearance: none; border: 0; border-top: 1px solid var(--border); background: transparent; color: var(--accent); font: inherit; font-size: 12px; font-weight: 500; padding: 10px 14px; width: 100%; text-align: left; cursor: pointer; }
  .ct-show-all:hover { background: var(--ct-surface-hover); }
  .ct-chart-card { background: var(--ct-surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px 10px; box-shadow: var(--ct-card-shadow); }
  .ct-chart-svg { display: block; width: 100%; height: auto; max-height: 196px; }
  .ct-chart-axis { display: flex; justify-content: space-between; font-size: 11px; color: var(--fg-faint); margin-top: 4px; }
  .ct-recurring { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 11px 14px; border-radius: 10px; background: var(--ct-surface); border: 1px solid var(--border); font-size: 12.5px; color: var(--fg-muted); box-shadow: var(--ct-card-shadow); }
  .ct-recurring strong { color: var(--fg); }
  .ct-modal-backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.54); display: flex; align-items: flex-start; justify-content: center; overflow-y: auto; padding: 12px; z-index: 40; }
  .ct-modal { width: 100%; max-width: 510px; margin: auto 0; max-height: calc(100vh - 24px); overflow-y: auto; background: var(--ct-modal-bg); border: 1px solid var(--border); border-radius: 14px; padding: 16px 20px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35); }
  .ct-modal-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
  .ct-modal-title { margin: 0; font-size: 16px; font-weight: 700; color: var(--fg); }
  .ct-modal-sub { margin: 3px 0 0; font-size: 12px; color: var(--fg-muted); line-height: 1.4; }
  .ct-field { display: flex; flex-direction: column; gap: 5px; }
  .ct-field-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--fg-muted); }
  .ct-field-select, .ct-field-input { width: 100%; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--ct-field); color: var(--fg); font: inherit; font-size: 12.5px; }
  .ct-field-select:focus-visible, .ct-field-input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
  .ct-next-callout { padding: 9px 12px; border-radius: 10px; background: color-mix(in srgb, var(--accent) 11%, var(--ct-field)); border: 1px solid color-mix(in srgb, var(--accent) 32%, var(--border)); display: flex; align-items: flex-start; gap: 9px; }
  .ct-next-callout-title { font-size: 12.5px; font-weight: 600; color: var(--fg); }
  .ct-next-callout-desc { font-size: 11.5px; color: var(--fg-muted); margin-top: 2px; line-height: 1.38; }
  .ct-outcome-cards { display: flex; flex-direction: column; gap: 6px; }
  .ct-outcome-card { appearance: none; width: 100%; text-align: left; padding: 9px 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--ct-field); color: var(--fg); font: inherit; cursor: pointer; display: flex; flex-direction: column; gap: 2px; transition: border-color 0.12s ease, background-color 0.12s ease; }
  .ct-outcome-card:hover { border-color: color-mix(in srgb, var(--accent) 55%, var(--border)); }
  .ct-outcome-card.active { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--ct-field)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 45%, transparent); }
  .ct-outcome-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .ct-outcome-name { display: inline-flex; align-items: center; gap: 7px; font-size: 13px; font-weight: 600; }
  .ct-outcome-delta { font-family: var(--mono); font-size: 12px; color: var(--fg-muted); font-variant-numeric: tabular-nums; }
  .ct-outcome-desc { font-size: 12px; color: var(--fg-muted); }
  .ct-subtypes { display: flex; flex-wrap: wrap; gap: 6px; }
  .ct-subtype-pill { appearance: none; border: 1px solid var(--border); background: var(--ct-field); color: var(--fg-muted); font: inherit; font-size: 12px; padding: 5px 11px; border-radius: 999px; cursor: pointer; }
  .ct-subtype-pill:hover { border-color: var(--accent); color: var(--fg); }
  .ct-subtype-pill.active { background: color-mix(in srgb, var(--accent) 12%, var(--ct-field)); border-color: var(--accent); color: var(--fg); font-weight: 600; }
  .ct-hint { font-size: 11.5px; color: var(--fg-faint); margin: 0; }
  .ct-modal-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding-top: 6px; border-top: 1px solid var(--border); }
  .ct-save-btn { appearance: none; border: 1px solid var(--ct-save-bg); background: var(--ct-save-bg); color: #ffffff; font: inherit; font-size: 12.5px; font-weight: 600; padding: 7px 15px; border-radius: 8px; cursor: pointer; }
  .ct-save-btn:hover:not(:disabled) { filter: brightness(1.08); }
  .ct-save-btn:disabled { opacity: 0.5; cursor: not-allowed; }
  @media (max-width: 760px) {
    .ct-shell { padding: 14px 12px 20px; }
    .ct-matrix-head, .ct-matrix-row { grid-template-columns: minmax(120px, 1.2fr) minmax(160px, 1.8fr) 44px minmax(110px, 1fr) 18px; padding: 10px 10px; gap: 6px; }
    .ct-detail-grid { grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .ct-summary-strip { grid-template-columns: minmax(0, 1fr); }
    .ct-summary-cell { border-left: 0; border-top: 1px solid var(--border); }
    .ct-summary-cell:first-child { border-top: 0; }
  }
`;

export const PR_DOSSIER_CSS = `
  :root, :host {
    --pd-bg: var(--color-background-primary, #FFFFFF);
    --pd-fg: var(--color-text-primary, #17181C);
    --pd-fg-2: var(--color-text-secondary, #555B66);
    --pd-fg-3: var(--color-text-tertiary, #646A76);
    --pd-border: #E6E8EC;
    --pd-btn-border: #C6CAD3;
    --pd-code-bg: #F3F4F6;
    --pd-hover: rgba(20, 22, 28, 0.05);
    --pd-link: #1D56D8;
    --pd-link-hover: #163FA0;
    --pd-primary: #2563EB;
    --pd-primary-hover: #1D4FD0;
    --pd-err: #D93A2B;
    --pd-warn: #B4690E;
    --pd-ok: #15804B;
    --pd-ring-muted: #D5D8DE;
    --pd-ring-skip: #7A808C;
    --pd-ring-pass: #555B66;
    --pd-font: var(--font-sans, "Google Sans", "Segoe UI", system-ui, -apple-system, sans-serif);
    --pd-mono: var(--font-mono, "Google Sans Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  }
  :root[data-theme="dark"], :host([data-theme="dark"]), :host-context(:root[data-theme="dark"]) {
    --pd-bg: var(--color-background-primary, #0F1013);
    --pd-fg: var(--color-text-primary, #F2F3F5);
    --pd-fg-2: var(--color-text-secondary, #A9AEB9);
    --pd-fg-3: var(--color-text-tertiary, #949AA6);
    --pd-border: #24262C;
    --pd-btn-border: #34373F;
    --pd-code-bg: #191B20;
    --pd-hover: rgba(255, 255, 255, 0.06);
    --pd-link: #8DB4FF;
    --pd-link-hover: #B5CDFF;
    --pd-primary: #2563EB;
    --pd-primary-hover: #1D4FD0;
    --pd-err: #FF7A6B;
    --pd-warn: #F5BC4A;
    --pd-ok: #62D49C;
    --pd-ring-muted: #3A3D45;
    --pd-ring-skip: #7A808C;
    --pd-ring-pass: #C9CDD6;
  }
  html:has(> body > #app > .pd-card), body:has(> #app > .pd-card) { background: var(--pd-bg); }
  .pd-card {
    width: 100%;
    max-width: 680px;
    margin: 0 auto;
    box-sizing: border-box;
    padding: 28px 28px 10px;
    display: flex;
    flex-direction: column;
    gap: 26px;
    background: var(--pd-bg);
    color: var(--pd-fg);
    font-family: var(--pd-font);
    font-size: 15px;
    line-height: 22px;
    font-variant-numeric: tabular-nums;
    container-type: inline-size;
    container-name: pd;
  }
  .pd-card button { font-family: inherit; }
  .pd-card button:focus-visible { outline: 2px solid var(--pd-link); outline-offset: 2px; border-radius: 6px; }
  .pd-card button:active:not(:disabled) { transform: scale(0.98); }
  .pd-soft { transition: background-color 0.14s ease, transform 0.1s ease; }
  .pd-soft:hover { background: var(--pd-hover); }
  .pd-quiet { transition: color 0.14s ease, transform 0.1s ease; }
  .pd-quiet:hover { color: var(--pd-fg); }
  .pd-go { transition: background-color 0.14s ease, transform 0.1s ease; }
  .pd-go:hover { background: var(--pd-primary-hover); }
  .pd-row {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr);
    column-gap: 28px;
    align-items: start;
  }
  .pd-header { align-items: center; }
  .pd-hero-rings { display: block; flex: none; }
  .pd-title-wrap { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
  .pd-title {
    margin: 0;
    font-size: 32px;
    line-height: 36px;
    font-weight: 500;
    letter-spacing: -0.02em;
    color: var(--pd-fg);
    text-wrap: balance;
  }
  .pd-subtitle {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    font-size: 13px;
    line-height: 18px;
    color: var(--pd-fg-3);
  }
  .pd-sub-mono { font-family: var(--pd-mono); overflow-wrap: anywhere; }
  .pd-sub-text { overflow-wrap: anywhere; }
  .pd-snapshot-pill {
    display: inline-flex;
    align-items: center;
    padding: 1px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    border: 1px solid var(--pd-btn-border);
    color: var(--pd-fg-2);
  }
  .pd-snapshot-pill.ok { color: var(--pd-ok); border-color: color-mix(in srgb, var(--pd-ok) 45%, transparent); }
  .pd-snapshot-pill.warn { color: var(--pd-warn); border-color: color-mix(in srgb, var(--pd-warn) 45%, transparent); }
  .pd-label {
    margin: 0;
    font-size: 14px;
    line-height: 22px;
    font-weight: 500;
    color: var(--pd-fg-3);
  }
  .pd-label-why { padding-top: 3px; }
  .pd-label-next { padding-top: 2px; }
  .pd-lead {
    margin: 0;
    font-size: 18px;
    line-height: 27px;
    color: var(--pd-fg);
    text-wrap: pretty;
  }
  .pd-how-body { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
  .pd-how-lead { margin: 0; color: var(--pd-fg); }
  .pd-reviewers {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: 0 -10px;
  }
  .pd-rev-btn, .pd-rev-cell {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 52px;
    padding: 6px 10px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: var(--pd-fg);
    text-align: left;
    box-sizing: border-box;
    min-width: 0;
  }
  .pd-rev-btn { cursor: pointer; }
  .pd-rev-btn.is-active { background: var(--pd-hover); }
  .pd-mini-ring { flex: none; }
  .pd-rev-text { display: flex; flex-direction: column; min-width: 0; }
  .pd-rev-name { font-size: 15px; line-height: 20px; font-weight: 500; color: var(--pd-fg); }
  .pd-rev-status { font-size: 13px; line-height: 18px; color: var(--pd-fg-2); }
  .pd-next-body { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .pd-next-copy { display: flex; flex-direction: column; gap: 4px; }
  .pd-next-lead { margin: 0; font-size: 18px; line-height: 25px; color: var(--pd-fg); }
  .pd-next-sub { margin: 0; color: var(--pd-fg-2); text-wrap: pretty; }
  .pd-btn-row { display: flex; flex-wrap: wrap; gap: 10px; }
  .pd-btn {
    appearance: none;
    min-height: 44px;
    padding: 0 20px;
    border: 0;
    border-radius: 10px;
    font-size: 15px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    white-space: nowrap;
  }
  .pd-go {
    background: var(--pd-primary);
    color: #FFFFFF;
    font-weight: 600;
    padding: 0 22px;
  }
  .pd-btn-outline {
    border: 1px solid var(--pd-btn-border);
    background: transparent;
    color: var(--pd-fg);
    padding: 0 18px;
  }
  .pd-btn-sm { min-height: 44px; padding: 0 14px; font-size: 14px; align-self: flex-start; }
  .pd-problems { display: flex; flex-direction: column; }
  .pd-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 6px;
  }
  .pd-filter-text { margin: 0; color: var(--pd-fg-2); font-size: 14px; }
  .pd-inline-btn {
    appearance: none;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--pd-link);
    font-size: 14px;
    cursor: pointer;
    text-align: left;
  }
  .pd-inline-btn:hover { color: var(--pd-link-hover); }
  .pd-prob-item { border-top: 1px solid var(--pd-border); }
  .pd-prob-btn {
    appearance: none;
    width: calc(100% + 20px);
    margin: 0 -10px;
    min-height: 44px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    padding: 14px 10px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--pd-fg);
    text-align: left;
    cursor: pointer;
  }
  .pd-prob-head { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .pd-prob-title { font-size: 15px; line-height: 22px; font-weight: 500; text-wrap: pretty; color: var(--pd-fg); }
  .pd-prob-by { font-size: 13px; line-height: 18px; color: var(--pd-fg-3); }
  .pd-chev { flex: none; color: var(--pd-fg-3); transition: transform 0.18s ease; }
  .pd-chev-open { transform: rotate(90deg); }
  .pd-prob-detail {
    display: grid;
    grid-template-columns: 104px minmax(0, 1fr);
    column-gap: 28px;
    row-gap: 12px;
    padding: 4px 0 14px;
  }
  .pd-detail-key { font-size: 14px; color: var(--pd-fg-3); }
  .pd-detail-val { color: var(--pd-fg); text-wrap: pretty; }
  .pd-detail-code-col { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; }
  .pd-source { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
  .pd-source-name { font-size: 13px; line-height: 18px; font-weight: 500; color: var(--pd-fg); }
  .pd-prob-split { margin: 0; padding: 16px 0 8px; border-top: 1px solid var(--pd-border); font-size: 13px; line-height: 18px; color: var(--pd-fg-3); }
  .pd-detail-tech { font-size: 14px; line-height: 21px; color: var(--pd-fg-2); overflow-wrap: anywhere; }
  .pd-where-btn {
    appearance: none;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--pd-link);
    font-family: var(--pd-mono);
    font-size: 13px;
    cursor: pointer;
    text-align: left;
  }
  .pd-where-btn:hover { color: var(--pd-link-hover); }
  .pd-empty { margin: 8px 0; color: var(--pd-fg-2); font-size: 14px; }
  .pd-footer {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    border-top: 1px solid var(--pd-border);
  }
  .pd-nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 22px;
    min-height: 50px;
  }
  .pd-nav-btn {
    appearance: none;
    min-height: 44px;
    min-width: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--pd-fg-2);
    font-size: 14px;
    cursor: pointer;
    text-align: left;
  }
  .pd-nav-btn.is-active { color: var(--pd-fg); font-weight: 500; }
  .pd-nav-right { margin-left: auto; color: var(--pd-link); text-align: right; }
  .pd-nav-right:hover { color: var(--pd-link-hover); }
  .pd-drawer { display: flex; flex-direction: column; gap: 12px; padding: 8px 0 18px; }
  .pd-drawer-lead { margin: 0; color: var(--pd-fg); }
  .pd-drawer-sub { margin: 0; color: var(--pd-fg-2); text-wrap: pretty; font-size: 14px; }
  .pd-file-list { display: flex; flex-direction: column; gap: 4px; font-size: 14px; }
  .pd-file-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-width: 0; }
  .pd-file-btn {
    appearance: none;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--pd-link);
    font-family: var(--pd-mono);
    font-size: 13.5px;
    cursor: pointer;
    text-align: left;
    overflow-wrap: anywhere;
  }
  .pd-file-btn:hover { color: var(--pd-link-hover); }
  .pd-file-note { color: var(--pd-fg-2); font-size: 13.5px; white-space: nowrap; }
  .pd-dropped-list {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13.5px;
    color: var(--pd-fg-2);
  }
  .pd-undo-box {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 4px 6px 4px 14px;
    border-radius: 10px;
    background: var(--pd-code-bg);
  }
  .pd-undo-code {
    font-family: var(--pd-mono);
    font-size: 13px;
    color: var(--pd-fg);
    overflow-wrap: anywhere;
  }
  .pd-undo-copy {
    appearance: none;
    min-height: 44px;
    padding: 0 10px;
    border: 0;
    background: transparent;
    color: var(--pd-link);
    font-size: 14px;
    cursor: pointer;
    flex: none;
  }
  .pd-undo-copy:hover { color: var(--pd-link-hover); }
  .pd-report-grid {
    display: grid;
    grid-template-columns: 112px minmax(0, 1fr);
    column-gap: 20px;
    row-gap: 8px;
    font-size: 14px;
  }
  .pd-report-val { color: var(--pd-fg); overflow-wrap: anywhere; }
  .pd-status { font-size: 12px; color: var(--pd-fg-2); min-height: 16px; }
  .pd-status:empty { display: none; }
  @keyframes dz-draw { from { stroke-dasharray: 0 400; } }
  @keyframes dz-turn { to { rotate: 360deg; } }
  .pd-draw1 { animation: dz-draw 0.8s cubic-bezier(0.2, 0.7, 0.2, 1); }
  .pd-draw2 { animation: dz-draw 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) 0.08s backwards; }
  .pd-draw3 { animation: dz-draw 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) 0.16s backwards; }
  .pd-turn1 { animation: dz-turn 3.2s linear infinite; }
  .pd-turn2 { animation: dz-turn 2.4s linear infinite reverse; }
  .pd-turn3 { animation: dz-turn 1.8s linear infinite; }
  @media (prefers-reduced-motion: reduce) {
    .pd-draw1, .pd-draw2, .pd-draw3, .pd-turn1, .pd-turn2, .pd-turn3, .pd-chev { animation: none; transition: none; }
  }
  @container pd (max-width: 520px) {
    .pd-card { padding: 20px 16px 8px; gap: 22px; }
    .pd-row { grid-template-columns: minmax(0, 1fr); row-gap: 10px; }
    .pd-header { row-gap: 16px; }
    .pd-title { font-size: 28px; line-height: 32px; }
    .pd-reviewers { grid-template-columns: minmax(0, 1fr); gap: 2px; margin: 0 -10px; }
    .pd-prob-detail, .pd-report-grid { grid-template-columns: minmax(0, 1fr); row-gap: 6px; }
    .pd-nav { gap: 2px 16px; }
  }
`;
