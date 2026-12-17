(()=>{var Le=`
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
`;var Pe=`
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
`;function n(r,t="",e=null){let a=document.createElement(r);return t&&(a.className=t),e!=null&&(a.textContent=String(e)),a}function J(r,t=null){let e=t||document.getElementById("app");if(!e)return;let a=e.querySelector("#status-line")||document.getElementById("status-line");if(!a){let d=e.querySelector(".shell")||e.appendChild(n("div","shell"));a=n("div","status-line"),a.id="status-line",d.appendChild(a)}a.textContent=r||""}function se(r,t,e=null){let a=e||document.getElementById("app");if(!a)return;let d=n("div","shell"),s=n("div","hdr");s.appendChild(n("h2","title",r));let o=n("div","badges");o.appendChild(n("span","pill err","ERROR")),s.appendChild(o);let l=n("div","card");l.appendChild(n("p","muted",t)),d.append(s,l),a.replaceChildren(d)}async function te(r,t,e=J){let a=!1;if(typeof navigator<"u"&&navigator.clipboard?.writeText)try{await navigator.clipboard.writeText(r),a=!0}catch{a=!1}return e(`${a?"Copied":"Copy ready"} ${a?t:`(${t})`}: ${r}`),a}function fe(r){return r==="err"?"err":r==="warn"?"warn":r==="ok"?"ok":""}var dt="http://www.w3.org/2000/svg";function ie(r,t={},e=null){let a=document.createElementNS(dt,r);for(let[d,s]of Object.entries(t))a.setAttribute(d,String(s));return e!=null&&(a.textContent=String(e)),a}function Ie(r,t={},e=null){let a=Array.isArray(r?.zones)?r.zones:[],d=Array.isArray(r?.edges)?r.edges:[],s=n("div","card"),o=n("div","card-head");o.appendChild(n("h3","card-title","Boundaries Topology"));let l=d.filter(R=>R.violated).length;if(o.appendChild(n("span",`pill ${l>0?"err":"ok"}`,l>0?`${l} violated edge(s)`:`${a.length} zones \xB7 ${d.length} edges`)),s.appendChild(o),a.length===0)return s.appendChild(n("p","empty","No boundary zones declared in .agents/boundaries.json.")),s;let h=Math.max(1,Math.min(4,a.length)),p=160,i=60,f=56,c=20,v=24,m=c*2+h*p+(h-1)*f,w=Math.ceil(a.length/h),y=v*2+w*(i+54),B=new Map;a.forEach((R,N)=>{let P=N%h,q=Math.floor(N/h),M=c+P*(p+f),E=v+q*(i+64);B.set(R.id,{x:M,y:E,cx:M+p/2,cy:E+i/2})});let j=n("div","svg-wrap"),F=ie("svg",{viewBox:`0 0 ${m} ${y}`,width:"100%",height:String(Math.min(280,Math.max(140,y))),role:"img","aria-label":"Repository boundary zone topology graph"}),V=ie("defs");for(let[R,N]of[["arrow-ok","var(--ok)"],["arrow-err","var(--err)"]]){let P=ie("marker",{id:R,viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});P.appendChild(ie("path",{d:"M 0 1 L 10 5 L 0 9 z",fill:N})),V.appendChild(P)}F.appendChild(V);let Q=a[0].id,W=n("div","pin-box");W.style.marginTop="8px";let ne=()=>{let R=a.find(M=>M.id===Q)||a[0];W.replaceChildren(),W.appendChild(n("div","pin-title",`Zone: ${R.label} (${R.fileCount??0} files)`));let N=d.filter(M=>M.from===R.id||M.to===R.id);if(N.length>0){let M=n("div","pill-strip");for(let E of N)M.appendChild(n("span",`pill ${E.violated?"err":"ok"}`,`${E.from} -> ${E.to} (${E.count})${E.violated?` [${E.ruleId||"violated"}]`:""}`));W.appendChild(M)}let P=Array.isArray(R.files)?R.files.slice(0,12):[],q=M=>t?.setStatus?t.setStatus(M):J(M,e);for(let M of P){let E=typeof M=="string"?M:M.path,G=typeof M=="object"?M.uri:null,ee=n("div","file-row"),O=n("button","link-btn",E);O.type="button",O.addEventListener("click",()=>{G&&typeof t?.openFile=="function"?t.openFile(G,E):te(E,"file path",q)}),ee.appendChild(O),W.appendChild(ee)}(R.files||[]).length===0&&W.appendChild(n("p","empty","No matched files in this zone."))};for(let R of d){let N=B.get(R.from),P=B.get(R.to);if(!N||!P)continue;let q=P.cx-N.cx,M=Math.min(N.cy,P.cy)-Math.max(22,Math.abs(q)*.14),E=`M ${N.cx} ${N.cy} Q ${(N.cx+P.cx)/2} ${M} ${P.cx} ${P.cy}`,G=R.violated?"var(--err)":"var(--ok)";F.appendChild(ie("path",{d:E,fill:"none",stroke:G,"stroke-width":R.violated?2.4:1.6,...R.violated?{"stroke-dasharray":"5 3"}:{},"marker-end":`url(#${R.violated?"arrow-err":"arrow-ok"})`}));let ee=(N.cx+P.cx)/2,O=(N.cy+P.cy)/4+M/2-4;F.appendChild(ie("text",{x:ee,y:Math.max(12,O),"text-anchor":"middle",fill:G,"font-size":10,"font-family":"var(--mono)","font-weight":600},R.violated?`VIOLATION x${R.count}`:`${R.count}`))}for(let R of a){let N=B.get(R.id),P=d.some(O=>O.violated&&(O.from===R.id||O.to===R.id)),q=ie("g",{role:"button",tabindex:"0","aria-label":`${R.label} zone (${R.fileCount??0} files)`,style:"cursor: pointer;"}),M=ie("rect",{x:N.x,y:N.y,width:p,height:i,rx:8,fill:"var(--bg-2)",stroke:P?"var(--err)":Q===R.id?"var(--accent)":"var(--border)","stroke-width":Q===R.id?2:1.4}),E=ie("text",{x:N.cx,y:N.y+24,"text-anchor":"middle",fill:"var(--fg)","font-size":12,"font-weight":600},R.label),G=ie("text",{x:N.cx,y:N.y+42,"text-anchor":"middle",fill:"var(--fg-muted)","font-size":11,"font-family":"var(--mono)"},`${R.fileCount??0} files`);q.append(M,E,G);let ee=()=>{Q=R.id;for(let O of F.querySelectorAll("rect"))O.setAttribute("stroke","var(--border)"),O.setAttribute("stroke-width","1.4");M.setAttribute("stroke",P?"var(--err)":"var(--accent)"),M.setAttribute("stroke-width","2"),ne()};q.addEventListener("click",ee),q.addEventListener("keydown",O=>{(O.key==="Enter"||O.key===" ")&&(O.preventDefault(),ee())}),F.appendChild(q)}return j.appendChild(F),s.appendChild(j),ne(),s.appendChild(W),s}function ye(r,t,e,a){let d=n("div","card");d.appendChild(n("h3","card-title",`${t} (${e.length})`)),e.length===0?d.appendChild(n("p","empty","None detected.")):e.slice(0,25).forEach(s=>d.appendChild(a(s))),r.appendChild(d)}function we(r,t,e,a){let d=n("button","link-btn",t);return d.type="button",d.addEventListener("click",()=>{e&&typeof r?.openFile=="function"?r.openFile(e,t):te(t,"file path",a)}),d}function Oe(r,t,e={}){let a=r||document.getElementById("app");if(!a)return;if(!t?.summary){se("AStack Architecture Audit","Architecture audit failed.",a);return}let d=t.summary,s=e?.hostCaps||{},o=c=>e?.setStatus?e.setStatus(c):J(c,a),l=n("div","shell"),h=n("div","hdr");h.appendChild(n("h2","title","AStack Architecture Audit"));let p=n("div","badges");p.appendChild(n("span",`pill ${t.ok?"ok":"err"}`,t.ok?"PASS":"VIOLATIONS")),p.appendChild(n("span","pill",`${d.filesScanned} files`)),p.appendChild(n("span",`pill ${d.shallowModules>0?"warn":""}`,`${d.shallowModules} shallow`)),p.appendChild(n("span",`pill ${d.gardeningHits>0?"warn":""}`,`${d.gardeningHits} gardening`)),h.appendChild(p),l.appendChild(h),t.topology?.zones?.length>0&&l.appendChild(Ie(t.topology,{...e,setStatus:o},a)),ye(l,"Boundary & Banned Pattern Hits",[...t.boundaryViolations||[],...t.bannedHits||[]],c=>{let v=n("div","row"),m=n("div");return m.append(we(e,c.file,c.uri,o),n("div","muted",c.detail)),v.appendChild(m),v}),ye(l,"Shallow Module Warnings",t.shallowModules||[],c=>{let v=n("div","row"),m=n("div");return m.append(we(e,c.file,c.uri,o),n("div","muted",c.reason)),v.appendChild(m),v}),ye(l,"Gardening Hits",t.gardeningHits||[],c=>{let v=n("div","row"),m=n("div");return m.append(we(e,`${c.file}:${c.line}`,c.uri,o),n("div","muted mono",`[${c.id}] ${c.snippet}`)),v.appendChild(m),v});let i=!t.ok||d.boundaryViolations>0||d.bannedHits>0||d.shallowModules>0||d.gardeningHits>0,f=n("div","actions");if(s?.message&&i&&typeof e?.sendMessage=="function"){let c=n("button","btn primary","Run /correct");c.type="button",c.addEventListener("click",async()=>{try{await e.sendMessage("/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json."),o("Sent /correct prompt.")}catch(v){o(`Could not send message: ${v.message}`)}}),f.appendChild(c)}if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let c=n("button","btn","Attach audit context");c.type="button",c.addEventListener("click",async()=>{let v=`Architecture Audit (${t.ok?"PASS":"FAIL"}): files=${d.filesScanned}, boundaries=${d.boundaryViolations}, banned=${d.bannedHits}, shallow=${d.shallowModules}, gardening=${d.gardeningHits}.`;try{await e.updateModelContext(v),o("Attached audit context.")}catch(m){o(`Could not attach context: ${m.message}`)}}),f.appendChild(c)}if(f.children.length>0&&l.appendChild(f),!e?.nested){let c=n("div","status-line");c.id="status-line",l.appendChild(c)}a.replaceChildren(l)}var st=/<[^>\s][^>]*>/,De=new WeakMap;function lt(r,t){let e=De.get(r);return e||(e={draftText:"",activeCommand:null,activeCopyOnly:!1,newChat:!1,sending:!1,lastError:null,searchQuery:"",expandedStages:new Set(t?[t]:["build"]),showMoreByStage:new Set,composerOpen:!1,focusComposer:!1,redraw:null},De.set(r,e)),e}function ue(r,t){return t?`${r.command||""} ${r.label||""} ${r.description||""} ${r.defaultPrompt||""}`.toLowerCase().includes(t):!0}async function je(r,{actions:t={},setStatus:e=J,label:a="command",manualOnly:d=!0}={}){let s=String(r||"").trim();if(!s)return{mode:"copy_only",ok:!1};let o=!!(t?.hostCaps?.message&&typeof t?.sendMessage=="function"),l=t?.h2Policy?.manualOnlySkills??"copy_only";if(!o||d&&l==="copy_only")return{mode:"copy_only",ok:!0,copied:await te(s,a,e)};e(`Sending ${a} to chat...`);try{let p=await t.sendMessage(s);if(p&&p.isError===!0)throw new Error(p.errorMessage||"Host rejected message");return e(`Sent ${a} to chat.`),{mode:"sent",ok:!0}}catch(p){return{mode:"copy_fallback",ok:!1,copied:await te(s,a,f=>e(`Could not send (${p?.message||"host error"}). ${f}`)),error:p?.message||"host error"}}}function ke(r,t={},e={},a={}){let d=r||document.getElementById("app");if(!d)return;let s=!!a?.compact,o=g=>e?.setStatus?e.setStatus(g):J(g,d),l=e?.stateKey||d,h=Array.isArray(t?.stages)?t.stages:[],p=t?.activeStageId||h[0]?.id||"build",i=lt(l,p),f=!!(e?.hostCaps?.message&&typeof e?.sendMessage=="function"),c=!!(e?.hostCaps?.updateModelContext&&typeof e?.updateModelContext=="function"),v=new Set;for(let g of h)for(let b of[...g.primary??[],...g.autoSubCommands??[],...g.moreCommands??[]])b?.dispatchMode==="copy_only"&&b?.command&&v.add(String(b.command).trim().toLowerCase());let m=g=>{let b=/(?:^|\s)(\/[a-z][a-z0-9_-]*)/gi,_;for(;(_=b.exec(String(g||"")))!==null;)if(v.has(_[1].toLowerCase()))return!0;return!1},w=g=>!f||g?.dispatchMode==="copy_only"?"copy_only":g?.dispatchMode==="instant"?"instant":"compose",y=null,B=null,j=null,F=null,V=null,Q=null,W=null,ne=()=>{let g=!!i.draftText.trim();y&&(y.disabled=i.sending||!g||!f),B&&(B.disabled=i.sending||!g),j&&(j.disabled=i.sending||!g||!c),F&&(F.disabled=!g),V&&(V.disabled=i.sending||!g&&!i.lastError)},R=async(g,b,_)=>{let T=String(g||"").trim();if(!(!T||i.sending||!f)){i.sending=!0,i.lastError=null,(i.redraw||O)();try{let z=_?{meta:{"com.google.antigravity/message":{target:"new"}}}:{},D=await e.sendMessage(T,z);if(D&&D.isError===!0)throw new Error(D.errorMessage||"Host rejected message");i.sending=!1,i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||O)(),o(_?`Started new chat with ${b||"command"}`:`Sent ${b||"command"} to chat`)}catch(z){i.sending=!1,i.draftText=T,i.activeCommand=b||i.activeCommand,i.composerOpen=!0,i.lastError=z?.message||"Could not dispatch message",(i.redraw||O)(),o(`Could not send to chat (${i.lastError}). Copy fallback ready.`)}}},N=g=>{let b=g?.command?`${g.command} `:"";i.draftText=g?.defaultPrompt||b,i.activeCommand=g?.command||null,i.activeCopyOnly=w(g)==="copy_only",i.composerOpen=!0,i.lastError=null,i.focusComposer=!0,(i.redraw||O)()},P=(g,b,_=!1)=>{if(!g||i.sending)return;if(_){N(g);return}let T=w(g);if(T==="copy_only"){te(g.defaultPrompt||g.command,g.command||"command",o);return}if(T==="instant"&&!b?.shiftKey){let z=!s||i.composerOpen||!!i.draftText||!!i.lastError;R(g.defaultPrompt||g.command,g.command,z?i.newChat:!1);return}N(g)},q=g=>{let b=w(g),_=g?.dispatchMode==="copy_only"?"Copy for /":b==="copy_only"?"Copy":b==="instant"?"Send":"...",T=[g.description||g.command];b==="instant"?T.push("Click to send now. Shift+Click to edit first."):b==="compose"?T.push("Opens in command composer before sending."):T.push("Copies prompt for Antigravity native / menu.");let z=n("button",`cmd-pill cmd-mode-${b}`);return z.type="button",z.disabled=i.sending,z.dataset.command=g.command,z.dataset.dispatchMode=b,z.title=T.join(" \u2014 "),z.setAttribute("aria-label",`${g.label||g.command} (${_})`),z.appendChild(n("span","mono cmd-pill-name",g.label||g.command)),z.appendChild(n("span","cmd-pill-badge",_)),z.addEventListener("click",D=>P(g,D,!1)),z},M=g=>{let b=w(g),_=n("div","cmd-preset"),T=n("div","cmd-preset-head"),z=n("div","cmd-preset-info");z.appendChild(n("span","cmd-preset-title",g.label||g.command)),g.command&&g.label!==g.command&&z.appendChild(n("code","mono cmd-preset-cmd",g.command)),T.appendChild(z);let D=n("div","cmd-preset-actions"),X=b==="copy_only"?g?.dispatchMode==="copy_only"?"Copy for /":"Copy":b==="instant"?"Run":"Compose",$=n("button",`btn btn-sm ${b==="instant"?"primary":""}`.trim(),X);if($.type="button",$.disabled=i.sending,$.dataset.presetId=g.id,$.addEventListener("click",L=>P(g,L,!1)),D.appendChild($),b!=="compose"){let L=n("button","btn btn-sm","Edit");L.type="button",L.disabled=i.sending,L.setAttribute("aria-label",b==="copy_only"?`Edit ${g.label||g.command} before copying`:`Edit ${g.label||g.command} before sending`),L.addEventListener("click",S=>P(g,S,!0)),D.appendChild(L)}return T.appendChild(D),_.appendChild(T),g.description&&_.appendChild(n("div","cmd-preset-desc",g.description)),_},E=()=>{let g=!f||i.activeCopyOnly,b=()=>!f||i.activeCopyOnly||m(i.draftText),_=()=>{let S=i.draftText.trim();S&&te(S,i.activeCommand||S.split(/\s+/)[0]||"command",u=>o(f?`${u} (use Antigravity native / menu)`:u))},T=n("div","cmd-composer");if(i.activeCommand||i.lastError){let S=n("div","cmd-composer-meta");i.activeCommand&&S.appendChild(n("span","pill ok mono",i.activeCommand)),i.lastError&&S.appendChild(n("span","pill err",`Send failed: ${i.lastError}`)),T.appendChild(S)}let z=n("div","cmd-input-row"),D=n("input","cmd-input");if(D.type="text",D.value=i.draftText,D.disabled=i.sending,D.placeholder=g?"Edit manual /command to copy to clipboard...":"Type a /command or click a pill below...",D.setAttribute("aria-label",g?"Command prompt to copy for native slash menu":"Command prompt to send to chat"),D.addEventListener("input",S=>{i.draftText=S.target.value,ne()}),D.addEventListener("keydown",S=>{S.key==="Enter"&&!S.shiftKey?(S.preventDefault(),b()?_():R(i.draftText,i.activeCommand||i.draftText.split(/\s+/)[0],i.newChat)):S.key==="Escape"&&(S.preventDefault(),i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||O)())}),Q=D,z.appendChild(D),g){let S=n("button","btn primary cmd-copy-primary-btn",f?"Copy for /":"Copy");S.type="button",S.addEventListener("click",_),B=S,y=null,z.appendChild(S)}else{let S=n("button","btn primary cmd-send-btn",i.sending?"Sending...":"Send");S.type="button",S.addEventListener("click",()=>{if(b()){_();return}R(i.draftText,i.activeCommand||i.draftText.split(/\s+/)[0],i.newChat)}),y=S,B=null,z.appendChild(S)}T.appendChild(z);let X=n("div","cmd-controls");if(!g){let S=n("label","cmd-checkbox"),u=document.createElement("input");u.type="checkbox",u.checked=i.newChat,u.disabled=i.sending,u.addEventListener("change",k=>{i.newChat=!!k.target.checked}),S.appendChild(u),S.appendChild(document.createTextNode(" New chat")),X.appendChild(S)}if(c){let S=n("button","btn btn-sm cmd-attach-btn","Attach context");S.type="button",S.addEventListener("click",async()=>{let u=i.draftText.trim();if(!u||i.sending)return;i.sending=!0,(i.redraw||O)();let k="Attached command context to next chat turn.";try{let x=await e.updateModelContext(u);if(x&&x.isError===!0)throw new Error(x.errorMessage||"Host rejected context update")}catch(x){k=`Could not attach context: ${x?.message||"host error"}`}finally{i.sending=!1,(i.redraw||O)(),o(k)}}),j=S,X.appendChild(S)}else j=null;let $=n("button",`btn btn-sm cmd-copy-btn ${i.lastError?"cmd-copy-alert":""}`.trim(),"Copy");$.type="button",$.addEventListener("click",()=>{let S=i.draftText.trim();S&&te(S,i.activeCommand||"command",o)}),F=$,X.appendChild($);let L=n("button","btn btn-sm cmd-clear-btn","Clear");return L.type="button",L.addEventListener("click",()=>{i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||O)()}),V=L,X.appendChild(L),T.appendChild(X),ne(),T},G=(g,b,{primary:_,autoSubs:T,moreCmds:z,forceShowMore:D,onToggleMore:X})=>{if(_.length>0){let $=n("div","cmd-pills");for(let L of _)$.appendChild(q(L));g.appendChild($)}if(T.length>0){g.appendChild(n("div","cmd-sublabel","Triggered automatically"));let $=n("div","cmd-pills");for(let L of T)$.appendChild(q(L));g.appendChild($)}if(z.length>0){let $=D||i.showMoreByStage.has(b),L=n("button","btn btn-sm cmd-more-toggle",$?`Hide extra (${z.length})`:`More commands (${z.length})`);if(L.type="button",L.setAttribute("aria-expanded",String($)),L.addEventListener("click",()=>{i.showMoreByStage.has(b)?i.showMoreByStage.delete(b):i.showMoreByStage.add(b),X()}),g.appendChild(L),$){let S=n("div","cmd-pills");for(let u of z)S.appendChild(q(u));g.appendChild(S)}}},ee=g=>{let b=i.searchQuery.trim().toLowerCase(),_=document.createDocumentFragment(),T=(t?.delegateMenu??[]).filter($=>ue($,b));if(T.length>0){let $=n("div","card");$.appendChild(n("h3","card-title","Delegate"));let L=n("div","cmd-preset-list");for(let S of T)L.appendChild(M(S));$.appendChild(L),_.appendChild($)}let z=t?.colleagueReview,D=[...z?.primary?[z.primary]:[],...z?.presets??[],...z?.manualChecks??[]].filter($=>ue($,b));if(D.length>0){let $=n("div","card");$.appendChild(n("h3","card-title","Review PR Presets"));let L=n("div","cmd-preset-list");for(let S of D)L.appendChild(M(S));$.appendChild(L),_.appendChild($)}let X=0;for(let $ of h){let L=($.primary??[]).filter(Z=>ue(Z,b)),S=($.autoSubCommands??[]).filter(Z=>ue(Z,b)),u=($.moreCommands??[]).filter(Z=>ue(Z,b)),k=($.examples??[]).filter(Z=>ue(Z,b)),x=L.length+S.length+u.length+k.length;if(b&&x===0)continue;X+=1;let C=b?!0:i.expandedStages.has($.id),A=n("details","cmd-accordion");C&&(A.open=!0);let I=n("summary");I.appendChild(n("span","",$.title||$.id));let H=n("span","badges");$.id===p&&H.appendChild(n("span","pill ok","ACTIVE")),H.appendChild(n("span","pill",`${L.length+S.length+u.length} cmds`)),I.appendChild(H),I.addEventListener("click",Z=>{Z.preventDefault(),i.expandedStages.has($.id)?i.expandedStages.delete($.id):i.expandedStages.add($.id),A.open=i.expandedStages.has($.id)}),A.appendChild(I);let U=n("div","cmd-stage-body");if(G(U,$.id,{primary:L,autoSubs:S,moreCmds:u,forceShowMore:!!b,onToggleMore:()=>ee(g)}),k.length>0){U.appendChild(n("div","cmd-sublabel","Ready prompts"));let Z=n("div","cmd-preset-list");for(let pe of k)Z.appendChild(M(pe));U.appendChild(Z)}A.appendChild(U),_.appendChild(A)}if(b&&T.length===0&&D.length===0&&X===0){let $=n("div","card");$.appendChild(n("p","empty",`No commands match "${i.searchQuery}".`)),_.appendChild($)}g.replaceChildren(_)},O=()=>{let g=n("div",s?"cmd-strip card":"cmd-full");if(f||g.appendChild(n("div","cmd-banner","Host does not advertise ui/message. Clicking any command copies it to your clipboard.")),s){let b=h.find(T=>T.id===p)||h[0],_=n("div","card-head");if(_.appendChild(n("h3","card-title",b?`Quick Commands \xB7 ${b.title}`:"Quick Commands")),typeof a?.onOpenAll=="function"){let T=n("button","btn btn-sm","All commands");T.type="button",T.addEventListener("click",()=>a.onOpenAll()),_.appendChild(T)}g.appendChild(_),b?G(g,b.id,{primary:b.primary??[],autoSubs:b.autoSubCommands??[],moreCmds:b.moreCommands??[],forceShowMore:!1,onToggleMore:O}):g.appendChild(n("p","empty","Command catalog unavailable.")),(i.composerOpen||i.draftText||i.lastError)&&g.appendChild(E())}else{g.appendChild(E());let b=n("div","cmd-search-wrap"),_=n("input","cmd-search");_.type="search",_.value=i.searchQuery;let T=new Set(h.flatMap(z=>[...z.primary??[],...z.autoSubCommands??[],...z.moreCommands??[]].map(D=>D.command))).size;_.placeholder=T>0?`Filter ${T} commands by name or description...`:"Filter commands by name or description...",_.setAttribute("aria-label","Filter commands"),_.addEventListener("input",z=>{i.searchQuery=z.target.value,W&&ee(W)}),b.appendChild(_),g.appendChild(b),W=n("div","cmd-sections"),ee(W),g.appendChild(W)}if(e?.nested)d.replaceChildren(g);else{let b=n("div","shell");b.appendChild(g);let _=n("div","status-line");_.id="status-line",b.appendChild(_),d.replaceChildren(b)}if(i.focusComposer&&Q){i.focusComposer=!1;let b=Q,_=()=>{typeof b.focus=="function"&&b.focus();let T=st.exec(b.value||"");if(typeof b.setSelectionRange=="function")if(T)b.setSelectionRange(T.index,T.index+T[0].length);else{let z=(b.value||"").length;b.setSelectionRange(z,z)}};b.isConnected===!1&&typeof queueMicrotask=="function"?queueMicrotask(_):_()}};i.redraw=typeof e?.onRequestRedraw=="function"?e.onRequestRedraw:O,O()}function pt(r){return r==="pass"?"ok":r==="warn"?"warn":""}function Ce(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;if(!t||!Array.isArray(t.checks)){se("AStack Workspace Doctor","Workspace diagnostics unavailable.",a);return}let d=i=>e?.setStatus?e.setStatus(i):J(i,a),s=n("div","shell"),o=n("div","hdr");o.appendChild(n("h2","title",`Workspace Doctor \xB7 ${t.workspace||"repo"}`));let l=n("div","badges");l.appendChild(n("span",`pill ${t.ok?"ok":"warn"}`,t.ok?"HEALTHY":"WARNINGS")),l.appendChild(n("span","pill",`${t.checks.length} checks`)),typeof t.staleWorktrees=="number"&&l.appendChild(n("span",`pill ${t.staleWorktrees>0?"warn":""}`.trim(),`${t.staleWorktrees} extra worktree(s)`)),o.appendChild(l),s.appendChild(o);let h=n("div","card");h.appendChild(n("h3","card-title","Diagnostic Checks"));for(let i of t.checks){let f=n("div","row"),c=n("div","signal-info"),v=n("div","signal-head");v.appendChild(n("span",`pill ${fe(pt(i.status))}`.trim(),String(i.status||"info").toUpperCase())),v.appendChild(n("span","mono",i.id)),c.appendChild(v),i.detail&&c.appendChild(n("div","muted",i.detail)),f.appendChild(c),h.appendChild(f)}s.appendChild(h);let p=n("div","card");if(p.style.display=t._scaffoldResult?"block":"none",t._scaffoldResult){let i=t._scaffoldResult;p.appendChild(n("h3","card-title","Scaffold Output"));let f=Array.isArray(i.created)?i.created:[],c=Array.isArray(i.skipped)?i.skipped:[];p.appendChild(n("div","row",`Created (${f.length}): ${f.join(", ")||"none"}`)),p.appendChild(n("div","row muted",`Skipped (${c.length}): ${c.join(", ")||"none"}`))}if(s.appendChild(p),typeof e?.callTool=="function"&&e?.mode!=="sidecar"&&e?.readOnly!==!0){let i=n("div","actions"),f=n("button","btn primary","Scaffold Repo Policies");f.type="button",f.addEventListener("click",async()=>{f.disabled=!0,d("Scaffolding .agents policies...");try{let c=await e.callTool("scaffold_repo_policies",t.cwd?{cwd:t.cwd}:{});if(c?.isError){let m=c.content?.find(w=>w?.type==="text")?.text||"Scaffold failed.";f.disabled=!1,d(m);return}let v=c?.structuredContent??{created:[],skipped:[]};Ce(a,{...t,_scaffoldResult:v},e),d(`Policies scaffolded: ${(v.created||[]).length} created, ${(v.skipped||[]).length} skipped.`)}catch(c){f.disabled=!1,d(`Scaffold failed: ${c.message}`)}}),i.appendChild(f),s.appendChild(i)}if(!e?.nested){let i=n("div","status-line");i.id="status-line",s.appendChild(i)}a.replaceChildren(s)}function He(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;let d=p=>e?.setStatus?e.setStatus(p):J(p,a),s=t?.intent??(t?.goal?t:null),o=n("div","shell"),l=n("div","hdr");l.appendChild(n("h2","title","Pre-Write Intent Card"));let h=n("div","badges");if(s?(h.appendChild(n("span","pill",s.category||"core")),h.appendChild(n("span",`pill ${t.wideScope?"warn":"ok"}`,t.wideScope?"Wide Scope":"Scoped")),s.predictedRisk!==void 0&&s.predictedRisk!==null&&h.appendChild(n("span","pill",`Risk: ${s.predictedRisk}`))):h.appendChild(n("span","pill","Unregistered")),l.appendChild(h),o.appendChild(l),s){let p=n("div","card");p.appendChild(n("h3","card-title","Goal & Scope")),p.appendChild(n("p","banner-line",s.goal||"")),t.wideScopeReason&&p.appendChild(n("div","muted",`Scope note: ${t.wideScopeReason}`));let i=Array.isArray(s.affectedGlobs)?s.affectedGlobs:[],f=n("div","pill-strip");for(let c of i)f.appendChild(n("span","pill mono",c));if(p.appendChild(f),o.appendChild(p),Array.isArray(s.assumptions)&&s.assumptions.length>0){let c=n("div","card");c.appendChild(n("h3","card-title",`Assumptions (${s.assumptions.length})`));let v=n("ul","dropped-list");for(let m of s.assumptions)v.appendChild(n("li","",m));c.appendChild(v),o.appendChild(c)}if(Array.isArray(s.edgeCases)&&s.edgeCases.length>0){let c=n("div","card");c.appendChild(n("h3","card-title",`Edge Cases (${s.edgeCases.length})`));let v=n("ul","dropped-list");for(let m of s.edgeCases)v.appendChild(n("li","",m));c.appendChild(v),o.appendChild(c)}if(s.rollbackPlan){let c=n("div","intent-strip"),v=n("div","intent-left");v.appendChild(n("strong","","Rollback:")),v.appendChild(n("code","rollback-code",s.rollbackPlan));let m=n("button","btn btn-sm","Copy");m.type="button",m.addEventListener("click",()=>te(s.rollbackPlan,"rollback command",d)),c.append(v,m),o.appendChild(c)}}else{let p=n("div","card");p.appendChild(n("p","empty","No Intent Card declared for this session yet.")),o.appendChild(p)}if(!e?.nested){let p=n("div","status-line");p.id="status-line",o.appendChild(p)}a.replaceChildren(o)}var ct="http://www.w3.org/2000/svg",be=[{key:"verifier",label:"Correctness",ringIndex:0},{key:"critic",label:"Design",ringIndex:1},{key:"security",label:"Security",ringIndex:2}],ft=[{r:47,openDash:"230 65.3",staleDash:"12 9.09",rot:-10,drawCls:"pd-draw1",turnCls:"pd-turn1"},{r:33,openDash:"162 45.3",staleDash:"12 8.73",rot:190,drawCls:"pd-draw2",turnCls:"pd-turn2"},{r:19,openDash:"92 27.4",staleDash:"11 8.9",rot:75,drawCls:"pd-draw3",turnCls:"pd-turn3"}],ut=[{r:12,openDash:"58 17.4",staleDash:"4.4 3.14",rot:-10},{r:7.8,openDash:"36.5 12.5",staleDash:"4 3",rot:190},{r:3.6,openDash:"15.5 7.1",staleDash:"3.2 2.45",rot:75}],ht={blocked:"Not safe to merge yet",stale:"Check it again",unchecked:"Not checked yet",your_turn:"Good so far. Your turn.",ready:"Safe to merge"},We={review_md:"REVIEW.md rules",risk_policy:"risk policy",test_integrity:"test integrity",intent_scope:"scope",trust_boundaries:"trust boundaries",freshness:"freshness",prove_test:"proof that the tests catch this change"},gt={deletes_assertions:"test_integrity",scope_drift:"intent_scope",prove_test_failed:"prove_test"},Ve={bundled_sidecar_permissions:{title:"A bundled sidecar asks for new permissions.",fix:"Remove those permission keys, or ask a person to approve them."},cross_zone_import:{title:"The change crosses a boundary between parts of the code.",fix:"Go through the public entry point instead."}},mt=new Set(["critic_opposed","security_failed"]),Re={verifier:"findings.json",critic:"critique.json",security:"security-findings.json"},bt=["zero","one","two","three"];function re(r,t,e=`${t}s`){return`${r} ${r===1?t:e}`}function $e(r,t=!1){let e=bt[r]??String(r);return t?e.charAt(0).toUpperCase()+e.slice(1):e}function Ge(r){return r.length===0?"":r.length===1?r[0]:r.length===2?`${r[0]} and ${r[1]}`:`${r.slice(0,-1).join(", ")}, and ${r[r.length-1]}`}function de(r){return String(r||"").replace(/\\/g,"/").replace(/^\.\//,"").trim()}function Ae(r){let t=de(r);if(!t)return"";let e=t.lastIndexOf("/");return e>=0?t.slice(e+1):t}function ce(r,t=48){let e=String(r||"").replace(/\s+/g," ").trim();return e?e.length<=t?e:`${e.slice(0,t-1).replace(/\s+\S*$/,"").trim()||e.slice(0,t-1).trim()}...`:""}function K(r){let t=String(r||"").replace(/\s+/g," ").trim();return t?/[.!?]$/.test(t)?t:`${t}.`:""}function xt(r){let t=String(r||"").trim();return t?/^[A-Z]{2,}/.test(t)||/^REVIEW\.md/.test(t)||/^\./.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1):""}function ae(r,t={}){let e=typeof document.createElementNS=="function"?document.createElementNS(ct,r):document.createElement(r);for(let[a,d]of Object.entries(t))d!=null&&e.setAttribute(a,String(d));return e}function vt(r,t){let e=r.header?.branchName?String(r.header.branchName).trim():"";if(e)return{prefix:"AStack PR dossier",detail:e,mono:!0,snapshotBadge:t};let a=ce(r.intentStrip?.goal,48);if(a)return{prefix:"AStack PR dossier",detail:a,mono:!1,snapshotBadge:t};let d=r.header?.shortHead&&r.header.shortHead!=="none"?r.header.shortHead:"";return{prefix:"AStack PR dossier",detail:d||null,mono:!!d,snapshotBadge:t}}function yt(r,t,{mode:e,freshness:a,hasGovOrSecTrigger:d,missing:s}){if(!t?.attached)return r.key==="security"&&!s.includes("security_cleared")&&(e==="ready_to_ship"||e==="policy_gate"&&!d)?{answer:"skipped",ringState:"skipped",statusText:"Not needed",attached:!1}:{answer:"none",ringState:"not_run",statusText:"Not run",attached:!1};let o=String(t.status||""),l=Number(t.blockingCount??0),h=Number(t.totalCount??0),p=!!t.stale||e==="stale_evidence"&&a==="dirty_after_verify",i=o==="ESCALATE_HUMAN",f=(c,v,m)=>({answer:c,ringState:v,statusText:m,attached:!0,outOfDate:p,escalated:i});return!i&&(t.tone==="err"||l>0||o==="FAIL"||o==="oppose")?f("no","blocked",p?"Said no on old code":"Says no"):p?f("old","stale","Out of date"):i?f("ask","notes","Needs your call"):o==="concerns"?f("concerns","notes","Has concerns"):o!=="PASS"&&o!=="PASS_WITH_NOTES"&&o!=="no-objection"?f("none","not_run","No answer yet"):o==="PASS_WITH_NOTES"||h>0?f("notes","notes","Has notes"):f("yes","passed","Says yes")}function wt(r,t){return r==="defect_blocked"?"blocked":r==="ready_to_ship"?"ready":t[0].answer==="none"?"unchecked":r==="stale_evidence"?"stale":"your_turn"}function le(r){return typeof r=="string"?r.replace(/\s+/g," ").trim():""}function Ee(r,t){let e=r.find(a=>t.includes(a.answer)&&a.plainSummary);return e?K(ce(e.plainSummary,280)):""}var kt=new Set(["the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","has","use","with","this","that","from","into"]);function Ke(r){return new Set(String(r||"").toLowerCase().replace(/[^a-z0-9_]+/g," ").split(/\s+/).filter(t=>t.length>=3&&!kt.has(t)))}function Ct(r,t){let e=Ke(r),a=Ke(t),d=0;for(let s of e)a.has(s)&&(d+=1);return d>=2}function me(r){let t=String(r.title||"").trim(),e=String(r.detail||"").trim();return r.axis==="critic"&&e&&t.length<=32&&!/\s/.test(t)?e:t||e||"Review issue"}function qe(r){return[r?.title,r?.detail,r?.evidence].filter(Boolean).join(" ")}function St(r){let t=le(r.symbol).replace(/[`'"\s]/g,"").replace(/\(.*$/,"");return t&&r.file?`${r.file}#${t}`:null}function $t(r){let t=new Set,e=new Set;for(let a of r){if(!a.symbolKey)continue;let d=`${a.axis}|${a.symbolKey}`;t.has(d)&&e.add(a.symbolKey),t.add(d)}return e}function At(r,t,e){if(e.has(r.symbolKey)||e.has(t.symbolKey)||r.symbolKey&&t.symbolKey&&r.symbolKey!==t.symbolKey)return!1;if(r.items.some(s=>s.axis===t.axis))return r.file&&t.file&&r.file===t.file&&r.line===t.line&&me(r.items[0]).toLowerCase()===me(t).toLowerCase();if(!r.file||!t.file||r.file!==t.file)return!1;if(r.symbolKey&&t.symbolKey)return!0;let a=!!(r.ruleRef&&t.ruleRef&&r.ruleRef===t.ruleRef),d=Ct(qe(r.items[0]),qe(t));return!a&&!d?!1:r.line&&t.line?Math.abs(r.line-t.line)<=5:!r.line&&!t.line}function _e(r){let t={verifier:0,security:1,critic:2};return[...r].sort((e,a)=>{let d=(a.blocking?1:0)-(e.blocking?1:0);return d!==0?d:(t[e.axis]??9)-(t[a.axis]??9)})}function Et(r){for(let t of _e(r)){let e=me(t);if(e)return K(e)}return"Review issue found."}function Rt(r){for(let t of _e(r)){let e=String(t.suggestedFix||"").trim();if(e)return K(e)}return"Fix this issue and run the check again."}function _t(r,t){let e=t.toLowerCase(),a=[];for(let d of[r.detail,r.evidence]){let s=K(d);s&&s.toLowerCase()!==e&&!a.includes(s)&&a.push(s)}return a.length>0?a.join(" "):r.id?`Flagged under ${r.id}.`:"Reported during review."}function xe(r,t){let e=Ae(r);return{file:r||null,line:t||1,where:e?`${e}${t?`:${t}`:""}`:null,fullWhere:r?`${r}${t?`:${t}`:""}`:null}}function Tt(r,t){let e=K(r.axis==="critic"?r.detail:r.evidence),a=d=>d.toLowerCase().replace(/[.!?]$/,"");return!e||a(t).includes(a(e))?t:a(e).includes(a(t))?e:`${t} ${e}`}function zt(r,t){let e=K(me(r));return{label:be.find(a=>a.key===r.axis)?.label??null,text:e.toLowerCase()===t.toLowerCase()?_t(r,t):Tt(r,e),uri:r.uri||null,...xe(r.file,r.line)}}function Bt(r,t){let e=r.items.filter(f=>f.blocking),a=e.length>0?e:r.items,d=_e(a),s=d.find(f=>le(f.plain?.problem)),o=s??d[0],l=s?K(le(s.plain.problem)):Et(a),h=[o,...d].map(f=>le(f.plain?.fix)).find(Boolean),p=be.filter(f=>r.items.some(c=>c.axis===f.key)),i=p.map(f=>f.label);return{id:r.items[0]?.id||`P-${t+1}`,title:l,by:i.length===3?"Found by all three reviewers":`Found by ${i.join(" and ")}`,fix:h?K(h):Rt(a),uri:o.uri||r.uri,...xe(r.file,o.line||r.line),sources:p.flatMap(f=>r.items.filter(c=>c.axis===f.key)).map(f=>zt(f,l)),refs:a.map(f=>f.ref),reportKeys:a.map(f=>f.axis),reviewers:i,reviewerKeys:p.map(f=>f.key),blocking:e.length>0}}function Ue(r,t){let e=K(r.detail),a=/modified/i.test(e);if(r.id==="review_md"&&!a){let d=t.verifier?.reviewMdViolations??[],s=d.length||Number.parseInt(e,10)||0;return{title:s>0?`The change breaks ${re(s,"rule")} in REVIEW.md.`:"The change breaks the rules in REVIEW.md.",fix:"Follow the rules, or ask the team to change them in a separate pull request.",tech:d.length>0?d.map(K).join(" "):e,axis:"verifier"}}if(r.id==="review_md"||r.id==="risk_policy")return{title:`The change edits ${r.id==="review_md"?"REVIEW.md":"the risk policy"}, the rules it is judged by.`,fix:"Move that edit to its own pull request so a person can approve it.",tech:e};if(r.id==="test_integrity"){let d=t.assertionSummary??{},s=d.flaggedFiles??[],o=s[0],l=`The change removes too many test checks (${Number(d.removed??0)} removed, ${Number(d.added??0)} added).`,h=s.length===1?"One test file lost too many of its checks.":`${s.length} test files lost too many of their checks.`;return{title:s.length>0?h:l,fix:"Put the removed checks back, or explain why the behavior changed.",tech:s.length>1?`${e} Files: ${s.map(p=>p.path).join(", ")}.`:e,file:o?.path,line:o?.line,uri:o?.uri}}if(r.id==="intent_scope"){let d=Number(t.intentStrip?.driftedCount??0);return{title:`It changed ${d>0?re(d,"file"):"files"} outside the plan you set.`,fix:"Take those files out, or update the plan to include them.",tech:e}}return r.id==="trust_boundaries"?{...Ve.cross_zone_import,tech:e}:{title:`${r.label} failed.`,fix:"Resolve this check and run the check again.",tech:e}}function Ft(r){let t=new Map;for(let e of r.guardrails||[])(e.tone==="err"||e.status==="FAIL")&&t.set(e.id,{id:e.id,...Ue(e,r)});r.proveTest?.attached&&r.proveTest.status==="FAILED"&&t.set("prove_test",{id:"prove_test",title:"The tests still pass without this change, so they do not prove it works.",fix:"Write a test that fails without the change and passes with it.",tech:K(r.proveTest.reason||"The prove-test run failed.")});for(let e of r.signals||[]){if(e.tone!=="err"||mt.has(e.id))continue;let a=Ve[e.id];if(a){t.delete("trust_boundaries"),t.set(e.id,{id:e.id,rowId:"trust_boundaries",...a,tech:K(e.evidence||a.title),file:e.file,line:e.line,uri:e.uri});continue}let d=gt[e.id]??e.id,s=t.get(d);if(s){e.evidence&&(s.tech=K(e.evidence)),!s.file&&e.file&&Object.assign(s,{file:e.file,line:e.line,uri:e.uri});continue}let o=e.id==="test_regression",l=e.evidence||`The ${e.id.replace(/_/g," ")} check failed`;t.set(d,{id:d,title:o?"A test that used to pass now fails.":K(l),fix:o?"Make that test pass again.":"Resolve this check and run the check again.",tech:K(l),file:e.file,line:e.line,uri:e.uri})}return[...t.values()]}function Nt(r,t){let e=le(r).toLowerCase(),a=le(String(t??"")).toLowerCase();return!!e&&a.startsWith(e)&&!/^\w/.test(a.slice(e.length))}function Mt(r,t){let e=(t.reviewSummary?.items||[]).filter(h=>h.blocking),a,d,s;if(r.id==="review_md"&&r.axis==="verifier")a=t.verifier?.reviewMdViolations??[],s=h=>e.some(p=>Nt(p.ruleRef,h)),d=h=>({...t,verifier:{...t.verifier,reviewMdViolations:h}});else if(r.id==="test_integrity")a=t.assertionSummary?.flaggedFiles??[],s=h=>e.some(p=>p.category==="test_weakening"&&de(p.file)===de(h.path)),d=h=>({...t,assertionSummary:{...t.assertionSummary,flaggedFiles:h}});else return r;let o=a.filter(h=>!s(h));if(o.length===a.length)return r;if(o.length===0)return null;let l=(t.guardrails||[]).find(h=>h.id===r.id)??{id:r.id,detail:r.tech};return{...r,...Ue(l,d(o))}}function Se(r,t){let e=be.find(l=>l.key===r.axis),a=e?t?.[e.key]:null,d=r.ref??`${r.id} check`,s=a?.attached?"":Pt(r.tech),o={uri:r.uri||null,...xe(de(r.file),r.line)};return{id:r.id,title:r.title,by:e?`Found by ${e.label}`:"Found by automated checks",fix:r.fix,...o,sources:[{label:null,text:r.tech,...o}],refs:[s?`${d} (recorded result: "${s}")`:d],reportKeys:a?.attached||a?.reportFile?[e.key]:[],reviewers:e?[e.label]:[],reviewerKeys:e?[e.key]:[],blocking:!0}}function Lt(r,{reviewers:t,failedChecks:e,problems:a}){let d=r.reviewSummary?.axes,s=e.map(l=>Mt(l,r)).filter(Boolean).map(l=>Se(l,d)),o=l=>[...a,...s].some(h=>h.blocking&&h.reportKeys.includes(l));for(let l of t)l.answer!=="no"||o(l.key)||s.push(Se({id:`${l.key}_says_no`,ref:`${Re[l.key]} verdict`,axis:l.key,title:K(ce(l.plainSummary||l.summary||`${l.label} says no`,160)),fix:"Read what this reviewer wrote in the full report.",tech:K(l.summary||"The report lists no blocking findings.")},d));if(s.length===0&&!a.some(l=>l.blocking)){let l=r.decision?.why||"A check failed";s.push(Se({id:"blocked",title:K(ce(l,160)),fix:"Resolve this check and run the check again.",tech:K(l)}))}return s}function Ye(r){let t=String(r??"");if(!t||t.length>400)return"";if(/^[\w./:@+-]+$/.test(t))return t;let e=a=>Array.from({length:a.length},(d,s)=>`\\u${a.charCodeAt(s).toString(16).padStart(4,"0")}`).join("");return JSON.stringify(t).replace(/[^\p{L}\p{N}\p{M}\p{P}\p{S} ]|`/gu,e)}function Pt(r){let t=String(r??"").replace(/["`\u201c\u201d]/g,"'").replace(/[^\p{L}\p{N}\p{M}\p{P}\p{S} ]+/gu," ");return ce(t.trim(),160)}function It(r,t){let e=Re[r.axis]??"report",a=t.indexOf(r)+1;if(r.axis==="critic"&&r.id==="CRITIC-1")return`${e} strongestObjection`;let d=String(r.id??""),o=r.axis!=="critic"&&/^[\w.:-]{1,48}$/.test(d)&&t.filter(p=>String(p.id??"")===d).length===1?d:`${r.axis==="critic"?"smell":"finding"} ${a}`,{fullWhere:l}=xe(de(r.file),r.line),h=Ye(l);return`${e} ${o}${h?` (${h})`:""}`}function Ot(r,{state:t,reviewers:e,failedChecks:a}){let d=Array.isArray(r.reviewSummary?.items)?r.reviewSummary.items:[],s=d.map(p=>{let i={...p,ref:It(p,d.filter(f=>f.axis===p.axis)),file:de(p.file),line:Number.isInteger(p.line)&&p.line>0?p.line:null};return{...i,symbolKey:St(i)}}),o=$t(s),l=[];for(let p of s){let i=l.find(f=>At(f,p,o));i?(i.items.push(p),i.line??=p.line,i.uri??=p.uri||null,i.symbolKey??=p.symbolKey):l.push({file:p.file,line:p.line,uri:p.uri||null,ruleRef:p.ruleRef||null,symbolKey:p.symbolKey,items:[p]})}let h=l.map(Bt);return t==="blocked"&&h.push(...Lt(r,{reviewers:e,failedChecks:a,problems:h})),h.sort((p,i)=>p.blocking!==i.blocking?p.blocking?-1:1:p.reviewers.length!==i.reviewers.length?i.reviewers.length-p.reviewers.length:String(p.file||"").localeCompare(String(i.file||""))||(p.line||0)-(i.line||0))}function Dt({lead:r,reviewers:t,touchesGov:e}){let a=t.find(s=>s.answer==="ask"),d=t.find(s=>s.answer==="concerns");return e?`${r?"It also":"This change"} touches the code that limits what agents can do, and only a person can approve that.`:a?`${a.label} wants a person to decide.`:d?`${d.label} has concerns, so a person must decide.`:"Changes with this much risk need a person to approve them."}function jt(r,t){return t.some(e=>e.outOfDate)?"You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong.":r.header?.freshness==="missing_receipts"?"The reviewers answered, but no passing test run is saved for this version.":r.proveTest?.stale?"The code changed after we proved that the tests catch this change, so that proof may be wrong.":"The code changed after the last test run, so the old result may be wrong."}function Ht({summary:r,reviewers:t,problems:e,touchesGov:a}){let d=Ee(t,["no"]);if(d)return d;let s=e.filter(p=>p.blocking),o=t.filter(p=>p.answer==="no"||s.some(i=>i.reviewerKeys.includes(p.key))),l;if(o.length>0){let p=s.filter(f=>f.reviewerKeys.length>0).length,i=s.length-p;l=`${Ge(o.map(f=>f.label))} found ${re(p,"problem")} that must be fixed first.`,i>0&&(l+=` Automated checks found ${i} more.`)}else l=s.length===1?s[0].title:`${s.length} automated checks stopped it.`;let h=r||(a?"This change decides what agents can do without asking you.":"");return h?`${h} ${l}`:l}function Wt(r,{state:t,reviewers:e,problems:a,touchesGov:d}){if(t==="stale")return jt(r,e);let s=K(ce(r.intentStrip?.goal,110));if(t==="unchecked"){let p=e.some(i=>i.answer!=="none"&&i.attached)?"Nobody has checked if it works, so we cannot say if it is safe.":"We cannot say if it is safe until the reviewers look at it.";return[s,p].filter(Boolean).join(" ")}let o=Ee(e,["ask"])||Ee(e,["yes","notes","concerns"]);if(t==="blocked")return Ht({summary:o,reviewers:e,problems:a,touchesGov:d});if(t==="your_turn"){let p=e.find(f=>f.answer==="ask")?.summary,i=o||K(ce(p,240))||s;return[i,Dt({lead:i,reviewers:e,touchesGov:d})].filter(Boolean).join(" ")}if(o)return o;let l=Number(r.reading?.totalFiles??0),h=l>0?`Nothing in the ${re(l,"changed file")} needs fixing.`:"Nothing needs fixing.";return[s,h].filter(Boolean).join(" ")}function Kt(r,{state:t,problems:e,touchesGov:a}){let d=r.reading||{},s=Number(d.totalFiles??0),o=new Map;for(let m of e)if(!(t==="blocked"&&!m.blocking))for(let w of new Set(m.sources.map(y=>y.file).filter(Boolean)))o.set(w,(o.get(w)||0)+1);let l=new Set;for(let m of r.signals||[])if(m.id==="new_path"){for(let w of String(m.evidence||"").split(",")){let y=de(w);y&&l.add(y)}m.file&&l.add(de(m.file))}let h=new Map;for(let m of d.reviewFirst||[]){let w=de(m.path);h.set(w,{path:w,name:Ae(w),line:m.line||1,uri:m.uri||null,tier:Number(m.tier??1),signals:Array.isArray(m.signals)?m.signals:[],additions:Number(m.additions??0),deletions:Number(m.deletions??0),isNew:l.has(w)})}for(let m of d.remainingClusters||[])for(let w of m.files||[]){let y=de(w.path);h.has(y)||h.set(y,{path:y,name:Ae(y),line:w.line||1,uri:w.uri||null,tier:Number(w.tier??0),signals:Array.isArray(w.signals)?w.signals:[],additions:Number(w.additions??0),deletions:Number(w.deletions??0),isNew:l.has(y)})}let p={blocked:(m,w)=>w>0,your_turn:(m,w)=>w>0||m.tier>=3||m.signals.includes("touches_governance"),ready:m=>m.tier>=2}[t],i=[],f=new Set;for(let[m,w]of h.entries()){let y=o.get(m)||0;if(p?.(w,y)){f.add(m);let B=[];y>0&&B.push(re(y,t==="blocked"?"problem":"note")),t!=="blocked"&&w.tier>=2&&B.push(a&&w.tier>=3?"touches agent limits":"high risk"),w.isNew&&B.push("new file"),i.push({...w,problemCount:y,note:B.join(", ")||"flagged"})}}i.sort((m,w)=>w.problemCount-m.problemCount||w.tier-m.tier||m.path.localeCompare(w.path));let c=[...h.values()].filter(m=>!f.has(m.path)),v;if(s===0)v="No changed files against the base branch.";else if(i.length>0){let m=i.length===1?"this one":`these ${i.length}`,w=t==="your_turn"?"before you approve":"first",y=c.length>0&&t!=="ready"?` No problems were found in the other ${c.length}.`:"";v=`Read ${m} ${w}.${y}`}else t==="ready"?v=s===1?"The changed file is low risk.":`All ${s} changed files are low risk.`:v=`${re(s,"file")} changed.`;return{totalFiles:s,label:re(s,"file"),summary:v,priorityFiles:i,otherFiles:c}}function qt(r,{failedIds:t,missing:e}){let a=[];for(let s of r.guardrails||[])s.tone!=="warn"||t.has(s.id)||(s.id!=="freshness"?a.push(K(`${s.label}: ${s.detail}`)):r.header?.freshness==="missing_receipts"?a.push("No passing test run is saved for this version."):a.push("The last check ran on an older version of the code."));let d=r.proveTest||{};if(t.has("prove_test")||(d.attached&&d.stale?a.push("The proof that the tests catch this change is out of date."):d.attached&&d.status!=="PROVEN"?a.push("We could not tell if the tests catch this change."):!d.attached&&e.includes("prove_test_proven")&&a.push("We have no proof yet that the tests catch this change.")),r.backPressure?.queueFull){let s=Number(r.backPressure.pendingHumanReviews??r.backPressure.maxPendingHumanReviews??0);a.push(`${re(s,"other change is","other changes are")} already waiting for a person.`)}return a}function Vt(r,{failedChecks:t,missing:e}){let a=new Set(t.map(f=>f.rowId??f.id)),d=qt(r,{failedIds:a,missing:e}),s=(r.guardrails||[]).filter(f=>f.tone==="ok"&&!a.has(f.id)).map(f=>We[f.id]||xt(f.label));r.proveTest?.attached&&r.proveTest.status==="PROVEN"&&!r.proveTest.stale&&s.push(We.prove_test);let o=[...t.map(f=>f.title),...d],l;t.length>0?l=`${$e(a.size,!0)} ${a.size===1?"check":"checks"} failed. ${o.join(" ")}`:o.length>0?l=o.join(" "):s.length>0?l=`All ${s.length} automated checks passed.`:l="No automated checks recorded yet.";let h="";s.length>0&&(h=`${o.length>0?`The other ${s.length} passed`:"Checked"}: ${Ge(s)}.`);let p=Array.isArray(r.verifier?.dropped)?r.verifier.dropped:[],i=r.trustSummary?.autoMergeReason?K(r.trustSummary.autoMergeReason):null;return{lead:l,sub:h,open:d,dropped:p,trustLine:i}}function Gt(r){let t=r.filter(s=>s.attached&&s.answer!=="none");if(t.length===0)return"No reviewers have checked this change yet.";let e=`${$e(t.length,!0)} ${t.length===1?"reviewer":"reviewers"}`,a=t.filter(s=>s.outOfDate).length;if(a===t.length)return`${e} checked an older version.`;let d=t.length===1?`${e} checked it.`:`${e} checked it, each on their own.`;return a>0?`${d} ${$e(a,!0)} of them saw an older version.`:d}function Ut(r,t){let e=new Set(r.flatMap(a=>a.reportKeys));return Object.entries(Re).filter(([a])=>e.has(a)).map(([a,d])=>{let s=String(t?.[a]?.verifiedHead??""),o=String(t?.[a]?.reportFile?.sha256??""),l=String(t?.[a]?.reportFile?.localPath??""),h=/^(?:[A-Za-z]:\\|\\\\)/.test(l),p=Ye(h?l.replace(/\\/g,"/"):l),i=[p?`file ${p}`:"",/^[0-9a-f]{7,40}$/i.test(s)?`reviewed commit ${s}`:"",/^[0-9a-f]{64}$/i.test(o)?`sha256 ${o.slice(0,12)}`:""].filter(Boolean);return i.length>0?`${d} (${i.join(", ")})`:d})}function Yt(r,{needsApproval:t,reviewRound:e,axes:a}){let d=r.map((h,p)=>`${p+1}) ${h.refs.join(" = ")}`).join("; "),s=Ut(r,a),o=s.length>0?` Before you edit, check that these are still the same reports: ${s.join("; ")}. If one changed, stop and ask me again.`:"",l=t?` I approve one more fix round${e>0?` after round ${e}`:""}, for this list only.`:"";return`/astack-mode Fix ${re(r.length,"blocking problem")}, then re-verify on HEAD: ${d}.${o}${l}`}function Qt({reviewers:r,blockingProblems:t,reviewRound:e,maxReviewRounds:a,roundState:d,axes:s}){let o=t.length,l=e>=a,h=r.find(v=>v.escalated),p=l||!!h||d==="escalated",i=e>0?`Review try ${e} of ${a}.`:"";l?i=`The agents used all ${a} tries, so they need your OK.`:h?i=`${h.label} wants a person to decide.`:p?i="The agents stopped early, so they need your OK.":r.some(v=>v.outOfDate&&t.some(m=>m.reviewerKeys.includes(v.key)))&&(i="Some answers are about older code, so a new check may clear them.");let f=o===1?"Fix this problem":`Fix all ${o}`,c=o===1?"Approve and fix it":`Approve and fix all ${o}`;return{lead:`Fix ${re(o,"problem")}, then check again.`,sub:i,workingLead:`Fixing ${re(o,"problem")} now.`,workingSub:"This card updates after the next check.",primary:{id:"fix_all",label:p?c:f,prompt:Yt(t,{needsApproval:p,reviewRound:e,axes:s})},secondary:{id:"toggle_problems",labelClosed:o===1?"See the problem":"See the problems",labelOpen:o===1?"Hide the problem":"Hide the problems"}}}function Xt({state:r,problems:t}){return{lead:"Run the check on your latest code.",sub:r==="stale"?"The old answers stay in the full report.":"",workingLead:"Checking your latest code now.",workingSub:"This card updates when the reviewers finish.",primary:{id:"check_again",label:r==="stale"?"Check again":"Start the check"},secondary:t.length>0?{id:"toggle_problems",labelClosed:"See the old notes",labelOpen:"Hide the old notes"}:null}}function Zt({files:r,checks:t,noteCount:e,absent:a,touchesGov:d}){let s=r.priorityFiles.length,o="";a?o=`${a.label} has not checked it yet.`:t.open.length>0?o=t.open[0]:e>0?o=`The reviewers left ${re(e,"note")}.`:d&&s===1?o="It is the one that touches those limits.":d&&s>1&&(o=`These are the ${s} that touch those limits.`);let l="the changes",h={id:"full_report",label:"Full report"};return s>0?(l=re(s,"file"),h={id:"read_files",label:s===1?"Read the file":`Read the ${s} files`}):e>0&&(l=re(e,"note"),h={id:"read_notes",label:e===1?"Read the note":`Read the ${e} notes`}),{lead:`Read ${l}, then approve.`,sub:o,workingLead:"Waiting for your approval.",workingSub:"",primary:h,secondary:{id:"approve",label:"Approve"}}}function Jt({noteCount:r}){return{lead:r>0?"Nothing you must fix.":"Nothing to fix.",sub:"Open the pull request when you are ready.",workingLead:"Ready to open.",workingSub:"",primary:{id:"open_pr",label:"Open the pull request"},secondary:null}}function Qe(r,{snapshotBadge:t=null}={}){let e=r?.viewModel,a=e.decision?.mode||"policy_gate",d=Array.isArray(e.signals)?e.signals:[],s=!!(e.trustSummary?.category==="governance"||d.some(E=>E.id==="touches_governance")),o=!!(s||e.security?.attached||d.some(E=>E.id==="security_failed"||E.id==="bundled_sidecar_permissions")),l=Array.isArray(e.missingMitigations)?e.missingMitigations:[],h={verifier:e.verifier?{attached:!!e.verifier.attached,status:e.verifier.verdict||(e.verifier.attached?"PENDING":"NOT RUN"),tone:e.verifier.verdictTone||"neutral",stale:!!e.verifier.stale,blockingCount:Number(e.verifier.counts?.important??0),totalCount:Number(e.verifier.counts?.all??0)}:{},critic:e.critic?{attached:!!e.critic.attached,status:e.critic.position||(e.critic.attached?"PENDING":"NOT RUN"),tone:e.critic.tone||"neutral",stale:!!e.critic.stale,blockingCount:e.critic.position==="oppose"?1:0,totalCount:Array.isArray(e.critic.smells)?e.critic.smells.length:0}:{},security:e.security?{attached:!!e.security.attached,status:e.security.verdict||(e.security.attached?"PENDING":"OPTIONAL"),tone:e.security.tone||"neutral",stale:!!e.security.stale,blockingCount:Number(e.security.importantCount??0),totalCount:Number(e.security.counts?.all??0)}:{}},p=be.map(E=>{let G=e.reviewSummary?.axes?.[E.key]||h[E.key]||{};return{key:E.key,label:E.label,ringIndex:E.ringIndex,...yt(E,G,{mode:a,freshness:e.header?.freshness,hasGovOrSecTrigger:o,missing:l}),plainSummary:le(G.plainSummary),summary:le(G.summary)}}),i=wt(a,p),f=Ft(e),c=Ot(e,{state:i,reviewers:p,failedChecks:f});for(let E of p)E.matchingProblems=c.filter(G=>G.reviewerKeys.includes(E.key)).length,E.clickable=E.matchingProblems>0;let v=Kt(e,{state:i,problems:c,touchesGov:s}),m=Vt(e,{failedChecks:f,missing:l}),w=e.intentStrip?.rollbackPlan||e.actions?.rollbackCommand||"git revert HEAD",y=c.filter(E=>E.blocking),B=y.length>0?y.length:c.length,j=c.length-y.length,F=Number(e.header?.reviewRound??0),V=Number(e.header?.maxReviewRounds??3),Q=String(e.header?.roundState||""),W=p.find(E=>E.answer==="none"&&l.includes(`${E.key}_cleared`)),ne=ht[i],R;i==="blocked"?R=Qt({reviewers:p,blockingProblems:y,reviewRound:F,maxReviewRounds:V,roundState:Q,axes:e.reviewSummary?.axes}):i==="your_turn"?((W||p.some(E=>E.answer==="ask"||E.answer==="concerns"))&&(ne="Your turn to decide"),R=Zt({files:v,checks:m,noteCount:j,absent:W,touchesGov:s})):i==="ready"?R=Jt({noteCount:j}):(i==="unchecked"&&p.some(E=>E.attached&&E.answer!=="none")&&(ne="Not fully checked yet"),R=Xt({state:i,problems:c}));let N=e.header||{},P=e.decision||{},q=[{label:"Risk tier",value:`Tier ${N.riskTier??1} (${N.riskLabel||"medium"})`},{label:"Risk score",value:`${Number(P.inherentScore??0).toFixed(2)} -> ${Number(P.residualScore??0).toFixed(2)} (${P.residual||"medium"})`},{label:"Freshness",value:`${N.freshness||"unknown"} (${N.shortHead||"none"})`},{label:"Review round",value:`${F}/${V} (${Q||"open"})`}];e.trustSummary?.line&&q.push({label:"Trust",value:e.trustSummary.line});let M=`PR Dossier: ${P.badge||a} (${ne}), Tier ${N.riskTier??1} (${N.riskLabel||"medium"}), freshness=${N.freshness||"unknown"}, inherent=${Number(P.inherentScore??0).toFixed(2)}, residual=${Number(P.residualScore??0).toFixed(2)}, problems=${c.length}, round=${F}/${V}.`;return{mode:a,state:i,headline:ne,subtitle:vt(e,t),whyText:Wt(e,{state:i,reviewers:p,problems:c,touchesGov:s}),howLead:Gt(p),reviewers:p,problems:c,problemActionCount:B,noteCount:j,whatNext:R,footer:{files:v,checks:m,undo:w,undoLead:/^(?:git|gh)\s/.test(w)?"Run this to take the change back out.":"How to take the change back out.",fullReport:{canOpenFile:!!(e.actions?.canOpenPrReview&&e.actions?.prReviewUri),prReviewUri:e.actions?.prReviewUri||null,metrics:q,attachSummaryText:M}}}}function Xe(r,t){return r==="blocked"?"var(--pd-err)":r==="stale"||r==="notes"?"var(--pd-warn)":r==="passed"?t==="ready_to_ship"?"var(--pd-ok)":"var(--pd-ring-pass)":r==="skipped"?"var(--pd-ring-skip)":"var(--pd-ring-muted)"}function Ze(r,{working:t=!1,animateDraw:e=!0}={}){let{mode:a,state:d,reviewers:s}=r,o=s.some(c=>c.ringState==="blocked"),l=s.every(c=>c.ringState==="blocked"),h=s.every(c=>c.ringState==="stale"),p=s.every(c=>!c.attached),i;t?i="Checking the code now":l?i="Three open rings: all three reviewers said no":h?i="Three dashed rings: every review is out of date":a==="ready_to_ship"?i="Closed green rings with a filled center: safe to merge":d==="unchecked"&&p?i="Three grey rings: nobody has checked this change yet":d==="your_turn"&&s.every(c=>c.answer==="yes"||c.answer==="skipped")?i="Closed rings with an open center: waiting for your approval":i=`Reviewer rings: ${s.map(c=>`${c.label} ${c.statusText}`).join(", ")}`;let f=ae("svg",{class:"pd-hero-rings",width:104,height:104,viewBox:"0 0 104 104",fill:"none","stroke-width":6,role:"img","aria-label":i});return ft.forEach((c,v)=>{let w=s[v]?.ringState||"not_run",y={cx:52,cy:52,r:c.r,stroke:t?"var(--pd-err)":Xe(w,a)};t||w==="blocked"?(y["stroke-dasharray"]=c.openDash,y["stroke-linecap"]="round",(t||e)&&(y.class=t?c.turnCls:c.drawCls),y.style=`transform-origin: 52px 52px; transform: rotate(${c.rot}deg)`):w==="stale"&&(y["stroke-dasharray"]=c.staleDash,y["stroke-linecap"]="butt"),f.appendChild(ae("circle",y))}),!t&&a==="ready_to_ship"?f.appendChild(ae("circle",{cx:52,cy:52,r:7,fill:"var(--pd-ok)",stroke:"none"})):!t&&d==="your_turn"?f.appendChild(ae("circle",{cx:52,cy:52,r:6,stroke:"var(--pd-warn)","stroke-width":4,fill:"none"})):!t&&a==="defect_blocked"&&!o?f.appendChild(ae("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-err)","stroke-width":4.5,"stroke-dasharray":"32 12","stroke-linecap":"round",fill:"none",style:"transform-origin: 52px 52px; transform: rotate(-35deg)"})):!t&&d==="unchecked"&&p&&f.appendChild(ae("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-warn)","stroke-width":4,"stroke-dasharray":"6 4",fill:"none"})),f}function Te(r,t,e){let a=ae("svg",{class:"pd-mini-ring",width:28,height:28,viewBox:"0 0 28 28",fill:"none","stroke-width":2.4,"aria-hidden":"true"});return ut.forEach((d,s)=>{let o=s===r,l={cx:14,cy:14,r:d.r,stroke:o?Xe(t,e):"var(--pd-ring-muted)"};o&&t==="blocked"?(l["stroke-dasharray"]=d.openDash,l["stroke-linecap"]="round",l.transform=`rotate(${d.rot} 14 14)`):o&&t==="stale"&&(l["stroke-dasharray"]=d.staleDash,l["stroke-linecap"]="butt"),a.appendChild(ae("circle",l))}),a}function Je(r=!1){let t=ae("svg",{class:r?"pd-chev pd-chev-open":"pd-chev",width:16,height:16,viewBox:"0 0 16 16",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});return t.appendChild(ae("path",{d:"M6 3.5 10.5 8 6 12.5"})),t}var et=new WeakMap;function er(r,t){let{header:e,reviewSummary:a}=r.viewModel,d=Object.values(a?.axes??{}).map(s=>[s?.status,s?.verifiedHead,s?.reportFile?.sha256]);return JSON.stringify([r.workspaceDir,e?.shortHead,e?.reviewRound,t.mode,d,t.problems,t.whatNext?.primary?.prompt])}var tr=new Set(["verifier","critic","security"]);function ze(r){if(typeof r!="string"||!r.trim())return!1;try{let t=new URL(r);return t.protocol==="file:"&&(t.hostname===""||t.hostname==="localhost")}catch{return!1}}function Y(r,t,e){let a=n("button",r,t);return a.type="button",typeof e=="function"&&a.addEventListener("click",e),a}function tt(r){typeof r?.scrollIntoView=="function"&&r.scrollIntoView({behavior:"smooth",block:"nearest"})}function Be(r,t,e){let a=typeof r?.querySelectorAll=="function"?r.querySelectorAll("button"):[];for(let d of a)if(d?.getAttribute?.(t)===e&&typeof d.focus=="function"){d.focus();return}}function he(r,t,e={},{snapshotBadge:a=null}={}){let d=r||(typeof document<"u"?document.getElementById("app"):null);if(!d)return;if(!t?.evidence){se("AStack PR Dossier","Could not compile PR dossier.",d);return}if(!t?.viewModel){se("AStack PR Dossier","Dossier view model unavailable. Re-run /pre-pr.",d);return}let s=e?.stateKey||d,o=et.get(s);o||(o={panel:null,pick:-1,who:null,working:!1,copiedKey:null,showAllFiles:!1,showDropped:!1,appliedInitialAxis:null,animatedHero:!1,lastDataStamp:null,keyCleanup:null,identity:null,late:new Map},et.set(s,o));let l=Qe(t,{snapshotBadge:a}),h=`${t?.viewModel?.header?.shortHead||""}:${l.mode}:${l.problems.length}:${e?.mode||""}:${a?.label||""}`;o.lastDataStamp!==null&&o.lastDataStamp!==h&&(o.working=!1,o.pick=-1,o.panel=null,o.who=null),o.lastDataStamp=h;let p=er(t,l);o.identity!==null&&o.identity!==p&&(o.working=!1,o.copiedKey=null),o.identity=p;let i=o.late.get(p);i&&(o.late.delete(p),Object.assign(o,i.change),i.status&&queueMicrotask(()=>y()?.setStatus(i.status)));let f=!e?.readOnly&&!a&&e?.mode!=="static",c=!a&&e?.mode!=="static";e?.initialAxis&&e.initialAxis!==o.appliedInitialAxis&&(o.appliedInitialAxis=e.initialAxis,tr.has(e.initialAxis)&&(o.panel="problems",o.who=e.initialAxis,o.pick=-1)),typeof o.keyCleanup=="function"&&(o.keyCleanup(),o.keyCleanup=null);let v=u=>e?.setStatus?e.setStatus(u):J(u,d),m=()=>he(d,t,e,{snapshotBadge:a}),w=n("section","pd-card");o.view={identity:p,card:w,targetRoot:d,rerender:m,setStatus:v};let y=()=>{let{view:u}=o;return u.card.parentNode===u.targetRoot&&u.targetRoot.isConnected!==!1&&u.identity===p?u:null},B=(u,k)=>{let x=y();if(!x){o.late.set(p,{change:{...o.late.get(p)?.change,...u},status:k});return}Object.assign(o,u),x.rerender(),k&&x.setStatus(k)},j=e?.hostCaps||{},F=null,V=u=>{let k=o.panel===u?null:u;o.panel=k,o.who=null,o.pick=-1,o.copiedKey=null,F=k,m()},Q=()=>{o.panel="problems",o.who=null,o.pick=-1,o.copiedKey=null,F="problems",m(),Be(d,"data-pd-prob-idx","0")},W=async(u,k)=>{let x="",C=await k(A=>{x=A});B({copiedKey:C?u:null},x)},ne=u=>{o.panel==="problems"&&o.who===u&&!o.working?o.who=null:(o.panel="problems",o.who=u,o.working=!1,F="problems"),o.pick=-1,o.copiedKey=null,m()},R=async(u,k,x)=>{let C="",A=await je(u,{actions:e,setStatus:I=>{C=I,y()?.setStatus(I)},label:k,manualOnly:!0});if(A?.mode==="sent"&&A?.ok){B({working:!0,panel:null,who:null,pick:-1,copiedKey:null},C);return}B({copiedKey:A?.copied?x:null},C)},N=(u,k,x,C)=>{if(c&&ze(u)&&typeof e?.openFile=="function"){e.openFile(u,k,x||1);return}W(C,A=>te(`${k}:${x||1}`,"file path",A))};w.setAttribute("aria-label","AStack PR dossier");let P=n("div","pd-row pd-header");P.appendChild(Ze(l,{working:o.working,animateDraw:!o.animatedHero})),o.animatedHero=!0;let q=n("div","pd-title-wrap");q.appendChild(n("h1","pd-title",l.headline));let M=n("div","pd-subtitle");if(M.appendChild(n("span","",l.subtitle.prefix)),l.subtitle.detail&&M.appendChild(n("span",l.subtitle.mono?"pd-sub-mono":"pd-sub-text",l.subtitle.detail)),l.subtitle.snapshotBadge?.label){let u=fe(l.subtitle.snapshotBadge.tone);M.appendChild(n("span",`pd-snapshot-pill ${u}`.trim(),l.subtitle.snapshotBadge.label))}q.appendChild(M),P.appendChild(q),w.appendChild(P);let E=n("div","pd-row");E.appendChild(n("h2","pd-label pd-label-why","Why")),E.appendChild(n("p","pd-lead",l.whyText)),w.appendChild(E);let G=n("div","pd-row");G.appendChild(n("h2","pd-label","How we know"));let ee=n("div","pd-how-body");ee.appendChild(n("p","pd-how-lead",l.howLead));let O=n("div","pd-reviewers");for(let u of l.reviewers){let k=o.panel==="problems"&&o.who===u.key&&!o.working,x=n("span","pd-rev-text");if(x.appendChild(n("span","pd-rev-name",u.label)),x.appendChild(n("span","pd-rev-status",u.statusText)),u.clickable){let C=Y(`pd-soft pd-rev-btn${k?" is-active":""}`,null,()=>ne(u.key));C.setAttribute("data-pd-reviewer",u.key),C.setAttribute("aria-pressed",String(k)),C.setAttribute("aria-label",`${u.label} ${u.statusText.toLowerCase()}. Show what it found`),C.appendChild(Te(u.ringIndex,u.ringState,l.mode)),C.appendChild(x),O.appendChild(C)}else{let C=n("div","pd-rev-cell");C.setAttribute("data-pd-reviewer",u.key),C.appendChild(Te(u.ringIndex,u.ringState,l.mode)),C.appendChild(x),O.appendChild(C)}}ee.appendChild(O),G.appendChild(ee),w.appendChild(G);let g=n("div","pd-row");g.appendChild(n("h2","pd-label pd-label-next","What next"));let b=n("div","pd-next-body");if(o.working){let u=n("div","pd-next-copy");u.setAttribute("role","status"),u.appendChild(n("p","pd-next-lead",l.whatNext.workingLead)),l.whatNext.workingSub&&u.appendChild(n("p","pd-next-sub",l.whatNext.workingSub)),b.appendChild(u);let k=n("div","pd-btn-row"),x=Y("pd-soft pd-btn","Stop",()=>{o.working=!1,m()});k.appendChild(x),b.appendChild(k)}else{let u=n("div","pd-next-copy");u.appendChild(n("p","pd-next-lead",l.whatNext.lead)),l.whatNext.sub&&u.appendChild(n("p","pd-next-sub",l.whatNext.sub)),b.appendChild(u);let k=n("div","pd-btn-row"),x=l.whatNext.primary,C=x.id==="fix_all"||x.id==="check_again"||x.id==="open_pr";if(f||!C){let I=x.label;x.id==="fix_all"&&o.copiedKey==="fix"?I="Fix prompt copied":x.id==="check_again"&&o.copiedKey==="check"?I="Check prompt copied":x.id==="open_pr"&&o.copiedKey==="open_pr"&&(I="Prompt copied");let H=Y("pd-go pd-btn",I,()=>{if(x.id==="fix_all")R(x.prompt||"/astack-mode Fix the verified blocking findings and re-verify on HEAD.","/astack-mode fix prompt","fix");else if(x.id==="check_again")R("/pre-pr Re-compile PR dossier and verify HEAD.","/pre-pr","check");else if(x.id==="read_files"){let U=l.footer.files.priorityFiles;c&&U.length===1&&ze(U[0].uri)&&typeof e?.openFile=="function"?e.openFile(U[0].uri,U[0].path,U[0].line||1):(o.panel="files",o.who=null,o.pick=-1,F="files",m())}else x.id==="read_notes"?Q():x.id==="full_report"?V("report"):x.id==="open_pr"&&R("/astack-mode Open the pull request for this verified branch.","open PR prompt","open_pr")});H.setAttribute("data-pd-action",x.id),k.appendChild(H)}let A=l.whatNext.secondary;if(A){if(A.id==="toggle_problems"){let I=o.panel==="problems",H=Y("pd-soft pd-btn pd-btn-outline",I?A.labelOpen:A.labelClosed,()=>V("problems"));H.setAttribute("data-pd-panel-trigger","problems"),H.setAttribute("aria-expanded",String(I)),k.appendChild(H)}else if(A.id==="approve"&&f){let I=o.copiedKey==="approve"?"Approval copied":A.label,H=Y("pd-soft pd-btn pd-btn-outline",I,()=>{R("Approved after reviewing the PR dossier. Ready to merge or open the pull request.","PR approval","approve")});H.setAttribute("data-pd-action","approve"),k.appendChild(H)}}k.children.length>0&&b.appendChild(k)}g.appendChild(b),w.appendChild(g);let _=null;if(o.panel==="problems"&&!o.working){let u=n("div","pd-problems");u.setAttribute("data-pd-panel","problems"),_=u;let k=l.problems.filter(x=>!o.who||x.reviewerKeys.includes(o.who));if(o.who){let x=l.reviewers.find(U=>U.key===o.who)?.label||o.who,C=k.filter(U=>U.blocking).length,A=k.length-C,I=n("div","pd-filter-bar");I.appendChild(n("p","pd-filter-text",C>0?`${x} found ${C} of the ${l.problemActionCount}`:`${x} left ${A} ${A===1?"note":"notes"}`));let H=Y("pd-quiet pd-inline-btn","Show all",()=>{o.who=null,o.pick=-1,m()});H.setAttribute("data-pd-action","clear_filter"),I.appendChild(H),u.appendChild(I)}if(k.length===0)u.appendChild(n("p","pd-empty","No matching problems in this view."));else{let x=k.some(C=>C.blocking);l.problems.forEach((C,A)=>{if(o.who&&!C.reviewerKeys.includes(o.who))return;x&&!C.blocking&&(x=!1,u.appendChild(n("p","pd-prob-split","Smaller notes. These do not block the merge.")));let I=o.pick===A,H=n("div","pd-prob-item"),U=Y("pd-soft pd-prob-btn",null,()=>{o.pick=o.pick===A?-1:A,o.copiedKey=null,m()});U.setAttribute("data-pd-prob-idx",String(A)),U.setAttribute("aria-expanded",String(I));let Z=n("span","pd-prob-head");if(Z.appendChild(n("span","pd-prob-title",C.title)),Z.appendChild(n("span","pd-prob-by",C.by)),U.appendChild(Z),U.appendChild(Je(I)),H.appendChild(U),I){let pe=n("div","pd-prob-detail");pe.appendChild(n("span","pd-detail-key","The fix")),pe.appendChild(n("span","pd-detail-val",C.fix)),pe.appendChild(n("span","pd-detail-key","In the code"));let Fe=n("span","pd-detail-code-col");C.sources.forEach((oe,it)=>{let ge=n("span","pd-source");if(oe.label&&C.sources.length>1&&ge.appendChild(n("span","pd-source-name",oe.label)),ge.appendChild(n("span","pd-detail-tech",oe.text)),oe.where){let Ne=`p:${C.id}:${it}`,at=o.copiedKey===Ne?"Path copied":oe.where,Me=Y("pd-quiet pd-where-btn",at,()=>{N(oe.uri,oe.file,oe.line,Ne)});Me.title=oe.fullWhere||oe.where,ge.appendChild(Me)}Fe.appendChild(ge)}),pe.appendChild(Fe),H.appendChild(pe)}u.appendChild(H)})}w.appendChild(u)}let T=n("footer","pd-footer"),z=n("nav","pd-nav");z.setAttribute("aria-label","More about this change");let D=Y(`pd-quiet pd-nav-btn${o.panel==="files"?" is-active":""}`,l.footer.files.label,()=>V("files"));D.setAttribute("data-pd-panel-trigger","files"),D.setAttribute("aria-expanded",String(o.panel==="files"));let X=Y(`pd-quiet pd-nav-btn${o.panel==="checks"?" is-active":""}`,"Checks",()=>V("checks"));X.setAttribute("data-pd-panel-trigger","checks"),X.setAttribute("aria-expanded",String(o.panel==="checks"));let $=Y(`pd-quiet pd-nav-btn${o.panel==="undo"?" is-active":""}`,"Undo",()=>V("undo"));$.setAttribute("data-pd-panel-trigger","undo"),$.setAttribute("aria-expanded",String(o.panel==="undo"));let L=Y(`pd-quiet pd-nav-btn pd-nav-right${o.panel==="report"?" is-active":""}`,"Full report",()=>V("report"));L.setAttribute("data-pd-panel-trigger","report"),L.setAttribute("aria-expanded",String(o.panel==="report")),z.append(D,X,$,L),T.appendChild(z);let S=null;if(o.panel==="files"){let u=n("div","pd-drawer");u.setAttribute("data-pd-panel","files"),S=u,u.appendChild(n("p","pd-drawer-lead",l.footer.files.summary));let{priorityFiles:k,otherFiles:x}=l.footer.files;if(k.length>0){let C=n("div","pd-file-list");for(let A of k){let I=n("div","pd-file-row"),H=Y("pd-quiet pd-file-btn",A.name,()=>{N(A.uri,A.path,A.line,`f:${A.path}`)});H.title=A.path,I.appendChild(H),I.appendChild(n("span","pd-file-note",A.note)),C.appendChild(I)}u.appendChild(C)}if(x.length>0){if(k.length===0||o.showAllFiles){let C=n("div","pd-file-list");for(let A of x){let I=n("div","pd-file-row"),H=Y("pd-quiet pd-file-btn",A.name,()=>{N(A.uri,A.path,A.line,`f:${A.path}`)});H.title=A.path,I.appendChild(H),I.appendChild(n("span","pd-file-note",`+${A.additions}/-${A.deletions}`)),C.appendChild(I)}u.appendChild(C)}if(k.length>0){let C=Y("pd-quiet pd-inline-btn",o.showAllFiles?`Hide other ${x.length} clean files`:`Show other ${x.length} clean files`,()=>{o.showAllFiles=!o.showAllFiles,m()});u.appendChild(C)}}T.appendChild(u)}else if(o.panel==="checks"){let u=n("div","pd-drawer");if(u.setAttribute("data-pd-panel","checks"),S=u,u.appendChild(n("p","pd-drawer-lead",l.footer.checks.lead)),l.footer.checks.sub&&u.appendChild(n("p","pd-drawer-sub",l.footer.checks.sub)),l.footer.checks.trustLine&&u.appendChild(n("p","pd-drawer-sub",l.footer.checks.trustLine)),l.footer.checks.dropped.length>0){let k=Y("pd-quiet pd-inline-btn",o.showDropped?`Hide ruled-out claims (${l.footer.checks.dropped.length})`:`Checked and ruled out (${l.footer.checks.dropped.length})`,()=>{o.showDropped=!o.showDropped,m()});if(k.setAttribute("aria-expanded",String(o.showDropped)),u.appendChild(k),o.showDropped){let x=n("ul","pd-dropped-list");for(let C of l.footer.checks.dropped){let A=n("li");A.append(n("strong","",C.claim),document.createTextNode(`: ${C.reason}`)),x.appendChild(A)}u.appendChild(x)}}T.appendChild(u)}else if(o.panel==="undo"){let u=n("div","pd-drawer");u.setAttribute("data-pd-panel","undo"),S=u,u.appendChild(n("p","pd-drawer-lead",l.footer.undoLead));let k=n("div","pd-undo-box");k.appendChild(n("code","pd-undo-code",l.footer.undo));let x=Y("pd-quiet pd-undo-copy",o.copiedKey==="undo"?"Copied":"Copy",()=>{W("undo",C=>te(l.footer.undo,"undo command",C))});k.appendChild(x),u.appendChild(k),T.appendChild(u)}else if(o.panel==="report"){let u=n("div","pd-drawer");u.setAttribute("data-pd-panel","report"),S=u;let k=n("div","pd-report-grid");for(let C of l.footer.fullReport.metrics)k.appendChild(n("span","pd-detail-key",C.label)),k.appendChild(n("span","pd-report-val",C.value));u.appendChild(k);let x=n("div","pd-btn-row");if(c&&l.footer.fullReport.canOpenFile&&ze(l.footer.fullReport.prReviewUri)&&typeof e?.openFile=="function"){let C=Y("pd-soft pd-btn pd-btn-outline pd-btn-sm","Open pr-review.md",()=>e.openFile(l.footer.fullReport.prReviewUri,"pr-review.md"));C.setAttribute("data-pd-action","open_pr_review"),x.appendChild(C)}if(f&&j?.updateModelContext&&typeof e?.updateModelContext=="function"){let C=Y("pd-soft pd-btn pd-btn-outline pd-btn-sm",o.copiedKey==="ctx"?"Summary attached":"Attach summary to chat",async()=>{try{let A=await e.updateModelContext(l.footer.fullReport.attachSummaryText);if(A?.isError===!0)throw new Error(A.errorMessage||"Host rejected context update");B({copiedKey:"ctx"},"Attached dossier summary to your next message.")}catch(A){B({copiedKey:null},`Could not attach context: ${A?.message||"host error"}`)}});C.setAttribute("data-pd-action","attach_summary"),x.appendChild(C)}x.children.length>0&&u.appendChild(x),T.appendChild(u)}if(w.appendChild(T),!e?.nested){let u=n("div","pd-status");u.id="status-line",u.setAttribute("role","status"),u.setAttribute("aria-live","polite"),w.appendChild(u)}if(typeof d.addEventListener=="function"&&typeof d.removeEventListener=="function"){let u=k=>{if(k.key==="Escape"){if(o.panel==="problems"&&o.pick>=0){k.preventDefault(),k.stopPropagation();let x=o.pick;o.pick=-1,m(),Be(d,"data-pd-prob-idx",String(x))}else if(o.panel){k.preventDefault(),k.stopPropagation();let x=o.panel;o.panel=null,o.who=null,o.pick=-1,m(),Be(d,"data-pd-panel-trigger",x)}}};d.addEventListener("keydown",u),o.keyCleanup=()=>d.removeEventListener("keydown",u)}d.replaceChildren(w),F==="problems"&&_?tt(_):F&&S&&tt(S)}function rt(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;if(!t||!t.scope){se("AStack Trust Status","Trust diagnostics unavailable.",a);return}let d=t.scope,s=t.trust,o=t.calibration,l=n("div","shell"),h=n("div","hdr");h.appendChild(n("h2","title","AStack Trust & Pipeline Status"));let p=n("div","badges"),i=d.kind==="enrolled_repo"?"ok":d.kind==="git_unregistered"?"warn":"";if(p.appendChild(n("span",`pill ${i}`.trim(),d.kind)),t.freshness&&p.appendChild(n("span",`pill ${t.freshness==="fresh"?"ok":"warn"}`,`Freshness: ${t.freshness}`)),p.appendChild(n("span","pill",`${t.receiptCount??0} receipt(s)`)),h.appendChild(p),l.appendChild(h),d.kind==="non_repo"){let f=n("div","card");f.appendChild(n("p","empty","Non-git workspace: AStack Earned Trust and receipt gates are inactive.")),l.appendChild(f)}else{let f=n("div","card");if(f.appendChild(n("h3","card-title","Repository Trust Summary")),s?(f.appendChild(n("div","row",`Repo ID: ${d.repoId||"unknown"}`)),f.appendChild(n("div","row",`Auto Mode: ${s.beastOn?"ON":"OFF"} \xB7 Promotion: ${s.promotionMode||"manual"}`)),f.appendChild(n("div","row",`Chain Valid: ${s.chainValid?"valid":"BROKEN"}${s.frozen?" (FROZEN at L0)":""}`))):f.appendChild(n("div","row muted",`Git repository (${d.repoId||"unregistered"}) \xB7 Policy present: ${t.policyPresent?"yes":"no"}`)),l.appendChild(f),o?.byCategory&&Object.keys(o.byCategory).length>0){let c=n("div","card");c.appendChild(n("h3","card-title","Category Trust Matrix"));let v=n("table","matrix-table"),m=document.createElement("thead"),w=document.createElement("tr");for(let B of["Category","Level","Ceiling","EMA","Brier","Clean/Edit/Revert"])w.appendChild(n("th","",B));m.appendChild(w),v.appendChild(m);let y=document.createElement("tbody");for(let[B,j]of Object.entries(o.byCategory)){let F=document.createElement("tr");F.appendChild(n("td","mono",B)),F.appendChild(n("td","",`L${j.level}`)),F.appendChild(n("td","",`L${j.ceiling}`)),F.appendChild(n("td","num",Number(j.score??0).toFixed(2))),F.appendChild(n("td","num",Number(j.brier??0).toFixed(3))),F.appendChild(n("td","num",`${j.clean??0}/${j.edited??0}/${j.reverted??0}`)),y.appendChild(F)}v.appendChild(y),c.appendChild(v),l.appendChild(c)}}if(!e?.nested){let f=n("div","status-line");f.id="status-line",l.appendChild(f)}a.replaceChildren(l)}var ot=[{id:"rail",label:"Rail & Intent"},{id:"commands",label:"Commands"},{id:"findings",label:"PR Findings"},{id:"topology",label:"Boundaries Topology"},{id:"doctor",label:"Doctor & Trust"}],rr=new Set(ot.map(r=>r.id));function nr(r,t){if(!t)return!1;let e=r.toLowerCase(),a=String(t).trim().toLowerCase();if(!a)return!1;if(e===a)return!0;let d=a.match(/^([1-6])\b/);return d?e.startsWith(`${d[1]}.`):a==="plan"||a.includes("investigate")||a.includes("understand")?e.startsWith("2."):a==="build"?e.startsWith("3."):a==="review"||a==="pre-pr"?e.startsWith("5."):a==="ship"||a.includes("merge")?e.startsWith("6."):e.includes(a)}var or=["1. Understand & Align","2. Implementation Plan","3. Build & Guard","4. Clean & Harden","5. Live Proof & AI Review","6. Visual PR Review & Merge"],nt=new WeakMap;function ve(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;let d=i=>e?.setStatus?e.setStatus(i):J(i,a),s=e?.hostCaps||{},o=nt.get(a);o||(o={activeTab:"rail",lastRequestedTab:null,visibilityHandler:null},nt.set(a,o)),typeof t?.tab=="string"&&rr.has(t.tab)&&t.tab!==o.lastRequestedTab&&(o.activeTab=t.tab,o.lastRequestedTab=t.tab);let l=()=>({...t?.workspaceDir?{cwd:t.workspaceDir}:{},...t?.artifactDir?{artifactDir:t.artifactDir}:{},...t?.conversationId?{conversationId:t.conversationId}:{},...t?.stage?{stage:t.stage}:{}});typeof document<"u"&&(o.visibilityHandler&&(document.removeEventListener("visibilitychange",o.visibilityHandler),o.visibilityHandler=null),typeof e?.callTool=="function"&&e?.mode!=="static"&&e?.mode!=="sidecar"&&(o.visibilityHandler=()=>{if(document.visibilityState==="visible"){let i=document.activeElement;if(i&&typeof a.contains=="function"&&a.contains(i)&&["INPUT","TEXTAREA","SELECT"].includes(i.tagName))return;e.callTool("get_workbench_state",l()).then(c=>{c?.structuredContent&&ve(a,c.structuredContent,e)}).catch(()=>{})}},document.addEventListener("visibilitychange",o.visibilityHandler)));let h=async()=>{if(typeof e?.callTool=="function"){d("Refreshing Workbench state...");try{let i=await e.callTool("get_workbench_state",l());i?.structuredContent&&(ve(a,i.structuredContent,e),d("Workbench refreshed."))}catch(i){d(`Workbench refresh failed: ${i.message}`)}}},p=()=>{let i=n("div","shell");if(e?.embedHeader!==!1){let y=n("div","hdr");y.appendChild(n("h2","title","AStack Workbench"));let B=n("div","badges");if(t?.stage&&B.appendChild(n("span","pill ok",String(t.stage))),typeof t?.latencyMs=="number"&&B.appendChild(n("span","pill",`${t.latencyMs.toFixed(1)} ms (${t.cacheHit?"warm":"cold"})`)),typeof e?.callTool=="function"){let j=n("button","btn btn-sm","Refresh");j.type="button",j.addEventListener("click",h),B.appendChild(j)}y.appendChild(B),i.appendChild(y)}let f=n("div","tabs");for(let y of ot){let B=n("button",`tab ${o.activeTab===y.id?"active":""}`,y.label);B.type="button",B.addEventListener("click",()=>{o.activeTab=y.id,p()}),f.appendChild(B)}i.appendChild(f);let c=n("div"),v={...e,nested:!0,stateKey:a,onRequestRedraw:p,setStatus:d};if(o.activeTab==="rail"){let y=n("div","card");y.appendChild(n("h3","card-title","6-Stage Pipeline Rail"));let B=String(t?.stage||"");for(let V of or){let Q=nr(V,B),W=n("div","row");W.appendChild(n("span",Q?"banner-title":"muted",V)),W.appendChild(n("span",`pill ${fe(Q?"ok":"")}`.trim(),Q?"ACTIVE":"READY")),y.appendChild(W)}c.appendChild(y);let j=n("div");ke(j,t?.commands||{},v,{compact:!0,onOpenAll:()=>{o.activeTab="commands",p()}}),c.appendChild(j);let F=n("div");He(F,t?.intent||{},v),c.appendChild(F)}else if(o.activeTab==="commands")ke(c,t?.commands||{},v,{compact:!1});else if(o.activeTab==="findings")he(c,t?.dossier||{},v);else if(o.activeTab==="topology")Oe(c,t?.audit||{},v);else if(o.activeTab==="doctor"){let y=n("div");Ce(y,t?.doctor||{},v);let B=n("div");rt(B,t?.trustStatus||{},v),c.append(y,B)}i.appendChild(c);let m=n("div","actions");if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let y=n("button","btn","Sync Context to Model");y.type="button",y.addEventListener("click",async()=>{let B=t?.dossier?.viewModel?.reviewSummary?.blockingCount??0,j=t?.audit?.ok??!0;try{let F=await e.updateModelContext(`AStack Workbench: stage=${t?.stage||"active"}, blockingFindings=${B}, archAuditOk=${j}`);if(F&&F.isError===!0)throw new Error(F.errorMessage||"Host rejected context update");d("Synced workbench summary to next chat turn.")}catch(F){d(`Could not sync context: ${F?.message||"host error"}`)}}),m.appendChild(y)}if(typeof e?.toggleAuxPane=="function"){let y=n("button","btn","Toggle Panel");y.type="button",y.addEventListener("click",()=>e.toggleAuxPane({action:"toggle"})),m.appendChild(y)}m.children.length>0&&i.appendChild(m);let w=n("div","status-line");w.id="status-line",i.appendChild(w),a.replaceChildren(i)};p()}globalThis.AStackWorkbench={render:ve,renderPrDossier:he,BASE_THEME_CSS:Le,PR_DOSSIER_CSS:Pe};})();
