(()=>{var Se=`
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
`;var $e=`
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
  .pd-detail-code-col { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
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
`;function e(a,n="",t=null){let i=document.createElement(a);return n&&(i.className=n),t!=null&&(i.textContent=String(t)),i}function V(a,n=null){let t=n||document.getElementById("app");if(!t)return;let i=t.querySelector("#status-line")||document.getElementById("status-line");if(!i){let d=t.querySelector(".shell")||t.appendChild(e("div","shell"));i=e("div","status-line"),i.id="status-line",d.appendChild(i)}i.textContent=a||""}function ee(a,n,t=null){let i=t||document.getElementById("app");if(!i)return;let d=e("div","shell"),l=e("div","hdr");l.appendChild(e("h2","title",a));let r=e("div","badges");r.appendChild(e("span","pill err","ERROR")),l.appendChild(r);let s=e("div","card");s.appendChild(e("p","muted",n)),d.append(l,s),i.replaceChildren(d)}function U(a,n,t=V){if(typeof navigator<"u"&&navigator.clipboard?.writeText){navigator.clipboard.writeText(a).then(()=>t(`Copied ${n}: ${a}`),()=>t(`Copy ready (${n}): ${a}`));return}t(`Copy ready (${n}): ${a}`)}function ie(a){return a==="err"?"err":a==="warn"?"warn":a==="ok"?"ok":""}var Ge="http://www.w3.org/2000/svg";function Z(a,n={},t=null){let i=document.createElementNS(Ge,a);for(let[d,l]of Object.entries(n))i.setAttribute(d,String(l));return t!=null&&(i.textContent=String(t)),i}function Ae(a,n={},t=null){let i=Array.isArray(a?.zones)?a.zones:[],d=Array.isArray(a?.edges)?a.edges:[],l=e("div","card"),r=e("div","card-head");r.appendChild(e("h3","card-title","Boundaries Topology"));let s=d.filter($=>$.violated).length;if(r.appendChild(e("span",`pill ${s>0?"err":"ok"}`,s>0?`${s} violated edge(s)`:`${i.length} zones \xB7 ${d.length} edges`)),l.appendChild(r),i.length===0)return l.appendChild(e("p","empty","No boundary zones declared in .agents/boundaries.json.")),l;let k=Math.max(1,Math.min(4,i.length)),u=160,o=60,h=56,p=20,m=24,S=p*2+k*u+(k-1)*h,T=Math.ceil(i.length/k),z=m*2+T*(o+54),A=new Map;i.forEach(($,F)=>{let L=F%k,H=Math.floor(F/k),w=p+L*(u+h),N=m+H*(o+64);A.set($.id,{x:w,y:N,cx:w+u/2,cy:N+o/2})});let D=e("div","svg-wrap"),_=Z("svg",{viewBox:`0 0 ${S} ${z}`,width:"100%",height:String(Math.min(280,Math.max(140,z))),role:"img","aria-label":"Repository boundary zone topology graph"}),j=Z("defs");for(let[$,F]of[["arrow-ok","var(--ok)"],["arrow-err","var(--err)"]]){let L=Z("marker",{id:$,viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});L.appendChild(Z("path",{d:"M 0 1 L 10 5 L 0 9 z",fill:F})),j.appendChild(L)}_.appendChild(j);let I=i[0].id,P=e("div","pin-box");P.style.marginTop="8px";let G=()=>{let $=i.find(w=>w.id===I)||i[0];P.replaceChildren(),P.appendChild(e("div","pin-title",`Zone: ${$.label} (${$.fileCount??0} files)`));let F=d.filter(w=>w.from===$.id||w.to===$.id);if(F.length>0){let w=e("div","pill-strip");for(let N of F)w.appendChild(e("span",`pill ${N.violated?"err":"ok"}`,`${N.from} -> ${N.to} (${N.count})${N.violated?` [${N.ruleId||"violated"}]`:""}`));P.appendChild(w)}let L=Array.isArray($.files)?$.files.slice(0,12):[],H=w=>n?.setStatus?n.setStatus(w):V(w,t);for(let w of L){let N=typeof w=="string"?w:w.path,O=typeof w=="object"?w.uri:null,K=e("div","file-row"),M=e("button","link-btn",N);M.type="button",M.addEventListener("click",()=>{O&&typeof n?.openFile=="function"?n.openFile(O,N):U(N,"file path",H)}),K.appendChild(M),P.appendChild(K)}($.files||[]).length===0&&P.appendChild(e("p","empty","No matched files in this zone."))};for(let $ of d){let F=A.get($.from),L=A.get($.to);if(!F||!L)continue;let H=L.cx-F.cx,w=Math.min(F.cy,L.cy)-Math.max(22,Math.abs(H)*.14),N=`M ${F.cx} ${F.cy} Q ${(F.cx+L.cx)/2} ${w} ${L.cx} ${L.cy}`,O=$.violated?"var(--err)":"var(--ok)";_.appendChild(Z("path",{d:N,fill:"none",stroke:O,"stroke-width":$.violated?2.4:1.6,...$.violated?{"stroke-dasharray":"5 3"}:{},"marker-end":`url(#${$.violated?"arrow-err":"arrow-ok"})`}));let K=(F.cx+L.cx)/2,M=(F.cy+L.cy)/4+w/2-4;_.appendChild(Z("text",{x:K,y:Math.max(12,M),"text-anchor":"middle",fill:O,"font-size":10,"font-family":"var(--mono)","font-weight":600},$.violated?`VIOLATION x${$.count}`:`${$.count}`))}for(let $ of i){let F=A.get($.id),L=d.some(M=>M.violated&&(M.from===$.id||M.to===$.id)),H=Z("g",{role:"button",tabindex:"0","aria-label":`${$.label} zone (${$.fileCount??0} files)`,style:"cursor: pointer;"}),w=Z("rect",{x:F.x,y:F.y,width:u,height:o,rx:8,fill:"var(--bg-2)",stroke:L?"var(--err)":I===$.id?"var(--accent)":"var(--border)","stroke-width":I===$.id?2:1.4}),N=Z("text",{x:F.cx,y:F.y+24,"text-anchor":"middle",fill:"var(--fg)","font-size":12,"font-weight":600},$.label),O=Z("text",{x:F.cx,y:F.y+42,"text-anchor":"middle",fill:"var(--fg-muted)","font-size":11,"font-family":"var(--mono)"},`${$.fileCount??0} files`);H.append(w,N,O);let K=()=>{I=$.id;for(let M of _.querySelectorAll("rect"))M.setAttribute("stroke","var(--border)"),M.setAttribute("stroke-width","1.4");w.setAttribute("stroke",L?"var(--err)":"var(--accent)"),w.setAttribute("stroke-width","2"),G()};H.addEventListener("click",K),H.addEventListener("keydown",M=>{(M.key==="Enter"||M.key===" ")&&(M.preventDefault(),K())}),_.appendChild(H)}return D.appendChild(_),l.appendChild(D),G(),l.appendChild(P),l}function he(a,n,t,i){let d=e("div","card");d.appendChild(e("h3","card-title",`${n} (${t.length})`)),t.length===0?d.appendChild(e("p","empty","None detected.")):t.slice(0,25).forEach(l=>d.appendChild(i(l))),a.appendChild(d)}function me(a,n,t,i){let d=e("button","link-btn",n);return d.type="button",d.addEventListener("click",()=>{t&&typeof a?.openFile=="function"?a.openFile(t,n):U(n,"file path",i)}),d}function Ee(a,n,t={}){let i=a||document.getElementById("app");if(!i)return;if(!n?.summary){ee("AStack Architecture Audit","Architecture audit failed.",i);return}let d=n.summary,l=t?.hostCaps||{},r=p=>t?.setStatus?t.setStatus(p):V(p,i),s=e("div","shell"),k=e("div","hdr");k.appendChild(e("h2","title","AStack Architecture Audit"));let u=e("div","badges");u.appendChild(e("span",`pill ${n.ok?"ok":"err"}`,n.ok?"PASS":"VIOLATIONS")),u.appendChild(e("span","pill",`${d.filesScanned} files`)),u.appendChild(e("span",`pill ${d.shallowModules>0?"warn":""}`,`${d.shallowModules} shallow`)),u.appendChild(e("span",`pill ${d.gardeningHits>0?"warn":""}`,`${d.gardeningHits} gardening`)),k.appendChild(u),s.appendChild(k),n.topology?.zones?.length>0&&s.appendChild(Ae(n.topology,{...t,setStatus:r},i)),he(s,"Boundary & Banned Pattern Hits",[...n.boundaryViolations||[],...n.bannedHits||[]],p=>{let m=e("div","row"),S=e("div");return S.append(me(t,p.file,p.uri,r),e("div","muted",p.detail)),m.appendChild(S),m}),he(s,"Shallow Module Warnings",n.shallowModules||[],p=>{let m=e("div","row"),S=e("div");return S.append(me(t,p.file,p.uri,r),e("div","muted",p.reason)),m.appendChild(S),m}),he(s,"Gardening Hits",n.gardeningHits||[],p=>{let m=e("div","row"),S=e("div");return S.append(me(t,`${p.file}:${p.line}`,p.uri,r),e("div","muted mono",`[${p.id}] ${p.snippet}`)),m.appendChild(S),m});let o=!n.ok||d.boundaryViolations>0||d.bannedHits>0||d.shallowModules>0||d.gardeningHits>0,h=e("div","actions");if(l?.message&&o&&typeof t?.sendMessage=="function"){let p=e("button","btn primary","Run /correct");p.type="button",p.addEventListener("click",async()=>{try{await t.sendMessage("/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json."),r("Sent /correct prompt.")}catch(m){r(`Could not send message: ${m.message}`)}}),h.appendChild(p)}if(l?.updateModelContext&&typeof t?.updateModelContext=="function"){let p=e("button","btn","Attach audit context");p.type="button",p.addEventListener("click",async()=>{let m=`Architecture Audit (${n.ok?"PASS":"FAIL"}): files=${d.filesScanned}, boundaries=${d.boundaryViolations}, banned=${d.bannedHits}, shallow=${d.shallowModules}, gardening=${d.gardeningHits}.`;try{await t.updateModelContext(m),r("Attached audit context.")}catch(S){r(`Could not attach context: ${S.message}`)}}),h.appendChild(p)}if(h.children.length>0&&s.appendChild(h),!t?.nested){let p=e("div","status-line");p.id="status-line",s.appendChild(p)}i.replaceChildren(s)}var Ue=/<[^>\s][^>]*>/,Re=new WeakMap;function Qe(a,n){let t=Re.get(a);return t||(t={draftText:"",activeCommand:null,activeCopyOnly:!1,newChat:!1,sending:!1,lastError:null,searchQuery:"",expandedStages:new Set(n?[n]:["build"]),showMoreByStage:new Set,composerOpen:!1,focusComposer:!1,redraw:null},Re.set(a,t)),t}function de(a,n){return n?`${a.command||""} ${a.label||""} ${a.description||""} ${a.defaultPrompt||""}`.toLowerCase().includes(n):!0}async function ze(a,{actions:n={},setStatus:t=V,label:i="command",manualOnly:d=!0}={}){let l=String(a||"").trim();if(!l)return{mode:"copy_only",ok:!1};let r=!!(n?.hostCaps?.message&&typeof n?.sendMessage=="function"),s=n?.h2Policy?.manualOnlySkills??"copy_only";if(!r||d&&s==="copy_only")return U(l,i,t),{mode:"copy_only",ok:!0};t(`Sending ${i} to chat...`);try{let u=await n.sendMessage(l);if(u&&u.isError===!0)throw new Error(u.errorMessage||"Host rejected message");return t(`Sent ${i} to chat.`),{mode:"sent",ok:!0}}catch(u){return U(l,i,o=>t(`Could not send (${u?.message||"host error"}). ${o}`)),{mode:"copy_fallback",ok:!1,error:u?.message||"host error"}}}function be(a,n={},t={},i={}){let d=a||document.getElementById("app");if(!d)return;let l=!!i?.compact,r=g=>t?.setStatus?t.setStatus(g):V(g,d),s=t?.stateKey||d,k=Array.isArray(n?.stages)?n.stages:[],u=n?.activeStageId||k[0]?.id||"build",o=Qe(s,u),h=!!(t?.hostCaps?.message&&typeof t?.sendMessage=="function"),p=!!(t?.hostCaps?.updateModelContext&&typeof t?.updateModelContext=="function"),m=new Set;for(let g of k)for(let v of[...g.primary??[],...g.autoSubCommands??[],...g.moreCommands??[]])v?.dispatchMode==="copy_only"&&v?.command&&m.add(String(v.command).trim().toLowerCase());let S=g=>{let v=/(?:^|\s)(\/[a-z][a-z0-9_-]*)/gi,E;for(;(E=v.exec(String(g||"")))!==null;)if(m.has(E[1].toLowerCase()))return!0;return!1},T=g=>!h||g?.dispatchMode==="copy_only"?"copy_only":g?.dispatchMode==="instant"?"instant":"compose",z=null,A=null,D=null,_=null,j=null,I=null,P=null,G=()=>{let g=!!o.draftText.trim();z&&(z.disabled=o.sending||!g||!h),A&&(A.disabled=o.sending||!g),D&&(D.disabled=o.sending||!g||!p),_&&(_.disabled=!g),j&&(j.disabled=o.sending||!g&&!o.lastError)},$=async(g,v,E)=>{let R=String(g||"").trim();if(!(!R||o.sending||!h)){o.sending=!0,o.lastError=null,(o.redraw||M)();try{let c=E?{meta:{"com.google.antigravity/message":{target:"new"}}}:{},y=await t.sendMessage(R,c);if(y&&y.isError===!0)throw new Error(y.errorMessage||"Host rejected message");o.sending=!1,o.draftText="",o.activeCommand=null,o.activeCopyOnly=!1,o.lastError=null,l&&(o.composerOpen=!1),(o.redraw||M)(),r(E?`Started new chat with ${v||"command"}`:`Sent ${v||"command"} to chat`)}catch(c){o.sending=!1,o.draftText=R,o.activeCommand=v||o.activeCommand,o.composerOpen=!0,o.lastError=c?.message||"Could not dispatch message",(o.redraw||M)(),r(`Could not send to chat (${o.lastError}). Copy fallback ready.`)}}},F=g=>{let v=g?.command?`${g.command} `:"";o.draftText=g?.defaultPrompt||v,o.activeCommand=g?.command||null,o.activeCopyOnly=T(g)==="copy_only",o.composerOpen=!0,o.lastError=null,o.focusComposer=!0,(o.redraw||M)()},L=(g,v,E=!1)=>{if(!g||o.sending)return;if(E){F(g);return}let R=T(g);if(R==="copy_only"){U(g.defaultPrompt||g.command,g.command||"command",r);return}if(R==="instant"&&!v?.shiftKey){let c=!l||o.composerOpen||!!o.draftText||!!o.lastError;$(g.defaultPrompt||g.command,g.command,c?o.newChat:!1);return}F(g)},H=g=>{let v=T(g),E=g?.dispatchMode==="copy_only"?"Copy for /":v==="copy_only"?"Copy":v==="instant"?"Send":"...",R=[g.description||g.command];v==="instant"?R.push("Click to send now. Shift+Click to edit first."):v==="compose"?R.push("Opens in command composer before sending."):R.push("Copies prompt for Antigravity native / menu.");let c=e("button",`cmd-pill cmd-mode-${v}`);return c.type="button",c.disabled=o.sending,c.dataset.command=g.command,c.dataset.dispatchMode=v,c.title=R.join(" \u2014 "),c.setAttribute("aria-label",`${g.label||g.command} (${E})`),c.appendChild(e("span","mono cmd-pill-name",g.label||g.command)),c.appendChild(e("span","cmd-pill-badge",E)),c.addEventListener("click",y=>L(g,y,!1)),c},w=g=>{let v=T(g),E=e("div","cmd-preset"),R=e("div","cmd-preset-head"),c=e("div","cmd-preset-info");c.appendChild(e("span","cmd-preset-title",g.label||g.command)),g.command&&g.label!==g.command&&c.appendChild(e("code","mono cmd-preset-cmd",g.command)),R.appendChild(c);let y=e("div","cmd-preset-actions"),b=v==="copy_only"?g?.dispatchMode==="copy_only"?"Copy for /":"Copy":v==="instant"?"Run":"Compose",f=e("button",`btn btn-sm ${v==="instant"?"primary":""}`.trim(),b);if(f.type="button",f.disabled=o.sending,f.dataset.presetId=g.id,f.addEventListener("click",C=>L(g,C,!1)),y.appendChild(f),v!=="compose"){let C=e("button","btn btn-sm","Edit");C.type="button",C.disabled=o.sending,C.setAttribute("aria-label",v==="copy_only"?`Edit ${g.label||g.command} before copying`:`Edit ${g.label||g.command} before sending`),C.addEventListener("click",x=>L(g,x,!0)),y.appendChild(C)}return R.appendChild(y),E.appendChild(R),g.description&&E.appendChild(e("div","cmd-preset-desc",g.description)),E},N=()=>{let g=!h||o.activeCopyOnly,v=()=>!h||o.activeCopyOnly||S(o.draftText),E=()=>{let x=o.draftText.trim();x&&U(x,o.activeCommand||x.split(/\s+/)[0]||"command",B=>r(h?`${B} (use Antigravity native / menu)`:B))},R=e("div","cmd-composer");if(o.activeCommand||o.lastError){let x=e("div","cmd-composer-meta");o.activeCommand&&x.appendChild(e("span","pill ok mono",o.activeCommand)),o.lastError&&x.appendChild(e("span","pill err",`Send failed: ${o.lastError}`)),R.appendChild(x)}let c=e("div","cmd-input-row"),y=e("input","cmd-input");if(y.type="text",y.value=o.draftText,y.disabled=o.sending,y.placeholder=g?"Edit manual /command to copy to clipboard...":"Type a /command or click a pill below...",y.setAttribute("aria-label",g?"Command prompt to copy for native slash menu":"Command prompt to send to chat"),y.addEventListener("input",x=>{o.draftText=x.target.value,G()}),y.addEventListener("keydown",x=>{x.key==="Enter"&&!x.shiftKey?(x.preventDefault(),v()?E():$(o.draftText,o.activeCommand||o.draftText.split(/\s+/)[0],o.newChat)):x.key==="Escape"&&(x.preventDefault(),o.draftText="",o.activeCommand=null,o.activeCopyOnly=!1,o.lastError=null,l&&(o.composerOpen=!1),(o.redraw||M)())}),I=y,c.appendChild(y),g){let x=e("button","btn primary cmd-copy-primary-btn",h?"Copy for /":"Copy");x.type="button",x.addEventListener("click",E),A=x,z=null,c.appendChild(x)}else{let x=e("button","btn primary cmd-send-btn",o.sending?"Sending...":"Send");x.type="button",x.addEventListener("click",()=>{if(v()){E();return}$(o.draftText,o.activeCommand||o.draftText.split(/\s+/)[0],o.newChat)}),z=x,A=null,c.appendChild(x)}R.appendChild(c);let b=e("div","cmd-controls");if(!g){let x=e("label","cmd-checkbox"),B=document.createElement("input");B.type="checkbox",B.checked=o.newChat,B.disabled=o.sending,B.addEventListener("change",q=>{o.newChat=!!q.target.checked}),x.appendChild(B),x.appendChild(document.createTextNode(" New chat")),b.appendChild(x)}if(p){let x=e("button","btn btn-sm cmd-attach-btn","Attach context");x.type="button",x.addEventListener("click",async()=>{let B=o.draftText.trim();if(!B||o.sending)return;o.sending=!0,(o.redraw||M)();let q="Attached command context to next chat turn.";try{let Q=await t.updateModelContext(B);if(Q&&Q.isError===!0)throw new Error(Q.errorMessage||"Host rejected context update")}catch(Q){q=`Could not attach context: ${Q?.message||"host error"}`}finally{o.sending=!1,(o.redraw||M)(),r(q)}}),D=x,b.appendChild(x)}else D=null;let f=e("button",`btn btn-sm cmd-copy-btn ${o.lastError?"cmd-copy-alert":""}`.trim(),"Copy");f.type="button",f.addEventListener("click",()=>{let x=o.draftText.trim();x&&U(x,o.activeCommand||"command",r)}),_=f,b.appendChild(f);let C=e("button","btn btn-sm cmd-clear-btn","Clear");return C.type="button",C.addEventListener("click",()=>{o.draftText="",o.activeCommand=null,o.activeCopyOnly=!1,o.lastError=null,l&&(o.composerOpen=!1),(o.redraw||M)()}),j=C,b.appendChild(C),R.appendChild(b),G(),R},O=(g,v,{primary:E,autoSubs:R,moreCmds:c,forceShowMore:y,onToggleMore:b})=>{if(E.length>0){let f=e("div","cmd-pills");for(let C of E)f.appendChild(H(C));g.appendChild(f)}if(R.length>0){g.appendChild(e("div","cmd-sublabel","Triggered automatically"));let f=e("div","cmd-pills");for(let C of R)f.appendChild(H(C));g.appendChild(f)}if(c.length>0){let f=y||o.showMoreByStage.has(v),C=e("button","btn btn-sm cmd-more-toggle",f?`Hide extra (${c.length})`:`More commands (${c.length})`);if(C.type="button",C.setAttribute("aria-expanded",String(f)),C.addEventListener("click",()=>{o.showMoreByStage.has(v)?o.showMoreByStage.delete(v):o.showMoreByStage.add(v),b()}),g.appendChild(C),f){let x=e("div","cmd-pills");for(let B of c)x.appendChild(H(B));g.appendChild(x)}}},K=g=>{let v=o.searchQuery.trim().toLowerCase(),E=document.createDocumentFragment(),R=(n?.delegateMenu??[]).filter(f=>de(f,v));if(R.length>0){let f=e("div","card");f.appendChild(e("h3","card-title","Delegate"));let C=e("div","cmd-preset-list");for(let x of R)C.appendChild(w(x));f.appendChild(C),E.appendChild(f)}let c=n?.colleagueReview,y=[...c?.primary?[c.primary]:[],...c?.presets??[],...c?.manualChecks??[]].filter(f=>de(f,v));if(y.length>0){let f=e("div","card");f.appendChild(e("h3","card-title","Review PR Presets"));let C=e("div","cmd-preset-list");for(let x of y)C.appendChild(w(x));f.appendChild(C),E.appendChild(f)}let b=0;for(let f of k){let C=(f.primary??[]).filter(Y=>de(Y,v)),x=(f.autoSubCommands??[]).filter(Y=>de(Y,v)),B=(f.moreCommands??[]).filter(Y=>de(Y,v)),q=(f.examples??[]).filter(Y=>de(Y,v)),Q=C.length+x.length+B.length+q.length;if(v&&Q===0)continue;b+=1;let le=v?!0:o.expandedStages.has(f.id),re=e("details","cmd-accordion");le&&(re.open=!0);let oe=e("summary");oe.appendChild(e("span","",f.title||f.id));let ae=e("span","badges");f.id===u&&ae.appendChild(e("span","pill ok","ACTIVE")),ae.appendChild(e("span","pill",`${C.length+x.length+B.length} cmds`)),oe.appendChild(ae),oe.addEventListener("click",Y=>{Y.preventDefault(),o.expandedStages.has(f.id)?o.expandedStages.delete(f.id):o.expandedStages.add(f.id),re.open=o.expandedStages.has(f.id)}),re.appendChild(oe);let pe=e("div","cmd-stage-body");if(O(pe,f.id,{primary:C,autoSubs:x,moreCmds:B,forceShowMore:!!v,onToggleMore:()=>K(g)}),q.length>0){pe.appendChild(e("div","cmd-sublabel","Ready prompts"));let Y=e("div","cmd-preset-list");for(let Ve of q)Y.appendChild(w(Ve));pe.appendChild(Y)}re.appendChild(pe),E.appendChild(re)}if(v&&R.length===0&&y.length===0&&b===0){let f=e("div","card");f.appendChild(e("p","empty",`No commands match "${o.searchQuery}".`)),E.appendChild(f)}g.replaceChildren(E)},M=()=>{let g=e("div",l?"cmd-strip card":"cmd-full");if(h||g.appendChild(e("div","cmd-banner","Host does not advertise ui/message. Clicking any command copies it to your clipboard.")),l){let v=k.find(R=>R.id===u)||k[0],E=e("div","card-head");if(E.appendChild(e("h3","card-title",v?`Quick Commands \xB7 ${v.title}`:"Quick Commands")),typeof i?.onOpenAll=="function"){let R=e("button","btn btn-sm","All commands");R.type="button",R.addEventListener("click",()=>i.onOpenAll()),E.appendChild(R)}g.appendChild(E),v?O(g,v.id,{primary:v.primary??[],autoSubs:v.autoSubCommands??[],moreCmds:v.moreCommands??[],forceShowMore:!1,onToggleMore:M}):g.appendChild(e("p","empty","Command catalog unavailable.")),(o.composerOpen||o.draftText||o.lastError)&&g.appendChild(N())}else{g.appendChild(N());let v=e("div","cmd-search-wrap"),E=e("input","cmd-search");E.type="search",E.value=o.searchQuery;let R=new Set(k.flatMap(c=>[...c.primary??[],...c.autoSubCommands??[],...c.moreCommands??[]].map(y=>y.command))).size;E.placeholder=R>0?`Filter ${R} commands by name or description...`:"Filter commands by name or description...",E.setAttribute("aria-label","Filter commands"),E.addEventListener("input",c=>{o.searchQuery=c.target.value,P&&K(P)}),v.appendChild(E),g.appendChild(v),P=e("div","cmd-sections"),K(P),g.appendChild(P)}if(t?.nested)d.replaceChildren(g);else{let v=e("div","shell");v.appendChild(g);let E=e("div","status-line");E.id="status-line",v.appendChild(E),d.replaceChildren(v)}if(o.focusComposer&&I){o.focusComposer=!1;let v=I,E=()=>{typeof v.focus=="function"&&v.focus();let R=Ue.exec(v.value||"");if(typeof v.setSelectionRange=="function")if(R)v.setSelectionRange(R.index,R.index+R[0].length);else{let c=(v.value||"").length;v.setSelectionRange(c,c)}};v.isConnected===!1&&typeof queueMicrotask=="function"?queueMicrotask(E):E()}};o.redraw=typeof t?.onRequestRedraw=="function"?t.onRequestRedraw:M,M()}function Ye(a){return a==="pass"?"ok":a==="warn"?"warn":""}function xe(a,n={},t={}){let i=a||document.getElementById("app");if(!i)return;if(!n||!Array.isArray(n.checks)){ee("AStack Workspace Doctor","Workspace diagnostics unavailable.",i);return}let d=o=>t?.setStatus?t.setStatus(o):V(o,i),l=e("div","shell"),r=e("div","hdr");r.appendChild(e("h2","title",`Workspace Doctor \xB7 ${n.workspace||"repo"}`));let s=e("div","badges");s.appendChild(e("span",`pill ${n.ok?"ok":"warn"}`,n.ok?"HEALTHY":"WARNINGS")),s.appendChild(e("span","pill",`${n.checks.length} checks`)),typeof n.staleWorktrees=="number"&&s.appendChild(e("span",`pill ${n.staleWorktrees>0?"warn":""}`.trim(),`${n.staleWorktrees} extra worktree(s)`)),r.appendChild(s),l.appendChild(r);let k=e("div","card");k.appendChild(e("h3","card-title","Diagnostic Checks"));for(let o of n.checks){let h=e("div","row"),p=e("div","signal-info"),m=e("div","signal-head");m.appendChild(e("span",`pill ${ie(Ye(o.status))}`.trim(),String(o.status||"info").toUpperCase())),m.appendChild(e("span","mono",o.id)),p.appendChild(m),o.detail&&p.appendChild(e("div","muted",o.detail)),h.appendChild(p),k.appendChild(h)}l.appendChild(k);let u=e("div","card");if(u.style.display=n._scaffoldResult?"block":"none",n._scaffoldResult){let o=n._scaffoldResult;u.appendChild(e("h3","card-title","Scaffold Output"));let h=Array.isArray(o.created)?o.created:[],p=Array.isArray(o.skipped)?o.skipped:[];u.appendChild(e("div","row",`Created (${h.length}): ${h.join(", ")||"none"}`)),u.appendChild(e("div","row muted",`Skipped (${p.length}): ${p.join(", ")||"none"}`))}if(l.appendChild(u),typeof t?.callTool=="function"&&t?.mode!=="sidecar"&&t?.readOnly!==!0){let o=e("div","actions"),h=e("button","btn primary","Scaffold Repo Policies");h.type="button",h.addEventListener("click",async()=>{h.disabled=!0,d("Scaffolding .agents policies...");try{let p=await t.callTool("scaffold_repo_policies",n.cwd?{cwd:n.cwd}:{});if(p?.isError){let S=p.content?.find(T=>T?.type==="text")?.text||"Scaffold failed.";h.disabled=!1,d(S);return}let m=p?.structuredContent??{created:[],skipped:[]};xe(i,{...n,_scaffoldResult:m},t),d(`Policies scaffolded: ${(m.created||[]).length} created, ${(m.skipped||[]).length} skipped.`)}catch(p){h.disabled=!1,d(`Scaffold failed: ${p.message}`)}}),o.appendChild(h),l.appendChild(o)}if(!t?.nested){let o=e("div","status-line");o.id="status-line",l.appendChild(o)}i.replaceChildren(l)}function Te(a,n={},t={}){let i=a||document.getElementById("app");if(!i)return;let d=u=>t?.setStatus?t.setStatus(u):V(u,i),l=n?.intent??(n?.goal?n:null),r=e("div","shell"),s=e("div","hdr");s.appendChild(e("h2","title","Pre-Write Intent Card"));let k=e("div","badges");if(l?(k.appendChild(e("span","pill",l.category||"core")),k.appendChild(e("span",`pill ${n.wideScope?"warn":"ok"}`,n.wideScope?"Wide Scope":"Scoped")),l.predictedRisk!==void 0&&l.predictedRisk!==null&&k.appendChild(e("span","pill",`Risk: ${l.predictedRisk}`))):k.appendChild(e("span","pill","Unregistered")),s.appendChild(k),r.appendChild(s),l){let u=e("div","card");u.appendChild(e("h3","card-title","Goal & Scope")),u.appendChild(e("p","banner-line",l.goal||"")),n.wideScopeReason&&u.appendChild(e("div","muted",`Scope note: ${n.wideScopeReason}`));let o=Array.isArray(l.affectedGlobs)?l.affectedGlobs:[],h=e("div","pill-strip");for(let p of o)h.appendChild(e("span","pill mono",p));if(u.appendChild(h),r.appendChild(u),Array.isArray(l.assumptions)&&l.assumptions.length>0){let p=e("div","card");p.appendChild(e("h3","card-title",`Assumptions (${l.assumptions.length})`));let m=e("ul","dropped-list");for(let S of l.assumptions)m.appendChild(e("li","",S));p.appendChild(m),r.appendChild(p)}if(Array.isArray(l.edgeCases)&&l.edgeCases.length>0){let p=e("div","card");p.appendChild(e("h3","card-title",`Edge Cases (${l.edgeCases.length})`));let m=e("ul","dropped-list");for(let S of l.edgeCases)m.appendChild(e("li","",S));p.appendChild(m),r.appendChild(p)}if(l.rollbackPlan){let p=e("div","intent-strip"),m=e("div","intent-left");m.appendChild(e("strong","","Rollback:")),m.appendChild(e("code","rollback-code",l.rollbackPlan));let S=e("button","btn btn-sm","Copy");S.type="button",S.addEventListener("click",()=>U(l.rollbackPlan,"rollback command",d)),p.append(m,S),r.appendChild(p)}}else{let u=e("div","card");u.appendChild(e("p","empty","No Intent Card declared for this session yet.")),r.appendChild(u)}if(!t?.nested){let u=e("div","status-line");u.id="status-line",r.appendChild(u)}i.replaceChildren(r)}var Xe="http://www.w3.org/2000/svg",Fe=[{key:"verifier",label:"Correctness",ringIndex:0},{key:"critic",label:"Design",ringIndex:1},{key:"security",label:"Security",ringIndex:2}],Ze=[{r:47,openDash:"230 65.3",staleDash:"12 9.09",rot:-10,drawCls:"pd-draw1",turnCls:"pd-turn1"},{r:33,openDash:"162 45.3",staleDash:"12 8.73",rot:190,drawCls:"pd-draw2",turnCls:"pd-turn2"},{r:19,openDash:"92 27.4",staleDash:"11 8.9",rot:75,drawCls:"pd-draw3",turnCls:"pd-turn3"}],Je=[{r:12,openDash:"58 17.4",staleDash:"4.4 3.14",rot:-10},{r:7.8,openDash:"36.5 12.5",staleDash:"4 3",rot:190},{r:3.6,openDash:"15.5 7.1",staleDash:"3.2 2.45",rot:75}],ve={defect_blocked:"Not safe to merge yet",stale_evidence:"Check it again",policy_gate:"Good so far. Your turn.",ready_to_ship:"Safe to merge"},et=["zero","one","two","three"];function te(a,n,t=`${n}s`){return`${a} ${a===1?n:t}`}function fe(a,n=!1){let t=et[a]??String(a);return n?t.charAt(0).toUpperCase()+t.slice(1):t}function ce(a){return a.length===0?"":a.length===1?a[0]:a.length===2?`${a[0]} and ${a[1]}`:`${a.slice(0,-1).join(", ")}, and ${a[a.length-1]}`}function ne(a){return String(a||"").replace(/\\/g,"/").replace(/^\.\//,"").trim()}function ue(a){let n=ne(a);if(!n)return"";let t=n.lastIndexOf("/");return t>=0?n.slice(t+1):n}function Me(a,n=48){let t=String(a||"").replace(/\s+/g," ").trim();return t?t.length<=n?t:`${t.slice(0,n-1).replace(/\s+\S*$/,"").trim()||t.slice(0,n-1).trim()}...`:""}function X(a){let n=String(a||"").replace(/\s+/g," ").trim();return n?/[.!?]$/.test(n)?n:`${n}.`:""}function ye(a){let n=String(a||"").trim();return n?/^[A-Z]{2,}/.test(n)||/^REVIEW\.md/.test(n)||/^\./.test(n)?n:n.charAt(0).toLowerCase()+n.slice(1):""}function J(a,n={}){let t=typeof document.createElementNS=="function"?document.createElementNS(Xe,a):document.createElement(a);for(let[i,d]of Object.entries(n))d!=null&&t.setAttribute(i,String(d));return t}function tt(a,n){let t=a.header?.branchName?String(a.header.branchName).trim():"";if(t)return{prefix:"AStack PR dossier",detail:t,mono:!0,snapshotBadge:n};let i=Me(a.intentStrip?.goal,48);if(i)return{prefix:"AStack PR dossier",detail:i,mono:!1,snapshotBadge:n};let d=a.header?.shortHead&&a.header.shortHead!=="none"?a.header.shortHead:"";return{prefix:"AStack PR dossier",detail:d||null,mono:!!d,snapshotBadge:n}}function rt(a,n,t,i){let d=!!n?.attached,l=!!n?.stale,r=String(n?.status||""),s=Number(n?.blockingCount??0),k=Number(n?.totalCount??0);return l||t==="stale_evidence"&&d?{ringState:"stale",statusText:"Out of date",attached:d}:d?n?.tone==="err"||s>0||r==="FAIL"||r==="oppose"?{ringState:"blocked",statusText:"Says no",attached:!0}:r==="concerns"||r==="PASS_WITH_NOTES"||k>0&&s===0?{ringState:"notes",statusText:"Has notes",attached:!0}:{ringState:"passed",statusText:"Says yes",attached:!0}:a.key==="security"&&(t==="ready_to_ship"||t==="policy_gate"&&!i)?{ringState:"skipped",statusText:"Not needed",attached:!1}:{ringState:"not_run",statusText:"Not run",attached:!1}}var nt=new Set(["the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","has","use","with","this","that","from","into"]);function _e(a){return new Set(String(a||"").toLowerCase().replace(/[^a-z0-9_]+/g," ").split(/\s+/).filter(n=>n.length>=3&&!nt.has(n)))}function ot(a,n){let t=_e(a),i=_e(n),d=0;for(let l of t)i.has(l)&&(d+=1);return d>=2}function we(a){let n=String(a.title||"").trim(),t=String(a.detail||"").trim();return a.axis==="critic"&&t&&n.length<=32&&!/\s/.test(n)?t:n||t||"Review issue"}function Be(a){return[a?.title,a?.detail,a?.evidence].filter(Boolean).join(" ")}function at(a,n){if(a.items.some(d=>d.axis===n.axis))return a.file&&n.file&&a.file===n.file&&a.line===n.line&&we(a.items[0]).toLowerCase()===we(n).toLowerCase();if(!a.file||!n.file||a.file!==n.file)return!1;let t=!!(a.ruleRef&&n.ruleRef&&a.ruleRef===n.ruleRef),i=ot(Be(a.items[0]),Be(n));return!t&&!i?!1:a.line&&n.line?Math.abs(a.line-n.line)<=5:!a.line&&!n.line}function De(a){let n={verifier:0,security:1,critic:2};return[...a].sort((t,i)=>{let d=(i.blocking?1:0)-(t.blocking?1:0);return d!==0?d:(n[t.axis]??9)-(n[i.axis]??9)})}function it(a){for(let n of De(a)){let t=we(n);if(t)return X(t)}return"Review issue found."}function dt(a){for(let n of De(a)){let t=String(n.suggestedFix||"").trim();if(t)return X(t)}return"Fix this issue and run the check again."}function lt(a,n){let t=n.toLowerCase(),i=[],d=new Set;for(let r of a)for(let s of[r.detail,r.evidence]){let k=String(s||"").trim();if(!k)continue;let u=k.toLowerCase();u===t||d.has(u)||(d.add(u),i.push(X(k)))}if(i.length>0)return i.slice(0,2).join(" ");let l=a.map(r=>r.id).filter(Boolean);return l.length>0?`Flagged under ${l.join(", ")}.`:"Reported during review."}function st(a,n){let t=Array.isArray(a.reviewSummary?.items)?a.reviewSummary.items:[],i=[];for(let l of t){let r=ne(l.file),s=Number.isInteger(l.line)&&l.line>0?l.line:null,k={...l,file:r,line:s},u=i.find(o=>at(o,k));u?(u.items.push(k),!u.line&&s&&(u.line=s),!u.uri&&l.uri&&(u.uri=l.uri)):i.push({file:r,line:s,uri:l.uri||null,ruleRef:l.ruleRef||null,items:[k]})}let d=i.map((l,r)=>{let s=Fe.filter(A=>l.items.some(D=>D.axis===A.key)),k=s.map(A=>A.label),u=s.map(A=>A.key),o=it(l.items),h=dt(l.items),p=lt(l.items,o),m=ue(l.file),S=m?`${m}${l.line?`:${l.line}`:""}`:null,T=l.file?`${l.file}${l.line?`:${l.line}`:""}`:null,z=k.length===3?"Found by all three reviewers":k.length>0?`Found by ${k.join(" and ")}`:"Found by automated checks";return{id:l.items[0]?.id||`P-${r+1}`,title:o,by:z,fix:h,tech:p,file:l.file||null,line:l.line||1,uri:l.uri||null,where:S,fullWhere:T,reviewers:k,reviewerKeys:u,blocking:l.items.some(A=>!!A.blocking)}});if(n==="defect_blocked"&&!d.some(l=>l.blocking)){let l=[];a.proveTest?.attached&&a.proveTest.status==="FAILED"&&l.push({id:"PROVE-TEST",title:"Tests still pass even without the implementation change.",by:"Found by automated checks",fix:"Add or tighten tests so they fail when the new behavior is removed.",tech:X(a.proveTest.reason||"Disposable-worktree prove-test check failed."),file:null,line:1,uri:null,where:null,fullWhere:null,reviewers:[],reviewerKeys:[],blocking:!0});for(let r of a.signals||[]){if(r.tone!=="err"||r.id==="critic_opposed"||r.id==="security_failed"||r.id==="prove_test_failed")continue;let s=ue(r.file);l.push({id:r.id,title:X(r.evidence||`Guardrail ${r.id} tripped`),by:"Found by automated checks",fix:"Resolve the failing guardrail and check again.",tech:`Signal ${r.id}${r.evidence?`: ${r.evidence}`:""}.`,file:ne(r.file)||null,line:r.line||1,uri:r.uri||null,where:s?`${s}:${r.line||1}`:null,fullWhere:r.file?`${ne(r.file)}:${r.line||1}`:null,reviewers:[],reviewerKeys:[],blocking:!0})}if(l.length===0)for(let r of a.guardrails||[])r.tone==="err"&&l.push({id:r.id,title:X(`${r.label} failed`),by:"Found by automated checks",fix:"Resolve this policy check and run the check again.",tech:X(r.detail||`${r.label} failed`),file:null,line:1,uri:null,where:null,fullWhere:null,reviewers:[],reviewerKeys:[],blocking:!0});d=[...l,...d]}return d.sort((l,r)=>l.blocking!==r.blocking?l.blocking?-1:1:l.reviewers.length!==r.reviewers.length?r.reviewers.length-l.reviewers.length:String(l.file||"").localeCompare(String(r.file||""))||(l.line||0)-(r.line||0)),d}function pt(a,n,t){let i=Me(a.intentStrip?.goal,110);if(n==="stale_evidence")return!!(a.verifier?.stale||a.critic?.stale||a.security?.stale||a.proveTest?.stale)?"You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong.":"No check has run on this commit yet. Run the check so the reviewers can inspect your latest code.";if(n==="policy_gate"){let r=i?`${X(i)} `:"";if(t)return`${r}It touches the code that limits what agents can do, and only a person can approve that.`;let s=Number(a.header?.riskTier??1);return`${r}Tier ${s} changes require a person to review and approve before merging.`}if(n==="ready_to_ship"){let r=Number(a.reading?.totalFiles??0);return i?`${X(i)} ${r>0?`All ${te(r,"file")} passed review with no problems.`:"All checks passed with no problems."}`:X(a.decision?.why||`All ${te(r,"file")} passed review with no problems.`)}let d=String(a.decision?.why||"").trim(),l;if(/^outside intent scope:/i.test(d)){let r=Number(a.intentStrip?.driftedCount??0);l=r>0?`It changed ${te(r,"file")} outside the plan you set.`:"Some changed files are outside the plan you set."}else l=X(d||"Reviewers found blocking problems that need to be fixed.");return t?`This change decides what agents can do without asking you. ${l}`:l}function ct(a,n,t){let i=a.reading||{},d=Number(i.totalFiles??0),l=new Map;for(let p of n)p.file&&l.set(p.file,(l.get(p.file)||0)+1);let r=new Set;for(let p of a.signals||[])if(p.id==="new_path"){for(let m of String(p.evidence||"").split(",")){let S=ne(m);S&&r.add(S)}p.file&&r.add(ne(p.file))}let s=new Map;for(let p of i.reviewFirst||[]){let m=ne(p.path);s.set(m,{path:m,name:ue(m),line:p.line||1,uri:p.uri||null,tier:Number(p.tier??1),signals:Array.isArray(p.signals)?p.signals:[],additions:Number(p.additions??0),deletions:Number(p.deletions??0),isNew:r.has(m)})}for(let p of i.remainingClusters||[])for(let m of p.files||[]){let S=ne(m.path);s.has(S)||s.set(S,{path:S,name:ue(S),line:m.line||1,uri:m.uri||null,tier:Number(m.tier??0),signals:Array.isArray(m.signals)?m.signals:[],additions:Number(m.additions??0),deletions:Number(m.deletions??0),isNew:r.has(S)})}let k=[],u=new Set;for(let[p,m]of s.entries()){let S=l.get(p)||0;if(S>0||m.tier>=2||m.signals.length>0){u.add(p);let T=[];S>0?T.push(te(S,"problem")):m.signals.includes("touches_governance")||t&&m.tier>=3?T.push("touches agent limits"):m.tier>=2&&T.push(`Tier ${m.tier}`),m.isNew&&T.push("new file"),k.push({...m,problemCount:S,note:T.join(", ")||"flagged"})}}k.sort((p,m)=>m.problemCount-p.problemCount||m.tier-p.tier||p.path.localeCompare(m.path));let o=[...s.values()].filter(p=>!u.has(p.path)),h;return d===0?h="No changed files against the base branch.":k.length>0&&o.length>0?h=`Read ${k.length===1?"this 1":`these ${k.length}`} first. The other ${o.length} ${o.length===1?"has":"have"} no problems.`:k.length>0?h=`Read ${k.length===1?"this file":`these ${k.length} files`} first.`:h=`All ${te(d,"changed file")} ${d===1?"is":"are"} low risk.`,{totalFiles:d,label:te(d,"file"),summary:h,priorityFiles:k,otherFiles:o}}function ft(a){let n={review_md:"REVIEW.md rules",risk_policy:"risk policy",test_integrity:"test integrity",intent_scope:"scope",trust_boundaries:"trust boundaries",freshness:"freshness"},t=[],i=[],d=[];for(let u of a.guardrails||[]){let o=n[u.id]||ye(u.label);u.tone==="err"||u.status==="FAIL"?t.push(u.detail?`${u.label} (${ye(u.detail)})`:u.label):u.tone==="warn"?i.push(u.detail?`${o} (${ye(u.detail)})`:o):d.push(o)}a.proveTest?.attached&&(a.proveTest.status==="FAILED"?t.push("proof that the tests catch this change"):a.proveTest.stale?i.push("proof that the tests catch this change (out of date)"):a.proveTest.status==="PROVEN"&&d.push("proof that the tests catch this change"));let l;t.length>0?l=`${t.length===1?"One check":`${fe(t.length,!0)} checks`} failed: ${ce(t)}.`:i.length>0?l=`${i.length===1?"One check needs attention":`${fe(i.length,!0)} checks need attention`}: ${ce(i)}.`:d.length>0?l=`All ${d.length} automated checks passed.`:l="No automated checks recorded yet.";let r="";d.length>0&&(t.length>0||i.length>0)?r=`The other ${d.length} passed: ${ce(d)}.`:d.length>0&&(r=`Checked: ${ce(d)}.`);let s=Array.isArray(a.verifier?.dropped)?a.verifier.dropped:[],k=a.trustSummary?.autoMergeReason?X(a.trustSummary.autoMergeReason):null;return{lead:l,sub:r,dropped:s,trustLine:k}}function Le(a,{snapshotBadge:n=null}={}){let t=a?.viewModel,i=t.decision?.mode||"policy_gate",d=Array.isArray(t.signals)?t.signals:[],l=!!(t.trustSummary?.category==="governance"||d.some(w=>w.id==="touches_governance")),r=!!(l||t.security?.attached||d.some(w=>w.id==="security_failed"||w.id==="bundled_sidecar_permissions")),s=st(t,i),k={verifier:t.verifier?{attached:!!t.verifier.attached,status:t.verifier.verdict||(t.verifier.attached?"PENDING":"NOT RUN"),tone:t.verifier.verdictTone||"neutral",stale:!!t.verifier.stale,blockingCount:Number(t.verifier.counts?.important??0),totalCount:Number(t.verifier.counts?.all??0)}:{},critic:t.critic?{attached:!!t.critic.attached,status:t.critic.position||(t.critic.attached?"PENDING":"NOT RUN"),tone:t.critic.tone||"neutral",stale:!!t.critic.stale,blockingCount:t.critic.position==="oppose"?1:0,totalCount:Array.isArray(t.critic.smells)?t.critic.smells.length:0}:{},security:t.security?{attached:!!t.security.attached,status:t.security.verdict||(t.security.attached?"PENDING":"OPTIONAL"),tone:t.security.tone||"neutral",stale:!!t.security.stale,blockingCount:Number(t.security.importantCount??0),totalCount:Number(t.security.counts?.all??0)}:{}},u=Fe.map(w=>{let N=t.reviewSummary?.axes?.[w.key]||k[w.key]||{},O=rt(w,N,i,r),K=s.filter(M=>M.reviewerKeys.includes(w.key)).length;return{key:w.key,label:w.label,ringIndex:w.ringIndex,ringState:O.ringState,statusText:O.statusText,attached:O.attached,matchingProblems:K,clickable:K>0}}),o=u.filter(w=>w.attached),h;i==="stale_evidence"&&o.length>0?h=`${fe(o.length,!0)} ${o.length===1?"reviewer":"reviewers"} checked an older version.`:o.length===0?h="No reviewers have checked this change yet.":o.length===1?h="One reviewer checked it.":h=`${fe(o.length,!0)} reviewers checked it, each on their own.`;let p=ct(t,s,l),m=ft(t),S=t.intentStrip?.rollbackPlan||t.actions?.rollbackCommand||"git revert HEAD",T=s.filter(w=>w.blocking),z=T.length>0?T.length:s.length,A=new Set;for(let w of T)w.reviewerKeys.includes("verifier")&&A.add("findings.json"),w.reviewerKeys.includes("security")&&A.add("security-findings.json"),w.reviewerKeys.includes("critic")&&A.add("critique.json"),w.reviewerKeys.length===0&&A.add("failing guardrails");let D=[...A],_=D.length>0?`/astack-mode Fix the verified blocking issues (${D.join(", ")}) and re-verify on HEAD.`:"/astack-mode Fix the verified blocking findings and re-verify on HEAD.",j=Number(t.header?.reviewRound??0),I=Number(t.header?.maxReviewRounds??3),P=String(t.header?.roundState||""),G;if(i==="defect_blocked"){let w=P==="escalated"||j>=I?`The agents used all ${I} tries, so they need your OK.`:j>0?`Review try ${j} of ${I}.`:"Run the check again after fixing to verify this commit.";G={lead:z>0?`Fix ${te(z,"problem")}, then check again.`:"Resolve the failing check, then check again.",sub:w,workingLead:z>0?`Fixing ${te(z,"problem")} now.`:"Checking this change now.",workingSub:"This card updates after the next check.",primary:z>0?{id:"fix_all",label:z===1?"Fix this problem":`Fix all ${z}`,prompt:_}:{id:"check_again",label:"Check again"},secondary:s.length>0?{id:"toggle_problems",labelClosed:"See the problems",labelOpen:"Hide the problems"}:null}}else if(i==="stale_evidence")G={lead:"Run the check on your latest code.",sub:o.length>0?"The old answers stay in the full report.":"Checks verify the current commit before merge.",workingLead:"Checking your latest code now.",workingSub:"This card updates when the reviewers finish.",primary:{id:"check_again",label:"Check again"},secondary:s.length>0?{id:"toggle_problems",labelClosed:"See old problems",labelOpen:"Hide old problems"}:null};else if(i==="policy_gate"){let w=p.priorityFiles.length;G={lead:w>0?`Read ${te(w,"file")}, then approve.`:"Review the change, then approve.",sub:l?w>0?`These are the ${w} that touch those limits.`:"Only a person can approve changes to agent limits.":`Tier ${Number(t.header?.riskTier??1)} changes need a person to approve.`,workingLead:"Waiting for your approval.",workingSub:"",primary:w>0?{id:"read_files",label:w===1?"Read the file":`Read the ${w} files`}:{id:"full_report",label:"Full report"},secondary:{id:"approve",label:"Approve"}}}else G={lead:"Nothing to fix.",sub:a?.evidence?.autoMergeEligible??(t.trustSummary?.autoMergeMode==="tier0_opt_in"||t.trustSummary?.autoMergeMode==="earned_trust_l3")?"All checks passed. Open the pull request when you are ready.":"Open the pull request when you are ready.",workingLead:"Ready to open.",workingSub:"",primary:{id:"open_pr",label:"Open the pull request"},secondary:null};let $=t.header||{},F=t.decision||{},L=[{label:"Risk tier",value:`Tier ${$.riskTier??1} (${$.riskLabel||"medium"})`},{label:"Risk score",value:`${Number(F.inherentScore??0).toFixed(2)} -> ${Number(F.residualScore??0).toFixed(2)} (${F.residual||"medium"})`},{label:"Freshness",value:`${$.freshness||"unknown"} (${$.shortHead||"none"})`},{label:"Review round",value:`${j}/${I} (${P||"open"})`}];t.trustSummary?.line&&L.push({label:"Trust",value:t.trustSummary.line});let H=`PR Dossier: ${F.badge||i} (${ve[i]||i}), Tier ${$.riskTier??1} (${$.riskLabel||"medium"}), freshness=${$.freshness||"unknown"}, inherent=${Number(F.inherentScore??0).toFixed(2)}, residual=${Number(F.residualScore??0).toFixed(2)}, problems=${s.length}, round=${j}/${I}.`;return{mode:i,headline:ve[i]||ve.policy_gate,subtitle:tt(t,n),whyText:pt(t,i,l),howLead:h,reviewers:u,problems:s,problemActionCount:z,whatNext:G,footer:{files:p,checks:m,undo:S,fullReport:{canOpenFile:!!(t.actions?.canOpenPrReview&&t.actions?.prReviewUri),prReviewUri:t.actions?.prReviewUri||null,metrics:L,attachSummaryText:H}}}}function Ne(a,n){return a==="blocked"?"var(--pd-err)":a==="stale"||a==="notes"?"var(--pd-warn)":a==="passed"?n==="ready_to_ship"?"var(--pd-ok)":"var(--pd-ring-pass)":a==="skipped"?"var(--pd-ring-skip)":"var(--pd-ring-muted)"}function Pe(a,{working:n=!1,animateDraw:t=!0}={}){let{mode:i,reviewers:d}=a,l=d.some(h=>h.ringState==="blocked"),r=d.every(h=>h.ringState==="blocked"),s=d.every(h=>h.ringState==="stale"),k=d.every(h=>!h.attached),u;n?u="Checking the code now":r?u="Three open rings: all three reviewers said no":s?u="Three dashed rings: every review is out of date":i==="ready_to_ship"?u="Closed green rings with a filled center: safe to merge":i==="policy_gate"?u="Closed rings with an open center: waiting for your approval":l?u=`Reviewer rings: ${d.map(h=>`${h.label} ${h.statusText}`).join(", ")}`:u=`Reviewer rings: ${d.map(h=>`${h.label} ${h.statusText}`).join(", ")}`;let o=J("svg",{class:"pd-hero-rings",width:104,height:104,viewBox:"0 0 104 104",fill:"none","stroke-width":6,role:"img","aria-label":u});return Ze.forEach((h,p)=>{let S=d[p]?.ringState||"not_run",T={cx:52,cy:52,r:h.r,stroke:n?"var(--pd-err)":Ne(S,i)};n||S==="blocked"?(T["stroke-dasharray"]=h.openDash,T["stroke-linecap"]="round",(n||t)&&(T.class=n?h.turnCls:h.drawCls),T.style=`transform-origin: 52px 52px; transform: rotate(${h.rot}deg)`):S==="stale"&&(T["stroke-dasharray"]=h.staleDash,T["stroke-linecap"]="butt"),o.appendChild(J("circle",T))}),!n&&i==="ready_to_ship"?o.appendChild(J("circle",{cx:52,cy:52,r:7,fill:"var(--pd-ok)",stroke:"none"})):!n&&i==="policy_gate"?o.appendChild(J("circle",{cx:52,cy:52,r:6,stroke:"var(--pd-warn)","stroke-width":4,fill:"none"})):!n&&i==="defect_blocked"&&!l?o.appendChild(J("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-err)","stroke-width":4.5,"stroke-dasharray":"32 12","stroke-linecap":"round",fill:"none",style:"transform-origin: 52px 52px; transform: rotate(-35deg)"})):!n&&i==="stale_evidence"&&k&&o.appendChild(J("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-warn)","stroke-width":4,"stroke-dasharray":"6 4",fill:"none"})),o}function ke(a,n,t){let i=J("svg",{class:"pd-mini-ring",width:28,height:28,viewBox:"0 0 28 28",fill:"none","stroke-width":2.4,"aria-hidden":"true"});return Je.forEach((d,l)=>{let r=l===a,s={cx:14,cy:14,r:d.r,stroke:r?Ne(n,t):"var(--pd-ring-muted)"};r&&n==="blocked"?(s["stroke-dasharray"]=d.openDash,s["stroke-linecap"]="round",s.transform=`rotate(${d.rot} 14 14)`):r&&n==="stale"&&(s["stroke-dasharray"]=d.staleDash,s["stroke-linecap"]="butt"),i.appendChild(J("circle",s))}),i}function Ie(a=!1){let n=J("svg",{class:a?"pd-chev pd-chev-open":"pd-chev",width:16,height:16,viewBox:"0 0 16 16",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});return n.appendChild(J("path",{d:"M6 3.5 10.5 8 6 12.5"})),n}var Oe=new WeakMap,ut=new Set(["verifier","critic","security"]);function Ce(a){if(typeof a!="string"||!a.trim())return!1;try{let n=new URL(a);return n.protocol==="file:"&&(n.hostname===""||n.hostname==="localhost")}catch{return!1}}function W(a,n,t){let i=e("button",a,n);return i.type="button",typeof t=="function"&&i.addEventListener("click",t),i}function He(a){typeof a?.scrollIntoView=="function"&&a.scrollIntoView({behavior:"smooth",block:"nearest"})}function je(a,n,t){let i=typeof a?.querySelectorAll=="function"?a.querySelectorAll("button"):[];for(let d of i)if(d?.getAttribute?.(n)===t&&typeof d.focus=="function"){d.focus();return}}function se(a,n,t={},{snapshotBadge:i=null}={}){let d=a||(typeof document<"u"?document.getElementById("app"):null);if(!d)return;if(!n?.evidence){ee("AStack PR Dossier","Could not compile PR dossier.",d);return}if(!n?.viewModel){ee("AStack PR Dossier","Dossier view model unavailable. Re-run /pre-pr.",d);return}let l=t?.stateKey||d,r=Oe.get(l);r||(r={panel:null,pick:-1,who:null,working:!1,copiedKey:null,showAllFiles:!1,showDropped:!1,appliedInitialAxis:null,animatedHero:!1,lastDataStamp:null,keyCleanup:null},Oe.set(l,r));let s=Le(n,{snapshotBadge:i}),k=`${n?.viewModel?.header?.shortHead||""}:${s.mode}:${s.problems.length}:${t?.mode||""}:${i?.label||""}`;r.lastDataStamp!==null&&r.lastDataStamp!==k&&(r.working=!1,r.pick=-1,r.panel=null,r.who=null),r.lastDataStamp=k;let u=!t?.readOnly&&!i&&t?.mode!=="static",o=!i&&t?.mode!=="static";t?.initialAxis&&t.initialAxis!==r.appliedInitialAxis&&(r.appliedInitialAxis=t.initialAxis,ut.has(t.initialAxis)&&(r.panel="problems",r.who=t.initialAxis,r.pick=-1)),typeof r.keyCleanup=="function"&&(r.keyCleanup(),r.keyCleanup=null);let h=c=>t?.setStatus?t.setStatus(c):V(c,d),p=()=>se(d,n,t,{snapshotBadge:i}),m=t?.hostCaps||{},S=null,T=c=>{let y=r.panel===c?null:c;r.panel=y,r.who=null,r.pick=-1,r.copiedKey=null,S=y,p()},z=c=>{r.panel==="problems"&&r.who===c&&!r.working?r.who=null:(r.panel="problems",r.who=c,r.working=!1,S="problems"),r.pick=-1,r.copiedKey=null,p()},A=async(c,y,b)=>{let f=await ze(c,{actions:t,setStatus:h,label:y,manualOnly:!0});if(f?.mode==="sent"&&f?.ok){r.working=!0,r.panel=null,r.who=null,r.pick=-1,r.copiedKey=null,p();return}r.copiedKey=b,p()},D=(c,y,b,f)=>{if(o&&Ce(c)&&typeof t?.openFile=="function"){t.openFile(c,y,b||1);return}U(`${y}:${b||1}`,"file path",h),f&&(r.copiedKey=f,p())},_=e("section","pd-card");_.setAttribute("aria-label","AStack PR dossier");let j=e("div","pd-row pd-header");j.appendChild(Pe(s,{working:r.working,animateDraw:!r.animatedHero})),r.animatedHero=!0;let I=e("div","pd-title-wrap");I.appendChild(e("h1","pd-title",s.headline));let P=e("div","pd-subtitle");if(P.appendChild(e("span","",s.subtitle.prefix)),s.subtitle.detail&&P.appendChild(e("span",s.subtitle.mono?"pd-sub-mono":"pd-sub-text",s.subtitle.detail)),s.subtitle.snapshotBadge?.label){let c=ie(s.subtitle.snapshotBadge.tone);P.appendChild(e("span",`pd-snapshot-pill ${c}`.trim(),s.subtitle.snapshotBadge.label))}I.appendChild(P),j.appendChild(I),_.appendChild(j);let G=e("div","pd-row");G.appendChild(e("h2","pd-label pd-label-why","Why")),G.appendChild(e("p","pd-lead",s.whyText)),_.appendChild(G);let $=e("div","pd-row");$.appendChild(e("h2","pd-label","How we know"));let F=e("div","pd-how-body");F.appendChild(e("p","pd-how-lead",s.howLead));let L=e("div","pd-reviewers");for(let c of s.reviewers){let y=r.panel==="problems"&&r.who===c.key&&!r.working,b=e("span","pd-rev-text");if(b.appendChild(e("span","pd-rev-name",c.label)),b.appendChild(e("span","pd-rev-status",c.statusText)),c.clickable){let f=W(`pd-soft pd-rev-btn${y?" is-active":""}`,null,()=>z(c.key));f.setAttribute("data-pd-reviewer",c.key),f.setAttribute("aria-pressed",String(y)),f.setAttribute("aria-label",`${c.label} ${c.statusText.toLowerCase()}. Show what it found`),f.appendChild(ke(c.ringIndex,c.ringState,s.mode)),f.appendChild(b),L.appendChild(f)}else{let f=e("div","pd-rev-cell");f.setAttribute("data-pd-reviewer",c.key),f.appendChild(ke(c.ringIndex,c.ringState,s.mode)),f.appendChild(b),L.appendChild(f)}}F.appendChild(L),$.appendChild(F),_.appendChild($);let H=e("div","pd-row");H.appendChild(e("h2","pd-label pd-label-next","What next"));let w=e("div","pd-next-body");if(r.working){let c=e("div","pd-next-copy");c.setAttribute("role","status"),c.appendChild(e("p","pd-next-lead",s.whatNext.workingLead)),s.whatNext.workingSub&&c.appendChild(e("p","pd-next-sub",s.whatNext.workingSub)),w.appendChild(c);let y=e("div","pd-btn-row"),b=W("pd-soft pd-btn","Stop",()=>{r.working=!1,p()});y.appendChild(b),w.appendChild(y)}else{let c=e("div","pd-next-copy");c.appendChild(e("p","pd-next-lead",s.whatNext.lead)),s.whatNext.sub&&c.appendChild(e("p","pd-next-sub",s.whatNext.sub)),w.appendChild(c);let y=e("div","pd-btn-row"),b=s.whatNext.primary,f=b.id==="fix_all"||b.id==="check_again"||b.id==="open_pr";if(u||!f){let x=b.label;b.id==="fix_all"&&r.copiedKey==="fix"?x="Fix prompt copied":b.id==="check_again"&&r.copiedKey==="check"?x="Check prompt copied":b.id==="open_pr"&&r.copiedKey==="open_pr"&&(x="Prompt copied");let B=W("pd-go pd-btn",x,()=>{if(b.id==="fix_all")A(b.prompt||"/astack-mode Fix the verified blocking findings and re-verify on HEAD.","/astack-mode fix prompt","fix");else if(b.id==="check_again")A("/pre-pr Re-compile PR dossier and verify HEAD.","/pre-pr","check");else if(b.id==="read_files"){let q=s.footer.files.priorityFiles;o&&q.length===1&&Ce(q[0].uri)&&typeof t?.openFile=="function"?t.openFile(q[0].uri,q[0].path,q[0].line||1):(r.panel="files",r.who=null,r.pick=-1,S="files",p())}else b.id==="full_report"?T("report"):b.id==="open_pr"&&A("/astack-mode Open the pull request for this verified branch.","open PR prompt","open_pr")});B.setAttribute("data-pd-action",b.id),y.appendChild(B)}let C=s.whatNext.secondary;if(C){if(C.id==="toggle_problems"){let x=r.panel==="problems",B=W("pd-soft pd-btn pd-btn-outline",x?C.labelOpen:C.labelClosed,()=>T("problems"));B.setAttribute("data-pd-panel-trigger","problems"),B.setAttribute("aria-expanded",String(x)),y.appendChild(B)}else if(C.id==="approve"&&u){let x=r.copiedKey==="approve"?"Approval copied":C.label,B=W("pd-soft pd-btn pd-btn-outline",x,()=>{A("Approved after reviewing the PR dossier. Ready to merge or open the pull request.","PR approval","approve")});B.setAttribute("data-pd-action","approve"),y.appendChild(B)}}y.children.length>0&&w.appendChild(y)}H.appendChild(w),_.appendChild(H);let N=null;if(r.panel==="problems"&&!r.working){let c=e("div","pd-problems");c.setAttribute("data-pd-panel","problems"),N=c;let y=s.problems.filter(b=>!r.who||b.reviewerKeys.includes(r.who));if(r.who){let b=s.reviewers.find(x=>x.key===r.who),f=e("div","pd-filter-bar");f.appendChild(e("p","pd-filter-text",`${b?.label||r.who} found ${y.length} of the ${s.problems.length}`));let C=W("pd-quiet pd-inline-btn",`Show all ${s.problems.length}`,()=>{r.who=null,r.pick=-1,p()});C.setAttribute("data-pd-action","clear_filter"),f.appendChild(C),c.appendChild(f)}y.length===0?c.appendChild(e("p","pd-empty","No matching problems in this view.")):s.problems.forEach((b,f)=>{if(r.who&&!b.reviewerKeys.includes(r.who))return;let C=r.pick===f,x=e("div","pd-prob-item"),B=W("pd-soft pd-prob-btn",null,()=>{r.pick=r.pick===f?-1:f,r.copiedKey=null,p()});B.setAttribute("data-pd-prob-idx",String(f)),B.setAttribute("aria-expanded",String(C));let q=e("span","pd-prob-head");if(q.appendChild(e("span","pd-prob-title",b.title)),q.appendChild(e("span","pd-prob-by",b.by)),B.appendChild(q),B.appendChild(Ie(C)),x.appendChild(B),C){let Q=e("div","pd-prob-detail");Q.appendChild(e("span","pd-detail-key","The fix")),Q.appendChild(e("span","pd-detail-val",b.fix)),Q.appendChild(e("span","pd-detail-key","In the code"));let le=e("span","pd-detail-code-col");if(le.appendChild(e("span","pd-detail-tech",b.tech)),b.where){let re=`p:${b.id}`,oe=r.copiedKey===re?"Path copied":b.where,ae=W("pd-quiet pd-where-btn",oe,()=>{D(b.uri,b.file,b.line,re)});b.file&&(ae.title=b.fullWhere||b.where),le.appendChild(ae)}Q.appendChild(le),x.appendChild(Q)}c.appendChild(x)}),_.appendChild(c)}let O=e("footer","pd-footer"),K=e("nav","pd-nav");K.setAttribute("aria-label","More about this change");let M=W(`pd-quiet pd-nav-btn${r.panel==="files"?" is-active":""}`,s.footer.files.label,()=>T("files"));M.setAttribute("data-pd-panel-trigger","files"),M.setAttribute("aria-expanded",String(r.panel==="files"));let g=W(`pd-quiet pd-nav-btn${r.panel==="checks"?" is-active":""}`,"Checks",()=>T("checks"));g.setAttribute("data-pd-panel-trigger","checks"),g.setAttribute("aria-expanded",String(r.panel==="checks"));let v=W(`pd-quiet pd-nav-btn${r.panel==="undo"?" is-active":""}`,"Undo",()=>T("undo"));v.setAttribute("data-pd-panel-trigger","undo"),v.setAttribute("aria-expanded",String(r.panel==="undo"));let E=W(`pd-quiet pd-nav-btn pd-nav-right${r.panel==="report"?" is-active":""}`,"Full report",()=>T("report"));E.setAttribute("data-pd-panel-trigger","report"),E.setAttribute("aria-expanded",String(r.panel==="report")),K.append(M,g,v,E),O.appendChild(K);let R=null;if(r.panel==="files"){let c=e("div","pd-drawer");c.setAttribute("data-pd-panel","files"),R=c,c.appendChild(e("p","pd-drawer-lead",s.footer.files.summary));let{priorityFiles:y,otherFiles:b}=s.footer.files;if(y.length>0){let f=e("div","pd-file-list");for(let C of y){let x=e("div","pd-file-row"),B=W("pd-quiet pd-file-btn",C.name,()=>{D(C.uri,C.path,C.line,`f:${C.path}`)});B.title=C.path,x.appendChild(B),x.appendChild(e("span","pd-file-note",C.note)),f.appendChild(x)}c.appendChild(f)}if(b.length>0){if(y.length===0||r.showAllFiles){let f=e("div","pd-file-list");for(let C of b){let x=e("div","pd-file-row"),B=W("pd-quiet pd-file-btn",C.name,()=>{D(C.uri,C.path,C.line,`f:${C.path}`)});B.title=C.path,x.appendChild(B),x.appendChild(e("span","pd-file-note",`+${C.additions}/-${C.deletions}`)),f.appendChild(x)}c.appendChild(f)}if(y.length>0){let f=W("pd-quiet pd-inline-btn",r.showAllFiles?`Hide other ${b.length} clean files`:`Show other ${b.length} clean files`,()=>{r.showAllFiles=!r.showAllFiles,p()});c.appendChild(f)}}O.appendChild(c)}else if(r.panel==="checks"){let c=e("div","pd-drawer");if(c.setAttribute("data-pd-panel","checks"),R=c,c.appendChild(e("p","pd-drawer-lead",s.footer.checks.lead)),s.footer.checks.sub&&c.appendChild(e("p","pd-drawer-sub",s.footer.checks.sub)),s.footer.checks.trustLine&&c.appendChild(e("p","pd-drawer-sub",s.footer.checks.trustLine)),s.footer.checks.dropped.length>0){let y=W("pd-quiet pd-inline-btn",r.showDropped?`Hide ruled-out claims (${s.footer.checks.dropped.length})`:`Checked and ruled out (${s.footer.checks.dropped.length})`,()=>{r.showDropped=!r.showDropped,p()});if(y.setAttribute("aria-expanded",String(r.showDropped)),c.appendChild(y),r.showDropped){let b=e("ul","pd-dropped-list");for(let f of s.footer.checks.dropped){let C=e("li");C.append(e("strong","",f.claim),document.createTextNode(`: ${f.reason}`)),b.appendChild(C)}c.appendChild(b)}}O.appendChild(c)}else if(r.panel==="undo"){let c=e("div","pd-drawer");c.setAttribute("data-pd-panel","undo"),R=c,c.appendChild(e("p","pd-drawer-lead","Run this to take the change back out."));let y=e("div","pd-undo-box");y.appendChild(e("code","pd-undo-code",s.footer.undo));let b=W("pd-quiet pd-undo-copy",r.copiedKey==="undo"?"Copied":"Copy",()=>{U(s.footer.undo,"undo command",h),r.copiedKey="undo",p()});y.appendChild(b),c.appendChild(y),O.appendChild(c)}else if(r.panel==="report"){let c=e("div","pd-drawer");c.setAttribute("data-pd-panel","report"),R=c;let y=e("div","pd-report-grid");for(let f of s.footer.fullReport.metrics)y.appendChild(e("span","pd-detail-key",f.label)),y.appendChild(e("span","pd-report-val",f.value));c.appendChild(y);let b=e("div","pd-btn-row");if(o&&s.footer.fullReport.canOpenFile&&Ce(s.footer.fullReport.prReviewUri)&&typeof t?.openFile=="function"){let f=W("pd-soft pd-btn pd-btn-outline pd-btn-sm","Open pr-review.md",()=>t.openFile(s.footer.fullReport.prReviewUri,"pr-review.md"));f.setAttribute("data-pd-action","open_pr_review"),b.appendChild(f)}if(u&&m?.updateModelContext&&typeof t?.updateModelContext=="function"){let f=W("pd-soft pd-btn pd-btn-outline pd-btn-sm",r.copiedKey==="ctx"?"Summary attached":"Attach summary to chat",async()=>{try{await t.updateModelContext(s.footer.fullReport.attachSummaryText),r.copiedKey="ctx",h("Attached dossier summary to your next message."),p()}catch(C){h(`Could not attach context: ${C.message}`)}});f.setAttribute("data-pd-action","attach_summary"),b.appendChild(f)}b.children.length>0&&c.appendChild(b),O.appendChild(c)}if(_.appendChild(O),!t?.nested){let c=e("div","pd-status");c.id="status-line",c.setAttribute("role","status"),c.setAttribute("aria-live","polite"),_.appendChild(c)}if(typeof d.addEventListener=="function"&&typeof d.removeEventListener=="function"){let c=y=>{if(y.key==="Escape"){if(r.panel==="problems"&&r.pick>=0){y.preventDefault(),y.stopPropagation();let b=r.pick;r.pick=-1,p(),je(d,"data-pd-prob-idx",String(b))}else if(r.panel){y.preventDefault(),y.stopPropagation();let b=r.panel;r.panel=null,r.who=null,r.pick=-1,p(),je(d,"data-pd-panel-trigger",b)}}};d.addEventListener("keydown",c),r.keyCleanup=()=>d.removeEventListener("keydown",c)}d.replaceChildren(_),S==="problems"&&N?He(N):S&&R&&He(R)}function We(a,n={},t={}){let i=a||document.getElementById("app");if(!i)return;if(!n||!n.scope){ee("AStack Trust Status","Trust diagnostics unavailable.",i);return}let d=n.scope,l=n.trust,r=n.calibration,s=e("div","shell"),k=e("div","hdr");k.appendChild(e("h2","title","AStack Trust & Pipeline Status"));let u=e("div","badges"),o=d.kind==="enrolled_repo"?"ok":d.kind==="git_unregistered"?"warn":"";if(u.appendChild(e("span",`pill ${o}`.trim(),d.kind)),n.freshness&&u.appendChild(e("span",`pill ${n.freshness==="fresh"?"ok":"warn"}`,`Freshness: ${n.freshness}`)),u.appendChild(e("span","pill",`${n.receiptCount??0} receipt(s)`)),k.appendChild(u),s.appendChild(k),d.kind==="non_repo"){let h=e("div","card");h.appendChild(e("p","empty","Non-git workspace: AStack Earned Trust and receipt gates are inactive.")),s.appendChild(h)}else{let h=e("div","card");if(h.appendChild(e("h3","card-title","Repository Trust Summary")),l?(h.appendChild(e("div","row",`Repo ID: ${d.repoId||"unknown"}`)),h.appendChild(e("div","row",`Auto Mode: ${l.beastOn?"ON":"OFF"} \xB7 Promotion: ${l.promotionMode||"manual"}`)),h.appendChild(e("div","row",`Chain Valid: ${l.chainValid?"valid":"BROKEN"}${l.frozen?" (FROZEN at L0)":""}`))):h.appendChild(e("div","row muted",`Git repository (${d.repoId||"unregistered"}) \xB7 Policy present: ${n.policyPresent?"yes":"no"}`)),s.appendChild(h),r?.byCategory&&Object.keys(r.byCategory).length>0){let p=e("div","card");p.appendChild(e("h3","card-title","Category Trust Matrix"));let m=e("table","matrix-table"),S=document.createElement("thead"),T=document.createElement("tr");for(let A of["Category","Level","Ceiling","EMA","Brier","Clean/Edit/Revert"])T.appendChild(e("th","",A));S.appendChild(T),m.appendChild(S);let z=document.createElement("tbody");for(let[A,D]of Object.entries(r.byCategory)){let _=document.createElement("tr");_.appendChild(e("td","mono",A)),_.appendChild(e("td","",`L${D.level}`)),_.appendChild(e("td","",`L${D.ceiling}`)),_.appendChild(e("td","num",Number(D.score??0).toFixed(2))),_.appendChild(e("td","num",Number(D.brier??0).toFixed(3))),_.appendChild(e("td","num",`${D.clean??0}/${D.edited??0}/${D.reverted??0}`)),z.appendChild(_)}m.appendChild(z),p.appendChild(m),s.appendChild(p)}}if(!t?.nested){let h=e("div","status-line");h.id="status-line",s.appendChild(h)}i.replaceChildren(s)}var qe=[{id:"rail",label:"Rail & Intent"},{id:"commands",label:"Commands"},{id:"findings",label:"PR Findings"},{id:"topology",label:"Boundaries Topology"},{id:"doctor",label:"Doctor & Trust"}],gt=new Set(qe.map(a=>a.id));function ht(a,n){if(!n)return!1;let t=a.toLowerCase(),i=String(n).trim().toLowerCase();if(!i)return!1;if(t===i)return!0;let d=i.match(/^([1-6])\b/);return d?t.startsWith(`${d[1]}.`):i==="plan"||i.includes("investigate")||i.includes("understand")?t.startsWith("2."):i==="build"?t.startsWith("3."):i==="review"||i==="pre-pr"?t.startsWith("5."):i==="ship"||i.includes("merge")?t.startsWith("6."):t.includes(i)}var mt=["1. Understand & Align","2. Implementation Plan","3. Build & Guard","4. Clean & Harden","5. Live Proof & AI Review","6. Visual PR Review & Merge"],Ke=new WeakMap;function ge(a,n={},t={}){let i=a||document.getElementById("app");if(!i)return;let d=o=>t?.setStatus?t.setStatus(o):V(o,i),l=t?.hostCaps||{},r=Ke.get(i);r||(r={activeTab:"rail",lastRequestedTab:null,visibilityHandler:null},Ke.set(i,r)),typeof n?.tab=="string"&&gt.has(n.tab)&&n.tab!==r.lastRequestedTab&&(r.activeTab=n.tab,r.lastRequestedTab=n.tab);let s=()=>({...n?.workspaceDir?{cwd:n.workspaceDir}:{},...n?.artifactDir?{artifactDir:n.artifactDir}:{},...n?.conversationId?{conversationId:n.conversationId}:{},...n?.stage?{stage:n.stage}:{}});typeof document<"u"&&(r.visibilityHandler&&(document.removeEventListener("visibilitychange",r.visibilityHandler),r.visibilityHandler=null),typeof t?.callTool=="function"&&t?.mode!=="static"&&t?.mode!=="sidecar"&&(r.visibilityHandler=()=>{if(document.visibilityState==="visible"){let o=document.activeElement;if(o&&typeof i.contains=="function"&&i.contains(o)&&["INPUT","TEXTAREA","SELECT"].includes(o.tagName))return;t.callTool("get_workbench_state",s()).then(p=>{p?.structuredContent&&ge(i,p.structuredContent,t)}).catch(()=>{})}},document.addEventListener("visibilitychange",r.visibilityHandler)));let k=async()=>{if(typeof t?.callTool=="function"){d("Refreshing Workbench state...");try{let o=await t.callTool("get_workbench_state",s());o?.structuredContent&&(ge(i,o.structuredContent,t),d("Workbench refreshed."))}catch(o){d(`Workbench refresh failed: ${o.message}`)}}},u=()=>{let o=e("div","shell");if(t?.embedHeader!==!1){let z=e("div","hdr");z.appendChild(e("h2","title","AStack Workbench"));let A=e("div","badges");if(n?.stage&&A.appendChild(e("span","pill ok",String(n.stage))),typeof n?.latencyMs=="number"&&A.appendChild(e("span","pill",`${n.latencyMs.toFixed(1)} ms (${n.cacheHit?"warm":"cold"})`)),typeof t?.callTool=="function"){let D=e("button","btn btn-sm","Refresh");D.type="button",D.addEventListener("click",k),A.appendChild(D)}z.appendChild(A),o.appendChild(z)}let h=e("div","tabs");for(let z of qe){let A=e("button",`tab ${r.activeTab===z.id?"active":""}`,z.label);A.type="button",A.addEventListener("click",()=>{r.activeTab=z.id,u()}),h.appendChild(A)}o.appendChild(h);let p=e("div"),m={...t,nested:!0,stateKey:i,onRequestRedraw:u,setStatus:d};if(r.activeTab==="rail"){let z=e("div","card");z.appendChild(e("h3","card-title","6-Stage Pipeline Rail"));let A=String(n?.stage||"");for(let j of mt){let I=ht(j,A),P=e("div","row");P.appendChild(e("span",I?"banner-title":"muted",j)),P.appendChild(e("span",`pill ${ie(I?"ok":"")}`.trim(),I?"ACTIVE":"READY")),z.appendChild(P)}p.appendChild(z);let D=e("div");be(D,n?.commands||{},m,{compact:!0,onOpenAll:()=>{r.activeTab="commands",u()}}),p.appendChild(D);let _=e("div");Te(_,n?.intent||{},m),p.appendChild(_)}else if(r.activeTab==="commands")be(p,n?.commands||{},m,{compact:!1});else if(r.activeTab==="findings")se(p,n?.dossier||{},m);else if(r.activeTab==="topology")Ee(p,n?.audit||{},m);else if(r.activeTab==="doctor"){let z=e("div");xe(z,n?.doctor||{},m);let A=e("div");We(A,n?.trustStatus||{},m),p.append(z,A)}o.appendChild(p);let S=e("div","actions");if(l?.updateModelContext&&typeof t?.updateModelContext=="function"){let z=e("button","btn","Sync Context to Model");z.type="button",z.addEventListener("click",async()=>{let A=n?.dossier?.viewModel?.reviewSummary?.blockingCount??0,D=n?.audit?.ok??!0;try{let _=await t.updateModelContext(`AStack Workbench: stage=${n?.stage||"active"}, blockingFindings=${A}, archAuditOk=${D}`);if(_&&_.isError===!0)throw new Error(_.errorMessage||"Host rejected context update");d("Synced workbench summary to next chat turn.")}catch(_){d(`Could not sync context: ${_?.message||"host error"}`)}}),S.appendChild(z)}if(typeof t?.toggleAuxPane=="function"){let z=e("button","btn","Toggle Panel");z.type="button",z.addEventListener("click",()=>t.toggleAuxPane({action:"toggle"})),S.appendChild(z)}S.children.length>0&&o.appendChild(S);let T=e("div","status-line");T.id="status-line",o.appendChild(T),i.replaceChildren(o)};u()}globalThis.AStackWorkbench={render:ge,renderPrDossier:se,BASE_THEME_CSS:Se,PR_DOSSIER_CSS:$e};})();
