(()=>{var Ne=`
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
`;var Le=`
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
`;function n(r,t="",e=null){let a=document.createElement(r);return t&&(a.className=t),e!=null&&(a.textContent=String(e)),a}function X(r,t=null){let e=t||document.getElementById("app");if(!e)return;let a=e.querySelector("#status-line")||document.getElementById("status-line");if(!a){let d=e.querySelector(".shell")||e.appendChild(n("div","shell"));a=n("div","status-line"),a.id="status-line",d.appendChild(a)}a.textContent=r||""}function ie(r,t,e=null){let a=e||document.getElementById("app");if(!a)return;let d=n("div","shell"),s=n("div","hdr");s.appendChild(n("h2","title",r));let o=n("div","badges");o.appendChild(n("span","pill err","ERROR")),s.appendChild(o);let l=n("div","card");l.appendChild(n("p","muted",t)),d.append(s,l),a.replaceChildren(d)}async function Z(r,t,e=X){let a=!1;if(typeof navigator<"u"&&navigator.clipboard?.writeText)try{await navigator.clipboard.writeText(r),a=!0}catch{a=!1}return e(`${a?"Copied":"Copy ready"} ${a?t:`(${t})`}: ${r}`),a}function le(r){return r==="err"?"err":r==="warn"?"warn":r==="ok"?"ok":""}var nt="http://www.w3.org/2000/svg";function te(r,t={},e=null){let a=document.createElementNS(nt,r);for(let[d,s]of Object.entries(t))a.setAttribute(d,String(s));return e!=null&&(a.textContent=String(e)),a}function Me(r,t={},e=null){let a=Array.isArray(r?.zones)?r.zones:[],d=Array.isArray(r?.edges)?r.edges:[],s=n("div","card"),o=n("div","card-head");o.appendChild(n("h3","card-title","Boundaries Topology"));let l=d.filter(A=>A.violated).length;if(o.appendChild(n("span",`pill ${l>0?"err":"ok"}`,l>0?`${l} violated edge(s)`:`${a.length} zones \xB7 ${d.length} edges`)),s.appendChild(o),a.length===0)return s.appendChild(n("p","empty","No boundary zones declared in .agents/boundaries.json.")),s;let m=Math.max(1,Math.min(4,a.length)),p=160,i=60,u=56,c=20,w=24,x=c*2+m*p+(m-1)*u,C=Math.ceil(a.length/m),k=w*2+C*(i+54),z=new Map;a.forEach((A,T)=>{let L=T%m,W=Math.floor(T/m),B=c+L*(p+u),$=w+W*(i+64);z.set(A.id,{x:B,y:$,cx:B+p/2,cy:$+i/2})});let I=n("div","svg-wrap"),N=te("svg",{viewBox:`0 0 ${x} ${k}`,width:"100%",height:String(Math.min(280,Math.max(140,k))),role:"img","aria-label":"Repository boundary zone topology graph"}),Y=te("defs");for(let[A,T]of[["arrow-ok","var(--ok)"],["arrow-err","var(--err)"]]){let L=te("marker",{id:A,viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});L.appendChild(te("path",{d:"M 0 1 L 10 5 L 0 9 z",fill:T})),Y.appendChild(L)}N.appendChild(Y);let V=a[0].id,D=n("div","pin-box");D.style.marginTop="8px";let J=()=>{let A=a.find(B=>B.id===V)||a[0];D.replaceChildren(),D.appendChild(n("div","pin-title",`Zone: ${A.label} (${A.fileCount??0} files)`));let T=d.filter(B=>B.from===A.id||B.to===A.id);if(T.length>0){let B=n("div","pill-strip");for(let $ of T)B.appendChild(n("span",`pill ${$.violated?"err":"ok"}`,`${$.from} -> ${$.to} (${$.count})${$.violated?` [${$.ruleId||"violated"}]`:""}`));D.appendChild(B)}let L=Array.isArray(A.files)?A.files.slice(0,12):[],W=B=>t?.setStatus?t.setStatus(B):X(B,e);for(let B of L){let $=typeof B=="string"?B:B.path,q=typeof B=="object"?B.uri:null,Q=n("div","file-row"),M=n("button","link-btn",$);M.type="button",M.addEventListener("click",()=>{q&&typeof t?.openFile=="function"?t.openFile(q,$):Z($,"file path",W)}),Q.appendChild(M),D.appendChild(Q)}(A.files||[]).length===0&&D.appendChild(n("p","empty","No matched files in this zone."))};for(let A of d){let T=z.get(A.from),L=z.get(A.to);if(!T||!L)continue;let W=L.cx-T.cx,B=Math.min(T.cy,L.cy)-Math.max(22,Math.abs(W)*.14),$=`M ${T.cx} ${T.cy} Q ${(T.cx+L.cx)/2} ${B} ${L.cx} ${L.cy}`,q=A.violated?"var(--err)":"var(--ok)";N.appendChild(te("path",{d:$,fill:"none",stroke:q,"stroke-width":A.violated?2.4:1.6,...A.violated?{"stroke-dasharray":"5 3"}:{},"marker-end":`url(#${A.violated?"arrow-err":"arrow-ok"})`}));let Q=(T.cx+L.cx)/2,M=(T.cy+L.cy)/4+B/2-4;N.appendChild(te("text",{x:Q,y:Math.max(12,M),"text-anchor":"middle",fill:q,"font-size":10,"font-family":"var(--mono)","font-weight":600},A.violated?`VIOLATION x${A.count}`:`${A.count}`))}for(let A of a){let T=z.get(A.id),L=d.some(M=>M.violated&&(M.from===A.id||M.to===A.id)),W=te("g",{role:"button",tabindex:"0","aria-label":`${A.label} zone (${A.fileCount??0} files)`,style:"cursor: pointer;"}),B=te("rect",{x:T.x,y:T.y,width:p,height:i,rx:8,fill:"var(--bg-2)",stroke:L?"var(--err)":V===A.id?"var(--accent)":"var(--border)","stroke-width":V===A.id?2:1.4}),$=te("text",{x:T.cx,y:T.y+24,"text-anchor":"middle",fill:"var(--fg)","font-size":12,"font-weight":600},A.label),q=te("text",{x:T.cx,y:T.y+42,"text-anchor":"middle",fill:"var(--fg-muted)","font-size":11,"font-family":"var(--mono)"},`${A.fileCount??0} files`);W.append(B,$,q);let Q=()=>{V=A.id;for(let M of N.querySelectorAll("rect"))M.setAttribute("stroke","var(--border)"),M.setAttribute("stroke-width","1.4");B.setAttribute("stroke",L?"var(--err)":"var(--accent)"),B.setAttribute("stroke-width","2"),J()};W.addEventListener("click",Q),W.addEventListener("keydown",M=>{(M.key==="Enter"||M.key===" ")&&(M.preventDefault(),Q())}),N.appendChild(W)}return I.appendChild(N),s.appendChild(I),J(),s.appendChild(D),s}function ve(r,t,e,a){let d=n("div","card");d.appendChild(n("h3","card-title",`${t} (${e.length})`)),e.length===0?d.appendChild(n("p","empty","None detected.")):e.slice(0,25).forEach(s=>d.appendChild(a(s))),r.appendChild(d)}function ye(r,t,e,a){let d=n("button","link-btn",t);return d.type="button",d.addEventListener("click",()=>{e&&typeof r?.openFile=="function"?r.openFile(e,t):Z(t,"file path",a)}),d}function Ie(r,t,e={}){let a=r||document.getElementById("app");if(!a)return;if(!t?.summary){ie("AStack Architecture Audit","Architecture audit failed.",a);return}let d=t.summary,s=e?.hostCaps||{},o=c=>e?.setStatus?e.setStatus(c):X(c,a),l=n("div","shell"),m=n("div","hdr");m.appendChild(n("h2","title","AStack Architecture Audit"));let p=n("div","badges");p.appendChild(n("span",`pill ${t.ok?"ok":"err"}`,t.ok?"PASS":"VIOLATIONS")),p.appendChild(n("span","pill",`${d.filesScanned} files`)),p.appendChild(n("span",`pill ${d.shallowModules>0?"warn":""}`,`${d.shallowModules} shallow`)),p.appendChild(n("span",`pill ${d.gardeningHits>0?"warn":""}`,`${d.gardeningHits} gardening`)),m.appendChild(p),l.appendChild(m),t.topology?.zones?.length>0&&l.appendChild(Me(t.topology,{...e,setStatus:o},a)),ve(l,"Boundary & Banned Pattern Hits",[...t.boundaryViolations||[],...t.bannedHits||[]],c=>{let w=n("div","row"),x=n("div");return x.append(ye(e,c.file,c.uri,o),n("div","muted",c.detail)),w.appendChild(x),w}),ve(l,"Shallow Module Warnings",t.shallowModules||[],c=>{let w=n("div","row"),x=n("div");return x.append(ye(e,c.file,c.uri,o),n("div","muted",c.reason)),w.appendChild(x),w}),ve(l,"Gardening Hits",t.gardeningHits||[],c=>{let w=n("div","row"),x=n("div");return x.append(ye(e,`${c.file}:${c.line}`,c.uri,o),n("div","muted mono",`[${c.id}] ${c.snippet}`)),w.appendChild(x),w});let i=!t.ok||d.boundaryViolations>0||d.bannedHits>0||d.shallowModules>0||d.gardeningHits>0,u=n("div","actions");if(s?.message&&i&&typeof e?.sendMessage=="function"){let c=n("button","btn primary","Run /correct");c.type="button",c.addEventListener("click",async()=>{try{await e.sendMessage("/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json."),o("Sent /correct prompt.")}catch(w){o(`Could not send message: ${w.message}`)}}),u.appendChild(c)}if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let c=n("button","btn","Attach audit context");c.type="button",c.addEventListener("click",async()=>{let w=`Architecture Audit (${t.ok?"PASS":"FAIL"}): files=${d.filesScanned}, boundaries=${d.boundaryViolations}, banned=${d.bannedHits}, shallow=${d.shallowModules}, gardening=${d.gardeningHits}.`;try{await e.updateModelContext(w),o("Attached audit context.")}catch(x){o(`Could not attach context: ${x.message}`)}}),u.appendChild(c)}if(u.children.length>0&&l.appendChild(u),!e?.nested){let c=n("div","status-line");c.id="status-line",l.appendChild(c)}a.replaceChildren(l)}var ot=/<[^>\s][^>]*>/,Pe=new WeakMap;function it(r,t){let e=Pe.get(r);return e||(e={draftText:"",activeCommand:null,activeCopyOnly:!1,newChat:!1,sending:!1,lastError:null,searchQuery:"",expandedStages:new Set(t?[t]:["build"]),showMoreByStage:new Set,composerOpen:!1,focusComposer:!1,redraw:null},Pe.set(r,e)),e}function pe(r,t){return t?`${r.command||""} ${r.label||""} ${r.description||""} ${r.defaultPrompt||""}`.toLowerCase().includes(t):!0}async function De(r,{actions:t={},setStatus:e=X,label:a="command",manualOnly:d=!0}={}){let s=String(r||"").trim();if(!s)return{mode:"copy_only",ok:!1};let o=!!(t?.hostCaps?.message&&typeof t?.sendMessage=="function"),l=t?.h2Policy?.manualOnlySkills??"copy_only";if(!o||d&&l==="copy_only")return{mode:"copy_only",ok:!0,copied:await Z(s,a,e)};e(`Sending ${a} to chat...`);try{let p=await t.sendMessage(s);if(p&&p.isError===!0)throw new Error(p.errorMessage||"Host rejected message");return e(`Sent ${a} to chat.`),{mode:"sent",ok:!0}}catch(p){return{mode:"copy_fallback",ok:!1,copied:await Z(s,a,u=>e(`Could not send (${p?.message||"host error"}). ${u}`)),error:p?.message||"host error"}}}function we(r,t={},e={},a={}){let d=r||document.getElementById("app");if(!d)return;let s=!!a?.compact,o=g=>e?.setStatus?e.setStatus(g):X(g,d),l=e?.stateKey||d,m=Array.isArray(t?.stages)?t.stages:[],p=t?.activeStageId||m[0]?.id||"build",i=it(l,p),u=!!(e?.hostCaps?.message&&typeof e?.sendMessage=="function"),c=!!(e?.hostCaps?.updateModelContext&&typeof e?.updateModelContext=="function"),w=new Set;for(let g of m)for(let y of[...g.primary??[],...g.autoSubCommands??[],...g.moreCommands??[]])y?.dispatchMode==="copy_only"&&y?.command&&w.add(String(y.command).trim().toLowerCase());let x=g=>{let y=/(?:^|\s)(\/[a-z][a-z0-9_-]*)/gi,E;for(;(E=y.exec(String(g||"")))!==null;)if(w.has(E[1].toLowerCase()))return!0;return!1},C=g=>!u||g?.dispatchMode==="copy_only"?"copy_only":g?.dispatchMode==="instant"?"instant":"compose",k=null,z=null,I=null,N=null,Y=null,V=null,D=null,J=()=>{let g=!!i.draftText.trim();k&&(k.disabled=i.sending||!g||!u),z&&(z.disabled=i.sending||!g),I&&(I.disabled=i.sending||!g||!c),N&&(N.disabled=!g),Y&&(Y.disabled=i.sending||!g&&!i.lastError)},A=async(g,y,E)=>{let _=String(g||"").trim();if(!(!_||i.sending||!u)){i.sending=!0,i.lastError=null,(i.redraw||M)();try{let R=E?{meta:{"com.google.antigravity/message":{target:"new"}}}:{},P=await e.sendMessage(_,R);if(P&&P.isError===!0)throw new Error(P.errorMessage||"Host rejected message");i.sending=!1,i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||M)(),o(E?`Started new chat with ${y||"command"}`:`Sent ${y||"command"} to chat`)}catch(R){i.sending=!1,i.draftText=_,i.activeCommand=y||i.activeCommand,i.composerOpen=!0,i.lastError=R?.message||"Could not dispatch message",(i.redraw||M)(),o(`Could not send to chat (${i.lastError}). Copy fallback ready.`)}}},T=g=>{let y=g?.command?`${g.command} `:"";i.draftText=g?.defaultPrompt||y,i.activeCommand=g?.command||null,i.activeCopyOnly=C(g)==="copy_only",i.composerOpen=!0,i.lastError=null,i.focusComposer=!0,(i.redraw||M)()},L=(g,y,E=!1)=>{if(!g||i.sending)return;if(E){T(g);return}let _=C(g);if(_==="copy_only"){Z(g.defaultPrompt||g.command,g.command||"command",o);return}if(_==="instant"&&!y?.shiftKey){let R=!s||i.composerOpen||!!i.draftText||!!i.lastError;A(g.defaultPrompt||g.command,g.command,R?i.newChat:!1);return}T(g)},W=g=>{let y=C(g),E=g?.dispatchMode==="copy_only"?"Copy for /":y==="copy_only"?"Copy":y==="instant"?"Send":"...",_=[g.description||g.command];y==="instant"?_.push("Click to send now. Shift+Click to edit first."):y==="compose"?_.push("Opens in command composer before sending."):_.push("Copies prompt for Antigravity native / menu.");let R=n("button",`cmd-pill cmd-mode-${y}`);return R.type="button",R.disabled=i.sending,R.dataset.command=g.command,R.dataset.dispatchMode=y,R.title=_.join(" \u2014 "),R.setAttribute("aria-label",`${g.label||g.command} (${E})`),R.appendChild(n("span","mono cmd-pill-name",g.label||g.command)),R.appendChild(n("span","cmd-pill-badge",E)),R.addEventListener("click",P=>L(g,P,!1)),R},B=g=>{let y=C(g),E=n("div","cmd-preset"),_=n("div","cmd-preset-head"),R=n("div","cmd-preset-info");R.appendChild(n("span","cmd-preset-title",g.label||g.command)),g.command&&g.label!==g.command&&R.appendChild(n("code","mono cmd-preset-cmd",g.command)),_.appendChild(R);let P=n("div","cmd-preset-actions"),G=y==="copy_only"?g?.dispatchMode==="copy_only"?"Copy for /":"Copy":y==="instant"?"Run":"Compose",f=n("button",`btn btn-sm ${y==="instant"?"primary":""}`.trim(),G);if(f.type="button",f.disabled=i.sending,f.dataset.presetId=g.id,f.addEventListener("click",b=>L(g,b,!1)),P.appendChild(f),y!=="compose"){let b=n("button","btn btn-sm","Edit");b.type="button",b.disabled=i.sending,b.setAttribute("aria-label",y==="copy_only"?`Edit ${g.label||g.command} before copying`:`Edit ${g.label||g.command} before sending`),b.addEventListener("click",h=>L(g,h,!0)),P.appendChild(b)}return _.appendChild(P),E.appendChild(_),g.description&&E.appendChild(n("div","cmd-preset-desc",g.description)),E},$=()=>{let g=!u||i.activeCopyOnly,y=()=>!u||i.activeCopyOnly||x(i.draftText),E=()=>{let h=i.draftText.trim();h&&Z(h,i.activeCommand||h.split(/\s+/)[0]||"command",v=>o(u?`${v} (use Antigravity native / menu)`:v))},_=n("div","cmd-composer");if(i.activeCommand||i.lastError){let h=n("div","cmd-composer-meta");i.activeCommand&&h.appendChild(n("span","pill ok mono",i.activeCommand)),i.lastError&&h.appendChild(n("span","pill err",`Send failed: ${i.lastError}`)),_.appendChild(h)}let R=n("div","cmd-input-row"),P=n("input","cmd-input");if(P.type="text",P.value=i.draftText,P.disabled=i.sending,P.placeholder=g?"Edit manual /command to copy to clipboard...":"Type a /command or click a pill below...",P.setAttribute("aria-label",g?"Command prompt to copy for native slash menu":"Command prompt to send to chat"),P.addEventListener("input",h=>{i.draftText=h.target.value,J()}),P.addEventListener("keydown",h=>{h.key==="Enter"&&!h.shiftKey?(h.preventDefault(),y()?E():A(i.draftText,i.activeCommand||i.draftText.split(/\s+/)[0],i.newChat)):h.key==="Escape"&&(h.preventDefault(),i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||M)())}),V=P,R.appendChild(P),g){let h=n("button","btn primary cmd-copy-primary-btn",u?"Copy for /":"Copy");h.type="button",h.addEventListener("click",E),z=h,k=null,R.appendChild(h)}else{let h=n("button","btn primary cmd-send-btn",i.sending?"Sending...":"Send");h.type="button",h.addEventListener("click",()=>{if(y()){E();return}A(i.draftText,i.activeCommand||i.draftText.split(/\s+/)[0],i.newChat)}),k=h,z=null,R.appendChild(h)}_.appendChild(R);let G=n("div","cmd-controls");if(!g){let h=n("label","cmd-checkbox"),v=document.createElement("input");v.type="checkbox",v.checked=i.newChat,v.disabled=i.sending,v.addEventListener("change",S=>{i.newChat=!!S.target.checked}),h.appendChild(v),h.appendChild(document.createTextNode(" New chat")),G.appendChild(h)}if(c){let h=n("button","btn btn-sm cmd-attach-btn","Attach context");h.type="button",h.addEventListener("click",async()=>{let v=i.draftText.trim();if(!v||i.sending)return;i.sending=!0,(i.redraw||M)();let S="Attached command context to next chat turn.";try{let F=await e.updateModelContext(v);if(F&&F.isError===!0)throw new Error(F.errorMessage||"Host rejected context update")}catch(F){S=`Could not attach context: ${F?.message||"host error"}`}finally{i.sending=!1,(i.redraw||M)(),o(S)}}),I=h,G.appendChild(h)}else I=null;let f=n("button",`btn btn-sm cmd-copy-btn ${i.lastError?"cmd-copy-alert":""}`.trim(),"Copy");f.type="button",f.addEventListener("click",()=>{let h=i.draftText.trim();h&&Z(h,i.activeCommand||"command",o)}),N=f,G.appendChild(f);let b=n("button","btn btn-sm cmd-clear-btn","Clear");return b.type="button",b.addEventListener("click",()=>{i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||M)()}),Y=b,G.appendChild(b),_.appendChild(G),J(),_},q=(g,y,{primary:E,autoSubs:_,moreCmds:R,forceShowMore:P,onToggleMore:G})=>{if(E.length>0){let f=n("div","cmd-pills");for(let b of E)f.appendChild(W(b));g.appendChild(f)}if(_.length>0){g.appendChild(n("div","cmd-sublabel","Triggered automatically"));let f=n("div","cmd-pills");for(let b of _)f.appendChild(W(b));g.appendChild(f)}if(R.length>0){let f=P||i.showMoreByStage.has(y),b=n("button","btn btn-sm cmd-more-toggle",f?`Hide extra (${R.length})`:`More commands (${R.length})`);if(b.type="button",b.setAttribute("aria-expanded",String(f)),b.addEventListener("click",()=>{i.showMoreByStage.has(y)?i.showMoreByStage.delete(y):i.showMoreByStage.add(y),G()}),g.appendChild(b),f){let h=n("div","cmd-pills");for(let v of R)h.appendChild(W(v));g.appendChild(h)}}},Q=g=>{let y=i.searchQuery.trim().toLowerCase(),E=document.createDocumentFragment(),_=(t?.delegateMenu??[]).filter(f=>pe(f,y));if(_.length>0){let f=n("div","card");f.appendChild(n("h3","card-title","Delegate"));let b=n("div","cmd-preset-list");for(let h of _)b.appendChild(B(h));f.appendChild(b),E.appendChild(f)}let R=t?.colleagueReview,P=[...R?.primary?[R.primary]:[],...R?.presets??[],...R?.manualChecks??[]].filter(f=>pe(f,y));if(P.length>0){let f=n("div","card");f.appendChild(n("h3","card-title","Review PR Presets"));let b=n("div","cmd-preset-list");for(let h of P)b.appendChild(B(h));f.appendChild(b),E.appendChild(f)}let G=0;for(let f of m){let b=(f.primary??[]).filter(j=>pe(j,y)),h=(f.autoSubCommands??[]).filter(j=>pe(j,y)),v=(f.moreCommands??[]).filter(j=>pe(j,y)),S=(f.examples??[]).filter(j=>pe(j,y)),F=b.length+h.length+v.length+S.length;if(y&&F===0)continue;G+=1;let O=y?!0:i.expandedStages.has(f.id),K=n("details","cmd-accordion");O&&(K.open=!0);let ae=n("summary");ae.appendChild(n("span","",f.title||f.id));let oe=n("span","badges");f.id===p&&oe.appendChild(n("span","pill ok","ACTIVE")),oe.appendChild(n("span","pill",`${b.length+h.length+v.length} cmds`)),ae.appendChild(oe),ae.addEventListener("click",j=>{j.preventDefault(),i.expandedStages.has(f.id)?i.expandedStages.delete(f.id):i.expandedStages.add(f.id),K.open=i.expandedStages.has(f.id)}),K.appendChild(ae);let se=n("div","cmd-stage-body");if(q(se,f.id,{primary:b,autoSubs:h,moreCmds:v,forceShowMore:!!y,onToggleMore:()=>Q(g)}),S.length>0){se.appendChild(n("div","cmd-sublabel","Ready prompts"));let j=n("div","cmd-preset-list");for(let xe of S)j.appendChild(B(xe));se.appendChild(j)}K.appendChild(se),E.appendChild(K)}if(y&&_.length===0&&P.length===0&&G===0){let f=n("div","card");f.appendChild(n("p","empty",`No commands match "${i.searchQuery}".`)),E.appendChild(f)}g.replaceChildren(E)},M=()=>{let g=n("div",s?"cmd-strip card":"cmd-full");if(u||g.appendChild(n("div","cmd-banner","Host does not advertise ui/message. Clicking any command copies it to your clipboard.")),s){let y=m.find(_=>_.id===p)||m[0],E=n("div","card-head");if(E.appendChild(n("h3","card-title",y?`Quick Commands \xB7 ${y.title}`:"Quick Commands")),typeof a?.onOpenAll=="function"){let _=n("button","btn btn-sm","All commands");_.type="button",_.addEventListener("click",()=>a.onOpenAll()),E.appendChild(_)}g.appendChild(E),y?q(g,y.id,{primary:y.primary??[],autoSubs:y.autoSubCommands??[],moreCmds:y.moreCommands??[],forceShowMore:!1,onToggleMore:M}):g.appendChild(n("p","empty","Command catalog unavailable.")),(i.composerOpen||i.draftText||i.lastError)&&g.appendChild($())}else{g.appendChild($());let y=n("div","cmd-search-wrap"),E=n("input","cmd-search");E.type="search",E.value=i.searchQuery;let _=new Set(m.flatMap(R=>[...R.primary??[],...R.autoSubCommands??[],...R.moreCommands??[]].map(P=>P.command))).size;E.placeholder=_>0?`Filter ${_} commands by name or description...`:"Filter commands by name or description...",E.setAttribute("aria-label","Filter commands"),E.addEventListener("input",R=>{i.searchQuery=R.target.value,D&&Q(D)}),y.appendChild(E),g.appendChild(y),D=n("div","cmd-sections"),Q(D),g.appendChild(D)}if(e?.nested)d.replaceChildren(g);else{let y=n("div","shell");y.appendChild(g);let E=n("div","status-line");E.id="status-line",y.appendChild(E),d.replaceChildren(y)}if(i.focusComposer&&V){i.focusComposer=!1;let y=V,E=()=>{typeof y.focus=="function"&&y.focus();let _=ot.exec(y.value||"");if(typeof y.setSelectionRange=="function")if(_)y.setSelectionRange(_.index,_.index+_[0].length);else{let R=(y.value||"").length;y.setSelectionRange(R,R)}};y.isConnected===!1&&typeof queueMicrotask=="function"?queueMicrotask(E):E()}};i.redraw=typeof e?.onRequestRedraw=="function"?e.onRequestRedraw:M,M()}function at(r){return r==="pass"?"ok":r==="warn"?"warn":""}function ke(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;if(!t||!Array.isArray(t.checks)){ie("AStack Workspace Doctor","Workspace diagnostics unavailable.",a);return}let d=i=>e?.setStatus?e.setStatus(i):X(i,a),s=n("div","shell"),o=n("div","hdr");o.appendChild(n("h2","title",`Workspace Doctor \xB7 ${t.workspace||"repo"}`));let l=n("div","badges");l.appendChild(n("span",`pill ${t.ok?"ok":"warn"}`,t.ok?"HEALTHY":"WARNINGS")),l.appendChild(n("span","pill",`${t.checks.length} checks`)),typeof t.staleWorktrees=="number"&&l.appendChild(n("span",`pill ${t.staleWorktrees>0?"warn":""}`.trim(),`${t.staleWorktrees} extra worktree(s)`)),o.appendChild(l),s.appendChild(o);let m=n("div","card");m.appendChild(n("h3","card-title","Diagnostic Checks"));for(let i of t.checks){let u=n("div","row"),c=n("div","signal-info"),w=n("div","signal-head");w.appendChild(n("span",`pill ${le(at(i.status))}`.trim(),String(i.status||"info").toUpperCase())),w.appendChild(n("span","mono",i.id)),c.appendChild(w),i.detail&&c.appendChild(n("div","muted",i.detail)),u.appendChild(c),m.appendChild(u)}s.appendChild(m);let p=n("div","card");if(p.style.display=t._scaffoldResult?"block":"none",t._scaffoldResult){let i=t._scaffoldResult;p.appendChild(n("h3","card-title","Scaffold Output"));let u=Array.isArray(i.created)?i.created:[],c=Array.isArray(i.skipped)?i.skipped:[];p.appendChild(n("div","row",`Created (${u.length}): ${u.join(", ")||"none"}`)),p.appendChild(n("div","row muted",`Skipped (${c.length}): ${c.join(", ")||"none"}`))}if(s.appendChild(p),typeof e?.callTool=="function"&&e?.mode!=="sidecar"&&e?.readOnly!==!0){let i=n("div","actions"),u=n("button","btn primary","Scaffold Repo Policies");u.type="button",u.addEventListener("click",async()=>{u.disabled=!0,d("Scaffolding .agents policies...");try{let c=await e.callTool("scaffold_repo_policies",t.cwd?{cwd:t.cwd}:{});if(c?.isError){let x=c.content?.find(C=>C?.type==="text")?.text||"Scaffold failed.";u.disabled=!1,d(x);return}let w=c?.structuredContent??{created:[],skipped:[]};ke(a,{...t,_scaffoldResult:w},e),d(`Policies scaffolded: ${(w.created||[]).length} created, ${(w.skipped||[]).length} skipped.`)}catch(c){u.disabled=!1,d(`Scaffold failed: ${c.message}`)}}),i.appendChild(u),s.appendChild(i)}if(!e?.nested){let i=n("div","status-line");i.id="status-line",s.appendChild(i)}a.replaceChildren(s)}function Oe(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;let d=p=>e?.setStatus?e.setStatus(p):X(p,a),s=t?.intent??(t?.goal?t:null),o=n("div","shell"),l=n("div","hdr");l.appendChild(n("h2","title","Pre-Write Intent Card"));let m=n("div","badges");if(s?(m.appendChild(n("span","pill",s.category||"core")),m.appendChild(n("span",`pill ${t.wideScope?"warn":"ok"}`,t.wideScope?"Wide Scope":"Scoped")),s.predictedRisk!==void 0&&s.predictedRisk!==null&&m.appendChild(n("span","pill",`Risk: ${s.predictedRisk}`))):m.appendChild(n("span","pill","Unregistered")),l.appendChild(m),o.appendChild(l),s){let p=n("div","card");p.appendChild(n("h3","card-title","Goal & Scope")),p.appendChild(n("p","banner-line",s.goal||"")),t.wideScopeReason&&p.appendChild(n("div","muted",`Scope note: ${t.wideScopeReason}`));let i=Array.isArray(s.affectedGlobs)?s.affectedGlobs:[],u=n("div","pill-strip");for(let c of i)u.appendChild(n("span","pill mono",c));if(p.appendChild(u),o.appendChild(p),Array.isArray(s.assumptions)&&s.assumptions.length>0){let c=n("div","card");c.appendChild(n("h3","card-title",`Assumptions (${s.assumptions.length})`));let w=n("ul","dropped-list");for(let x of s.assumptions)w.appendChild(n("li","",x));c.appendChild(w),o.appendChild(c)}if(Array.isArray(s.edgeCases)&&s.edgeCases.length>0){let c=n("div","card");c.appendChild(n("h3","card-title",`Edge Cases (${s.edgeCases.length})`));let w=n("ul","dropped-list");for(let x of s.edgeCases)w.appendChild(n("li","",x));c.appendChild(w),o.appendChild(c)}if(s.rollbackPlan){let c=n("div","intent-strip"),w=n("div","intent-left");w.appendChild(n("strong","","Rollback:")),w.appendChild(n("code","rollback-code",s.rollbackPlan));let x=n("button","btn btn-sm","Copy");x.type="button",x.addEventListener("click",()=>Z(s.rollbackPlan,"rollback command",d)),c.append(w,x),o.appendChild(c)}}else{let p=n("div","card");p.appendChild(n("p","empty","No Intent Card declared for this session yet.")),o.appendChild(p)}if(!e?.nested){let p=n("div","status-line");p.id="status-line",o.appendChild(p)}a.replaceChildren(o)}var dt="http://www.w3.org/2000/svg",ge=[{key:"verifier",label:"Correctness",ringIndex:0},{key:"critic",label:"Design",ringIndex:1},{key:"security",label:"Security",ringIndex:2}],st=[{r:47,openDash:"230 65.3",staleDash:"12 9.09",rot:-10,drawCls:"pd-draw1",turnCls:"pd-turn1"},{r:33,openDash:"162 45.3",staleDash:"12 8.73",rot:190,drawCls:"pd-draw2",turnCls:"pd-turn2"},{r:19,openDash:"92 27.4",staleDash:"11 8.9",rot:75,drawCls:"pd-draw3",turnCls:"pd-turn3"}],lt=[{r:12,openDash:"58 17.4",staleDash:"4.4 3.14",rot:-10},{r:7.8,openDash:"36.5 12.5",staleDash:"4 3",rot:190},{r:3.6,openDash:"15.5 7.1",staleDash:"3.2 2.45",rot:75}],pt={blocked:"Not safe to merge yet",stale:"Check it again",unchecked:"Not checked yet",your_turn:"Good so far. Your turn.",ready:"Safe to merge"},je={review_md:"REVIEW.md rules",risk_policy:"risk policy",test_integrity:"test integrity",intent_scope:"scope",trust_boundaries:"trust boundaries",freshness:"freshness",prove_test:"proof that the tests catch this change"},ct={deletes_assertions:"test_integrity",scope_drift:"intent_scope",prove_test_failed:"prove_test"},Ke={bundled_sidecar_permissions:{title:"A bundled sidecar asks for new permissions.",fix:"Remove those permission keys, or ask a person to approve them."},cross_zone_import:{title:"The change crosses a boundary between parts of the code.",fix:"Go through the public entry point instead."}},ft=new Set(["critic_opposed","security_failed"]),Ee={verifier:"findings.json",critic:"critique.json",security:"security-findings.json"},ut=["zero","one","two","three"];function ee(r,t,e=`${t}s`){return`${r} ${r===1?t:e}`}function Se(r,t=!1){let e=ut[r]??String(r);return t?e.charAt(0).toUpperCase()+e.slice(1):e}function qe(r){return r.length===0?"":r.length===1?r[0]:r.length===2?`${r[0]} and ${r[1]}`:`${r.slice(0,-1).join(", ")}, and ${r[r.length-1]}`}function ne(r){return String(r||"").replace(/\\/g,"/").replace(/^\.\//,"").trim()}function $e(r){let t=ne(r);if(!t)return"";let e=t.lastIndexOf("/");return e>=0?t.slice(e+1):t}function ce(r,t=48){let e=String(r||"").replace(/\s+/g," ").trim();return e?e.length<=t?e:`${e.slice(0,t-1).replace(/\s+\S*$/,"").trim()||e.slice(0,t-1).trim()}...`:""}function H(r){let t=String(r||"").replace(/\s+/g," ").trim();return t?/[.!?]$/.test(t)?t:`${t}.`:""}function ht(r){let t=String(r||"").trim();return t?/^[A-Z]{2,}/.test(t)||/^REVIEW\.md/.test(t)||/^\./.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1):""}function re(r,t={}){let e=typeof document.createElementNS=="function"?document.createElementNS(dt,r):document.createElement(r);for(let[a,d]of Object.entries(t))d!=null&&e.setAttribute(a,String(d));return e}function gt(r,t){let e=r.header?.branchName?String(r.header.branchName).trim():"";if(e)return{prefix:"AStack PR dossier",detail:e,mono:!0,snapshotBadge:t};let a=ce(r.intentStrip?.goal,48);if(a)return{prefix:"AStack PR dossier",detail:a,mono:!1,snapshotBadge:t};let d=r.header?.shortHead&&r.header.shortHead!=="none"?r.header.shortHead:"";return{prefix:"AStack PR dossier",detail:d||null,mono:!!d,snapshotBadge:t}}function mt(r,t,{mode:e,freshness:a,hasGovOrSecTrigger:d,missing:s}){if(!t?.attached)return r.key==="security"&&!s.includes("security_cleared")&&(e==="ready_to_ship"||e==="policy_gate"&&!d)?{answer:"skipped",ringState:"skipped",statusText:"Not needed",attached:!1}:{answer:"none",ringState:"not_run",statusText:"Not run",attached:!1};let o=String(t.status||""),l=Number(t.blockingCount??0),m=Number(t.totalCount??0),p=!!t.stale||e==="stale_evidence"&&a==="dirty_after_verify",i=(c,w,x)=>({answer:c,ringState:w,statusText:x,attached:!0,outOfDate:p}),u=o==="ESCALATE_HUMAN";return!u&&(t.tone==="err"||l>0||o==="FAIL"||o==="oppose")?i("no","blocked",p?"Said no on old code":"Says no"):p?i("old","stale","Out of date"):u?i("ask","notes","Needs your call"):o==="concerns"?i("concerns","notes","Has concerns"):o!=="PASS"&&o!=="PASS_WITH_NOTES"&&o!=="no-objection"?i("none","not_run","No answer yet"):o==="PASS_WITH_NOTES"||m>0?i("notes","notes","Has notes"):i("yes","passed","Says yes")}function bt(r,t){return r==="defect_blocked"?"blocked":r==="ready_to_ship"?"ready":t[0].answer==="none"?"unchecked":r==="stale_evidence"?"stale":"your_turn"}function de(r){return typeof r=="string"?r.replace(/\s+/g," ").trim():""}function Ae(r,t){let e=r.find(a=>t.includes(a.answer)&&a.plainSummary);return e?H(ce(e.plainSummary,280)):""}var xt=new Set(["the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","has","use","with","this","that","from","into"]);function He(r){return new Set(String(r||"").toLowerCase().replace(/[^a-z0-9_]+/g," ").split(/\s+/).filter(t=>t.length>=3&&!xt.has(t)))}function vt(r,t){let e=He(r),a=He(t),d=0;for(let s of e)a.has(s)&&(d+=1);return d>=2}function he(r){let t=String(r.title||"").trim(),e=String(r.detail||"").trim();return r.axis==="critic"&&e&&t.length<=32&&!/\s/.test(t)?e:t||e||"Review issue"}function We(r){return[r?.title,r?.detail,r?.evidence].filter(Boolean).join(" ")}function yt(r){let t=de(r.symbol).replace(/[`'"\s]/g,"").replace(/\(.*$/,"");return t&&r.file?`${r.file}#${t}`:null}function wt(r){let t=new Set,e=new Set;for(let a of r){if(!a.symbolKey)continue;let d=`${a.axis}|${a.symbolKey}`;t.has(d)&&e.add(a.symbolKey),t.add(d)}return e}function kt(r,t,e){if(e.has(r.symbolKey)||e.has(t.symbolKey)||r.symbolKey&&t.symbolKey&&r.symbolKey!==t.symbolKey)return!1;if(r.items.some(s=>s.axis===t.axis))return r.file&&t.file&&r.file===t.file&&r.line===t.line&&he(r.items[0]).toLowerCase()===he(t).toLowerCase();if(!r.file||!t.file||r.file!==t.file)return!1;if(r.symbolKey&&t.symbolKey)return!0;let a=!!(r.ruleRef&&t.ruleRef&&r.ruleRef===t.ruleRef),d=vt(We(r.items[0]),We(t));return!a&&!d?!1:r.line&&t.line?Math.abs(r.line-t.line)<=5:!r.line&&!t.line}function Re(r){let t={verifier:0,security:1,critic:2};return[...r].sort((e,a)=>{let d=(a.blocking?1:0)-(e.blocking?1:0);return d!==0?d:(t[e.axis]??9)-(t[a.axis]??9)})}function Ct(r){for(let t of Re(r)){let e=he(t);if(e)return H(e)}return"Review issue found."}function St(r){for(let t of Re(r)){let e=String(t.suggestedFix||"").trim();if(e)return H(e)}return"Fix this issue and run the check again."}function $t(r,t){let e=t.toLowerCase(),a=[];for(let d of[r.detail,r.evidence]){let s=H(d);s&&s.toLowerCase()!==e&&!a.includes(s)&&a.push(s)}return a.length>0?a.join(" "):r.id?`Flagged under ${r.id}.`:"Reported during review."}function me(r,t){let e=$e(r);return{file:r||null,line:t||1,where:e?`${e}${t?`:${t}`:""}`:null,fullWhere:r?`${r}${t?`:${t}`:""}`:null}}function At(r,t){let e=H(r.axis==="critic"?r.detail:r.evidence),a=d=>d.toLowerCase().replace(/[.!?]$/,"");return!e||a(t).includes(a(e))?t:a(e).includes(a(t))?e:`${t} ${e}`}function Et(r,t){let e=H(he(r));return{label:ge.find(a=>a.key===r.axis)?.label??null,text:e.toLowerCase()===t.toLowerCase()?$t(r,t):At(r,e),uri:r.uri||null,...me(r.file,r.line)}}function Rt(r,t){let e=r.items.filter(u=>u.blocking),a=e.length>0?e:r.items,d=Re(a),s=d.find(u=>de(u.plain?.problem)),o=s??d[0],l=s?H(de(s.plain.problem)):Ct(a),m=[o,...d].map(u=>de(u.plain?.fix)).find(Boolean),p=ge.filter(u=>r.items.some(c=>c.axis===u.key)),i=p.map(u=>u.label);return{id:r.items[0]?.id||`P-${t+1}`,title:l,by:i.length===3?"Found by all three reviewers":`Found by ${i.join(" and ")}`,fix:m?H(m):St(a),uri:o.uri||r.uri,...me(r.file,o.line||r.line),sources:p.flatMap(u=>r.items.filter(c=>c.axis===u.key)).map(u=>Et(u,l)),refs:a.map(u=>u.ref),reviewers:i,reviewerKeys:p.map(u=>u.key),blocking:e.length>0}}function Ve(r,t){let e=H(r.detail),a=/modified/i.test(e);if(r.id==="review_md"&&!a){let d=t.verifier?.reviewMdViolations??[],s=d.length||Number.parseInt(e,10)||0;return{title:s>0?`The change breaks ${ee(s,"rule")} in REVIEW.md.`:"The change breaks the rules in REVIEW.md.",fix:"Follow the rules, or ask the team to change them in a separate pull request.",tech:d.length>0?d.map(H).join(" "):e,axis:"verifier"}}if(r.id==="review_md"||r.id==="risk_policy")return{title:`The change edits ${r.id==="review_md"?"REVIEW.md":"the risk policy"}, the rules it is judged by.`,fix:"Move that edit to its own pull request so a person can approve it.",tech:e};if(r.id==="test_integrity"){let d=t.assertionSummary??{},s=d.flaggedFiles??[],o=s[0],l=`The change removes too many test checks (${Number(d.removed??0)} removed, ${Number(d.added??0)} added).`,m=s.length===1?"One test file lost too many of its checks.":`${s.length} test files lost too many of their checks.`;return{title:s.length>0?m:l,fix:"Put the removed checks back, or explain why the behavior changed.",tech:s.length>1?`${e} Files: ${s.map(p=>p.path).join(", ")}.`:e,file:o?.path,line:o?.line,uri:o?.uri}}if(r.id==="intent_scope"){let d=Number(t.intentStrip?.driftedCount??0);return{title:`It changed ${d>0?ee(d,"file"):"files"} outside the plan you set.`,fix:"Take those files out, or update the plan to include them.",tech:e}}return r.id==="trust_boundaries"?{...Ke.cross_zone_import,tech:e}:{title:`${r.label} failed.`,fix:"Resolve this check and run the check again.",tech:e}}function _t(r){let t=new Map;for(let e of r.guardrails||[])(e.tone==="err"||e.status==="FAIL")&&t.set(e.id,{id:e.id,...Ve(e,r)});r.proveTest?.attached&&r.proveTest.status==="FAILED"&&t.set("prove_test",{id:"prove_test",title:"The tests still pass without this change, so they do not prove it works.",fix:"Write a test that fails without the change and passes with it.",tech:H(r.proveTest.reason||"The prove-test run failed.")});for(let e of r.signals||[]){if(e.tone!=="err"||ft.has(e.id))continue;let a=Ke[e.id];if(a){t.delete("trust_boundaries"),t.set(e.id,{id:e.id,rowId:"trust_boundaries",...a,tech:H(e.evidence||a.title),file:e.file,line:e.line,uri:e.uri});continue}let d=ct[e.id]??e.id,s=t.get(d);if(s){e.evidence&&(s.tech=H(e.evidence)),!s.file&&e.file&&Object.assign(s,{file:e.file,line:e.line,uri:e.uri});continue}let o=e.id==="test_regression",l=e.evidence||`The ${e.id.replace(/_/g," ")} check failed`;t.set(d,{id:d,title:o?"A test that used to pass now fails.":H(l),fix:o?"Make that test pass again.":"Resolve this check and run the check again.",tech:H(l),file:e.file,line:e.line,uri:e.uri})}return[...t.values()]}function Tt(r,t){let e=de(r).toLowerCase(),a=de(String(t??"")).toLowerCase();return!!e&&a.startsWith(e)&&!/^\w/.test(a.slice(e.length))}function zt(r,t){let e=(t.reviewSummary?.items||[]).filter(m=>m.blocking),a,d,s;if(r.id==="review_md"&&r.axis==="verifier")a=t.verifier?.reviewMdViolations??[],s=m=>e.some(p=>Tt(p.ruleRef,m)),d=m=>({...t,verifier:{...t.verifier,reviewMdViolations:m}});else if(r.id==="test_integrity")a=t.assertionSummary?.flaggedFiles??[],s=m=>e.some(p=>p.category==="test_weakening"&&ne(p.file)===ne(m.path)),d=m=>({...t,assertionSummary:{...t.assertionSummary,flaggedFiles:m}});else return r;let o=a.filter(m=>!s(m));if(o.length===a.length)return r;if(o.length===0)return null;let l=(t.guardrails||[]).find(m=>m.id===r.id)??{id:r.id,detail:r.tech};return{...r,...Ve(l,d(o))}}function Ce(r){let t=ge.find(a=>a.key===r.axis),e={uri:r.uri||null,...me(ne(r.file),r.line)};return{id:r.id,title:r.title,by:t?`Found by ${t.label}`:"Found by automated checks",fix:r.fix,...e,sources:[{label:null,text:r.tech,...e}],refs:[r.ref??`${r.id} check`],reviewers:t?[t.label]:[],reviewerKeys:t?[t.key]:[],blocking:!0}}function Bt(r,{reviewers:t,failedChecks:e,problems:a}){let d=e.map(o=>zt(o,r)).filter(Boolean).map(Ce),s=o=>[...a,...d].some(l=>l.blocking&&l.reviewerKeys.includes(o));for(let o of t)o.answer!=="no"||s(o.key)||d.push(Ce({id:`${o.key}_says_no`,ref:`${Ee[o.key]} verdict`,axis:o.key,title:H(ce(o.plainSummary||o.summary||`${o.label} says no`,160)),fix:"Read what this reviewer wrote in the full report.",tech:H(o.summary||"The report lists no blocking findings.")}));if(d.length===0&&!a.some(o=>o.blocking)){let o=r.decision?.why||"A check failed";d.push(Ce({id:"blocked",title:H(ce(o,160)),fix:"Resolve this check and run the check again.",tech:H(o)}))}return d}function Ft(r,t){let e=Ee[r.axis]??"report",a=t.indexOf(r)+1;if(r.axis==="critic"&&r.id==="CRITIC-1")return`${e} strongestObjection`;let d=String(r.id??""),o=r.axis!=="critic"&&/^[\w.:-]{1,48}$/.test(d)&&t.filter(m=>String(m.id??"")===d).length===1?d:`${r.axis==="critic"?"smell":"finding"} ${a}`,{fullWhere:l}=me(ne(r.file),r.line);return`${e} ${o}${l&&/^[\w./:@+-]{1,160}$/.test(l)?` (${l})`:""}`}function Nt(r,{state:t,reviewers:e,failedChecks:a}){let d=Array.isArray(r.reviewSummary?.items)?r.reviewSummary.items:[],s=d.map(p=>{let i={...p,ref:Ft(p,d.filter(u=>u.axis===p.axis)),file:ne(p.file),line:Number.isInteger(p.line)&&p.line>0?p.line:null};return{...i,symbolKey:yt(i)}}),o=wt(s),l=[];for(let p of s){let i=l.find(u=>kt(u,p,o));i?(i.items.push(p),i.line??=p.line,i.uri??=p.uri||null,i.symbolKey??=p.symbolKey):l.push({file:p.file,line:p.line,uri:p.uri||null,ruleRef:p.ruleRef||null,symbolKey:p.symbolKey,items:[p]})}let m=l.map(Rt);return t==="blocked"&&m.push(...Bt(r,{reviewers:e,failedChecks:a,problems:m})),m.sort((p,i)=>p.blocking!==i.blocking?p.blocking?-1:1:p.reviewers.length!==i.reviewers.length?i.reviewers.length-p.reviewers.length:String(p.file||"").localeCompare(String(i.file||""))||(p.line||0)-(i.line||0))}function Lt({lead:r,reviewers:t,touchesGov:e}){let a=t.find(s=>s.answer==="ask"),d=t.find(s=>s.answer==="concerns");return e?`${r?"It also":"This change"} touches the code that limits what agents can do, and only a person can approve that.`:a?`${a.label} wants a person to decide.`:d?`${d.label} has concerns, so a person must decide.`:"Changes with this much risk need a person to approve them."}function Mt(r,t){return t.some(e=>e.outOfDate)?"You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong.":r.header?.freshness==="missing_receipts"?"The reviewers answered, but no passing test run is saved for this version.":r.proveTest?.stale?"The code changed after we proved that the tests catch this change, so that proof may be wrong.":"The code changed after the last test run, so the old result may be wrong."}function It({summary:r,reviewers:t,problems:e,touchesGov:a}){let d=Ae(t,["no"]);if(d)return d;let s=e.filter(p=>p.blocking),o=t.filter(p=>p.answer==="no"||s.some(i=>i.reviewerKeys.includes(p.key))),l;if(o.length>0){let p=s.filter(u=>u.reviewerKeys.length>0).length,i=s.length-p;l=`${qe(o.map(u=>u.label))} found ${ee(p,"problem")} that must be fixed first.`,i>0&&(l+=` Automated checks found ${i} more.`)}else l=s.length===1?s[0].title:`${s.length} automated checks stopped it.`;let m=r||(a?"This change decides what agents can do without asking you.":"");return m?`${m} ${l}`:l}function Pt(r,{state:t,reviewers:e,problems:a,touchesGov:d}){if(t==="stale")return Mt(r,e);let s=H(ce(r.intentStrip?.goal,110));if(t==="unchecked"){let p=e.some(i=>i.answer!=="none"&&i.attached)?"Nobody has checked if it works, so we cannot say if it is safe.":"We cannot say if it is safe until the reviewers look at it.";return[s,p].filter(Boolean).join(" ")}let o=Ae(e,["ask"])||Ae(e,["yes","notes","concerns"]);if(t==="blocked")return It({summary:o,reviewers:e,problems:a,touchesGov:d});if(t==="your_turn"){let p=e.find(u=>u.answer==="ask")?.summary,i=o||H(ce(p,240))||s;return[i,Lt({lead:i,reviewers:e,touchesGov:d})].filter(Boolean).join(" ")}if(o)return o;let l=Number(r.reading?.totalFiles??0),m=l>0?`Nothing in the ${ee(l,"changed file")} needs fixing.`:"Nothing needs fixing.";return[s,m].filter(Boolean).join(" ")}function Dt(r,{state:t,problems:e,touchesGov:a}){let d=r.reading||{},s=Number(d.totalFiles??0),o=new Map;for(let x of e)if(!(t==="blocked"&&!x.blocking))for(let C of new Set(x.sources.map(k=>k.file).filter(Boolean)))o.set(C,(o.get(C)||0)+1);let l=new Set;for(let x of r.signals||[])if(x.id==="new_path"){for(let C of String(x.evidence||"").split(",")){let k=ne(C);k&&l.add(k)}x.file&&l.add(ne(x.file))}let m=new Map;for(let x of d.reviewFirst||[]){let C=ne(x.path);m.set(C,{path:C,name:$e(C),line:x.line||1,uri:x.uri||null,tier:Number(x.tier??1),signals:Array.isArray(x.signals)?x.signals:[],additions:Number(x.additions??0),deletions:Number(x.deletions??0),isNew:l.has(C)})}for(let x of d.remainingClusters||[])for(let C of x.files||[]){let k=ne(C.path);m.has(k)||m.set(k,{path:k,name:$e(k),line:C.line||1,uri:C.uri||null,tier:Number(C.tier??0),signals:Array.isArray(C.signals)?C.signals:[],additions:Number(C.additions??0),deletions:Number(C.deletions??0),isNew:l.has(k)})}let p={blocked:(x,C)=>C>0,your_turn:(x,C)=>C>0||x.tier>=3||x.signals.includes("touches_governance"),ready:x=>x.tier>=2}[t],i=[],u=new Set;for(let[x,C]of m.entries()){let k=o.get(x)||0;if(p?.(C,k)){u.add(x);let z=[];k>0&&z.push(ee(k,t==="blocked"?"problem":"note")),t!=="blocked"&&C.tier>=2&&z.push(a&&C.tier>=3?"touches agent limits":"high risk"),C.isNew&&z.push("new file"),i.push({...C,problemCount:k,note:z.join(", ")||"flagged"})}}i.sort((x,C)=>C.problemCount-x.problemCount||C.tier-x.tier||x.path.localeCompare(C.path));let c=[...m.values()].filter(x=>!u.has(x.path)),w;if(s===0)w="No changed files against the base branch.";else if(i.length>0){let x=i.length===1?"this one":`these ${i.length}`,C=t==="your_turn"?"before you approve":"first",k=c.length>0&&t!=="ready"?` No problems were found in the other ${c.length}.`:"";w=`Read ${x} ${C}.${k}`}else t==="ready"?w=s===1?"The changed file is low risk.":`All ${s} changed files are low risk.`:w=`${ee(s,"file")} changed.`;return{totalFiles:s,label:ee(s,"file"),summary:w,priorityFiles:i,otherFiles:c}}function Ot(r,{failedIds:t,missing:e}){let a=[];for(let s of r.guardrails||[])s.tone!=="warn"||t.has(s.id)||(s.id!=="freshness"?a.push(H(`${s.label}: ${s.detail}`)):r.header?.freshness==="missing_receipts"?a.push("No passing test run is saved for this version."):a.push("The last check ran on an older version of the code."));let d=r.proveTest||{};if(t.has("prove_test")||(d.attached&&d.stale?a.push("The proof that the tests catch this change is out of date."):d.attached&&d.status!=="PROVEN"?a.push("We could not tell if the tests catch this change."):!d.attached&&e.includes("prove_test_proven")&&a.push("We have no proof yet that the tests catch this change.")),r.backPressure?.queueFull){let s=Number(r.backPressure.pendingHumanReviews??r.backPressure.maxPendingHumanReviews??0);a.push(`${ee(s,"other change is","other changes are")} already waiting for a person.`)}return a}function jt(r,{failedChecks:t,missing:e}){let a=new Set(t.map(u=>u.rowId??u.id)),d=Ot(r,{failedIds:a,missing:e}),s=(r.guardrails||[]).filter(u=>u.tone==="ok"&&!a.has(u.id)).map(u=>je[u.id]||ht(u.label));r.proveTest?.attached&&r.proveTest.status==="PROVEN"&&!r.proveTest.stale&&s.push(je.prove_test);let o=[...t.map(u=>u.title),...d],l;t.length>0?l=`${Se(a.size,!0)} ${a.size===1?"check":"checks"} failed. ${o.join(" ")}`:o.length>0?l=o.join(" "):s.length>0?l=`All ${s.length} automated checks passed.`:l="No automated checks recorded yet.";let m="";s.length>0&&(m=`${o.length>0?`The other ${s.length} passed`:"Checked"}: ${qe(s)}.`);let p=Array.isArray(r.verifier?.dropped)?r.verifier.dropped:[],i=r.trustSummary?.autoMergeReason?H(r.trustSummary.autoMergeReason):null;return{lead:l,sub:m,open:d,dropped:p,trustLine:i}}function Ht(r){let t=r.filter(s=>s.attached&&s.answer!=="none");if(t.length===0)return"No reviewers have checked this change yet.";let e=`${Se(t.length,!0)} ${t.length===1?"reviewer":"reviewers"}`,a=t.filter(s=>s.outOfDate).length;if(a===t.length)return`${e} checked an older version.`;let d=t.length===1?`${e} checked it.`:`${e} checked it, each on their own.`;return a>0?`${d} ${Se(a,!0)} of them saw an older version.`:d}function Wt(r,t){let e=r.flatMap(a=>a.refs);return Object.entries(Ee).filter(([,a])=>e.some(d=>d.startsWith(`${a} `))).map(([a,d])=>{let s=String(t?.[a]?.verifiedHead??""),o=String(t?.[a]?.reportDigest??""),l=[/^[0-9a-f]{7,40}$/i.test(s)?`reviewed commit ${s}`:"",/^[0-9a-f]{64}$/i.test(o)?`sha256 ${o.slice(0,12)}`:""].filter(Boolean);return l.length>0?`${d} (${l.join(", ")})`:d})}function Kt(r,{needsApproval:t,reviewRound:e,axes:a}){let d=r.map((p,i)=>`${i+1}) ${p.refs.join(" = ")}`).join("; "),s=Wt(r,a),o=s.length>0?` Before you edit, check that these are still the same reports: ${s.join("; ")}. If one changed, stop and ask me again.`:"",l=s.length>0?", for these reports only":"",m=t?` I approve one more fix round${e>0?` after round ${e}`:""}${l}.`:"";return`/astack-mode Fix ${ee(r.length,"blocking problem")}, then re-verify on HEAD: ${d}.${o}${m}`}function qt({reviewers:r,blockingProblems:t,reviewRound:e,maxReviewRounds:a,roundState:d,axes:s}){let o=t.length,l=e>=a,m=r.find(w=>w.answer==="ask"),p=l||!!m||d==="escalated",i=e>0?`Review try ${e} of ${a}.`:"";l?i=`The agents used all ${a} tries, so they need your OK.`:m?i=`${m.label} wants a person to decide.`:p?i="The agents stopped early, so they need your OK.":r.some(w=>w.outOfDate&&t.some(x=>x.reviewerKeys.includes(w.key)))&&(i="Some answers are about older code, so a new check may clear them.");let u=o===1?"Fix this problem":`Fix all ${o}`,c=o===1?"Approve and fix it":`Approve and fix all ${o}`;return{lead:`Fix ${ee(o,"problem")}, then check again.`,sub:i,workingLead:`Fixing ${ee(o,"problem")} now.`,workingSub:"This card updates after the next check.",primary:{id:"fix_all",label:p?c:u,prompt:Kt(t,{needsApproval:p,reviewRound:e,axes:s})},secondary:{id:"toggle_problems",labelClosed:o===1?"See the problem":"See the problems",labelOpen:o===1?"Hide the problem":"Hide the problems"}}}function Vt({state:r,problems:t}){return{lead:"Run the check on your latest code.",sub:r==="stale"?"The old answers stay in the full report.":"",workingLead:"Checking your latest code now.",workingSub:"This card updates when the reviewers finish.",primary:{id:"check_again",label:r==="stale"?"Check again":"Start the check"},secondary:t.length>0?{id:"toggle_problems",labelClosed:"See the old notes",labelOpen:"Hide the old notes"}:null}}function Gt({files:r,checks:t,noteCount:e,absent:a,touchesGov:d}){let s=r.priorityFiles.length,o="";a?o=`${a.label} has not checked it yet.`:t.open.length>0?o=t.open[0]:e>0?o=`The reviewers left ${ee(e,"note")}.`:d&&s===1?o="It is the one that touches those limits.":d&&s>1&&(o=`These are the ${s} that touch those limits.`);let l="the changes",m={id:"full_report",label:"Full report"};return s>0?(l=ee(s,"file"),m={id:"read_files",label:s===1?"Read the file":`Read the ${s} files`}):e>0&&(l=ee(e,"note"),m={id:"read_notes",label:e===1?"Read the note":`Read the ${e} notes`}),{lead:`Read ${l}, then approve.`,sub:o,workingLead:"Waiting for your approval.",workingSub:"",primary:m,secondary:{id:"approve",label:"Approve"}}}function Ut({noteCount:r}){return{lead:r>0?"Nothing you must fix.":"Nothing to fix.",sub:"Open the pull request when you are ready.",workingLead:"Ready to open.",workingSub:"",primary:{id:"open_pr",label:"Open the pull request"},secondary:null}}function Ge(r,{snapshotBadge:t=null}={}){let e=r?.viewModel,a=e.decision?.mode||"policy_gate",d=Array.isArray(e.signals)?e.signals:[],s=!!(e.trustSummary?.category==="governance"||d.some($=>$.id==="touches_governance")),o=!!(s||e.security?.attached||d.some($=>$.id==="security_failed"||$.id==="bundled_sidecar_permissions")),l=Array.isArray(e.missingMitigations)?e.missingMitigations:[],m={verifier:e.verifier?{attached:!!e.verifier.attached,status:e.verifier.verdict||(e.verifier.attached?"PENDING":"NOT RUN"),tone:e.verifier.verdictTone||"neutral",stale:!!e.verifier.stale,blockingCount:Number(e.verifier.counts?.important??0),totalCount:Number(e.verifier.counts?.all??0)}:{},critic:e.critic?{attached:!!e.critic.attached,status:e.critic.position||(e.critic.attached?"PENDING":"NOT RUN"),tone:e.critic.tone||"neutral",stale:!!e.critic.stale,blockingCount:e.critic.position==="oppose"?1:0,totalCount:Array.isArray(e.critic.smells)?e.critic.smells.length:0}:{},security:e.security?{attached:!!e.security.attached,status:e.security.verdict||(e.security.attached?"PENDING":"OPTIONAL"),tone:e.security.tone||"neutral",stale:!!e.security.stale,blockingCount:Number(e.security.importantCount??0),totalCount:Number(e.security.counts?.all??0)}:{}},p=ge.map($=>{let q=e.reviewSummary?.axes?.[$.key]||m[$.key]||{};return{key:$.key,label:$.label,ringIndex:$.ringIndex,...mt($,q,{mode:a,freshness:e.header?.freshness,hasGovOrSecTrigger:o,missing:l}),plainSummary:de(q.plainSummary),summary:de(q.summary)}}),i=bt(a,p),u=_t(e),c=Nt(e,{state:i,reviewers:p,failedChecks:u});for(let $ of p)$.matchingProblems=c.filter(q=>q.reviewerKeys.includes($.key)).length,$.clickable=$.matchingProblems>0;let w=Dt(e,{state:i,problems:c,touchesGov:s}),x=jt(e,{failedChecks:u,missing:l}),C=e.intentStrip?.rollbackPlan||e.actions?.rollbackCommand||"git revert HEAD",k=c.filter($=>$.blocking),z=k.length>0?k.length:c.length,I=c.length-k.length,N=Number(e.header?.reviewRound??0),Y=Number(e.header?.maxReviewRounds??3),V=String(e.header?.roundState||""),D=p.find($=>$.answer==="none"&&l.includes(`${$.key}_cleared`)),J=pt[i],A;i==="blocked"?A=qt({reviewers:p,blockingProblems:k,reviewRound:N,maxReviewRounds:Y,roundState:V,axes:e.reviewSummary?.axes}):i==="your_turn"?((D||p.some($=>$.answer==="ask"||$.answer==="concerns"))&&(J="Your turn to decide"),A=Gt({files:w,checks:x,noteCount:I,absent:D,touchesGov:s})):i==="ready"?A=Ut({noteCount:I}):(i==="unchecked"&&p.some($=>$.attached&&$.answer!=="none")&&(J="Not fully checked yet"),A=Vt({state:i,problems:c}));let T=e.header||{},L=e.decision||{},W=[{label:"Risk tier",value:`Tier ${T.riskTier??1} (${T.riskLabel||"medium"})`},{label:"Risk score",value:`${Number(L.inherentScore??0).toFixed(2)} -> ${Number(L.residualScore??0).toFixed(2)} (${L.residual||"medium"})`},{label:"Freshness",value:`${T.freshness||"unknown"} (${T.shortHead||"none"})`},{label:"Review round",value:`${N}/${Y} (${V||"open"})`}];e.trustSummary?.line&&W.push({label:"Trust",value:e.trustSummary.line});let B=`PR Dossier: ${L.badge||a} (${J}), Tier ${T.riskTier??1} (${T.riskLabel||"medium"}), freshness=${T.freshness||"unknown"}, inherent=${Number(L.inherentScore??0).toFixed(2)}, residual=${Number(L.residualScore??0).toFixed(2)}, problems=${c.length}, round=${N}/${Y}.`;return{mode:a,state:i,headline:J,subtitle:gt(e,t),whyText:Pt(e,{state:i,reviewers:p,problems:c,touchesGov:s}),howLead:Ht(p),reviewers:p,problems:c,problemActionCount:z,noteCount:I,whatNext:A,footer:{files:w,checks:x,undo:C,undoLead:/^(?:git|gh)\s/.test(C)?"Run this to take the change back out.":"How to take the change back out.",fullReport:{canOpenFile:!!(e.actions?.canOpenPrReview&&e.actions?.prReviewUri),prReviewUri:e.actions?.prReviewUri||null,metrics:W,attachSummaryText:B}}}}function Ue(r,t){return r==="blocked"?"var(--pd-err)":r==="stale"||r==="notes"?"var(--pd-warn)":r==="passed"?t==="ready_to_ship"?"var(--pd-ok)":"var(--pd-ring-pass)":r==="skipped"?"var(--pd-ring-skip)":"var(--pd-ring-muted)"}function Ye(r,{working:t=!1,animateDraw:e=!0}={}){let{mode:a,state:d,reviewers:s}=r,o=s.some(c=>c.ringState==="blocked"),l=s.every(c=>c.ringState==="blocked"),m=s.every(c=>c.ringState==="stale"),p=s.every(c=>!c.attached),i;t?i="Checking the code now":l?i="Three open rings: all three reviewers said no":m?i="Three dashed rings: every review is out of date":a==="ready_to_ship"?i="Closed green rings with a filled center: safe to merge":d==="unchecked"&&p?i="Three grey rings: nobody has checked this change yet":d==="your_turn"&&s.every(c=>c.answer==="yes"||c.answer==="skipped")?i="Closed rings with an open center: waiting for your approval":i=`Reviewer rings: ${s.map(c=>`${c.label} ${c.statusText}`).join(", ")}`;let u=re("svg",{class:"pd-hero-rings",width:104,height:104,viewBox:"0 0 104 104",fill:"none","stroke-width":6,role:"img","aria-label":i});return st.forEach((c,w)=>{let C=s[w]?.ringState||"not_run",k={cx:52,cy:52,r:c.r,stroke:t?"var(--pd-err)":Ue(C,a)};t||C==="blocked"?(k["stroke-dasharray"]=c.openDash,k["stroke-linecap"]="round",(t||e)&&(k.class=t?c.turnCls:c.drawCls),k.style=`transform-origin: 52px 52px; transform: rotate(${c.rot}deg)`):C==="stale"&&(k["stroke-dasharray"]=c.staleDash,k["stroke-linecap"]="butt"),u.appendChild(re("circle",k))}),!t&&a==="ready_to_ship"?u.appendChild(re("circle",{cx:52,cy:52,r:7,fill:"var(--pd-ok)",stroke:"none"})):!t&&d==="your_turn"?u.appendChild(re("circle",{cx:52,cy:52,r:6,stroke:"var(--pd-warn)","stroke-width":4,fill:"none"})):!t&&a==="defect_blocked"&&!o?u.appendChild(re("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-err)","stroke-width":4.5,"stroke-dasharray":"32 12","stroke-linecap":"round",fill:"none",style:"transform-origin: 52px 52px; transform: rotate(-35deg)"})):!t&&d==="unchecked"&&p&&u.appendChild(re("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-warn)","stroke-width":4,"stroke-dasharray":"6 4",fill:"none"})),u}function _e(r,t,e){let a=re("svg",{class:"pd-mini-ring",width:28,height:28,viewBox:"0 0 28 28",fill:"none","stroke-width":2.4,"aria-hidden":"true"});return lt.forEach((d,s)=>{let o=s===r,l={cx:14,cy:14,r:d.r,stroke:o?Ue(t,e):"var(--pd-ring-muted)"};o&&t==="blocked"?(l["stroke-dasharray"]=d.openDash,l["stroke-linecap"]="round",l.transform=`rotate(${d.rot} 14 14)`):o&&t==="stale"&&(l["stroke-dasharray"]=d.staleDash,l["stroke-linecap"]="butt"),a.appendChild(re("circle",l))}),a}function Qe(r=!1){let t=re("svg",{class:r?"pd-chev pd-chev-open":"pd-chev",width:16,height:16,viewBox:"0 0 16 16",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});return t.appendChild(re("path",{d:"M6 3.5 10.5 8 6 12.5"})),t}var Xe=new WeakMap,Yt=new Set(["verifier","critic","security"]);function Te(r){if(typeof r!="string"||!r.trim())return!1;try{let t=new URL(r);return t.protocol==="file:"&&(t.hostname===""||t.hostname==="localhost")}catch{return!1}}function U(r,t,e){let a=n("button",r,t);return a.type="button",typeof e=="function"&&a.addEventListener("click",e),a}function Ze(r){typeof r?.scrollIntoView=="function"&&r.scrollIntoView({behavior:"smooth",block:"nearest"})}function ze(r,t,e){let a=typeof r?.querySelectorAll=="function"?r.querySelectorAll("button"):[];for(let d of a)if(d?.getAttribute?.(t)===e&&typeof d.focus=="function"){d.focus();return}}function fe(r,t,e={},{snapshotBadge:a=null}={}){let d=r||(typeof document<"u"?document.getElementById("app"):null);if(!d)return;if(!t?.evidence){ie("AStack PR Dossier","Could not compile PR dossier.",d);return}if(!t?.viewModel){ie("AStack PR Dossier","Dossier view model unavailable. Re-run /pre-pr.",d);return}let s=e?.stateKey||d,o=Xe.get(s);o||(o={panel:null,pick:-1,who:null,working:!1,copiedKey:null,showAllFiles:!1,showDropped:!1,appliedInitialAxis:null,animatedHero:!1,lastDataStamp:null,keyCleanup:null},Xe.set(s,o));let l=Ge(t,{snapshotBadge:a}),m=`${t?.viewModel?.header?.shortHead||""}:${l.mode}:${l.problems.length}:${e?.mode||""}:${a?.label||""}`;o.lastDataStamp!==null&&o.lastDataStamp!==m&&(o.working=!1,o.pick=-1,o.panel=null,o.who=null),o.lastDataStamp=m;let p=!e?.readOnly&&!a&&e?.mode!=="static",i=!a&&e?.mode!=="static";e?.initialAxis&&e.initialAxis!==o.appliedInitialAxis&&(o.appliedInitialAxis=e.initialAxis,Yt.has(e.initialAxis)&&(o.panel="problems",o.who=e.initialAxis,o.pick=-1)),typeof o.keyCleanup=="function"&&(o.keyCleanup(),o.keyCleanup=null);let u=f=>e?.setStatus?e.setStatus(f):X(f,d),c=()=>fe(d,t,e,{snapshotBadge:a});o.shown={targetRoot:d,data:t,actions:e};let w=()=>d.isConnected!==!1&&o.shown.targetRoot===d&&o.shown.data===t&&o.shown.actions===e,x=e?.hostCaps||{},C=null,k=f=>{let b=o.panel===f?null:f;o.panel=b,o.who=null,o.pick=-1,o.copiedKey=null,C=b,c()},z=()=>{o.panel="problems",o.who=null,o.pick=-1,o.copiedKey=null,C="problems",c(),ze(d,"data-pd-prob-idx","0")},I=async(f,b)=>{let h="",v=await b(S=>{h=S});w()&&(o.copiedKey=v?f:null,c(),h&&u(h))},N=f=>{o.panel==="problems"&&o.who===f&&!o.working?o.who=null:(o.panel="problems",o.who=f,o.working=!1,C="problems"),o.pick=-1,o.copiedKey=null,c()},Y=async(f,b,h)=>{let v="",S=await De(f,{actions:e,setStatus:F=>{v=F,w()&&u(F)},label:b,manualOnly:!0});if(w()){if(S?.mode==="sent"&&S?.ok){o.working=!0,o.panel=null,o.who=null,o.pick=-1,o.copiedKey=null,c();return}o.copiedKey=S?.copied?h:null,c(),v&&u(v)}},V=(f,b,h,v)=>{if(i&&Te(f)&&typeof e?.openFile=="function"){e.openFile(f,b,h||1);return}I(v,S=>Z(`${b}:${h||1}`,"file path",S))},D=n("section","pd-card");D.setAttribute("aria-label","AStack PR dossier");let J=n("div","pd-row pd-header");J.appendChild(Ye(l,{working:o.working,animateDraw:!o.animatedHero})),o.animatedHero=!0;let A=n("div","pd-title-wrap");A.appendChild(n("h1","pd-title",l.headline));let T=n("div","pd-subtitle");if(T.appendChild(n("span","",l.subtitle.prefix)),l.subtitle.detail&&T.appendChild(n("span",l.subtitle.mono?"pd-sub-mono":"pd-sub-text",l.subtitle.detail)),l.subtitle.snapshotBadge?.label){let f=le(l.subtitle.snapshotBadge.tone);T.appendChild(n("span",`pd-snapshot-pill ${f}`.trim(),l.subtitle.snapshotBadge.label))}A.appendChild(T),J.appendChild(A),D.appendChild(J);let L=n("div","pd-row");L.appendChild(n("h2","pd-label pd-label-why","Why")),L.appendChild(n("p","pd-lead",l.whyText)),D.appendChild(L);let W=n("div","pd-row");W.appendChild(n("h2","pd-label","How we know"));let B=n("div","pd-how-body");B.appendChild(n("p","pd-how-lead",l.howLead));let $=n("div","pd-reviewers");for(let f of l.reviewers){let b=o.panel==="problems"&&o.who===f.key&&!o.working,h=n("span","pd-rev-text");if(h.appendChild(n("span","pd-rev-name",f.label)),h.appendChild(n("span","pd-rev-status",f.statusText)),f.clickable){let v=U(`pd-soft pd-rev-btn${b?" is-active":""}`,null,()=>N(f.key));v.setAttribute("data-pd-reviewer",f.key),v.setAttribute("aria-pressed",String(b)),v.setAttribute("aria-label",`${f.label} ${f.statusText.toLowerCase()}. Show what it found`),v.appendChild(_e(f.ringIndex,f.ringState,l.mode)),v.appendChild(h),$.appendChild(v)}else{let v=n("div","pd-rev-cell");v.setAttribute("data-pd-reviewer",f.key),v.appendChild(_e(f.ringIndex,f.ringState,l.mode)),v.appendChild(h),$.appendChild(v)}}B.appendChild($),W.appendChild(B),D.appendChild(W);let q=n("div","pd-row");q.appendChild(n("h2","pd-label pd-label-next","What next"));let Q=n("div","pd-next-body");if(o.working){let f=n("div","pd-next-copy");f.setAttribute("role","status"),f.appendChild(n("p","pd-next-lead",l.whatNext.workingLead)),l.whatNext.workingSub&&f.appendChild(n("p","pd-next-sub",l.whatNext.workingSub)),Q.appendChild(f);let b=n("div","pd-btn-row"),h=U("pd-soft pd-btn","Stop",()=>{o.working=!1,c()});b.appendChild(h),Q.appendChild(b)}else{let f=n("div","pd-next-copy");f.appendChild(n("p","pd-next-lead",l.whatNext.lead)),l.whatNext.sub&&f.appendChild(n("p","pd-next-sub",l.whatNext.sub)),Q.appendChild(f);let b=n("div","pd-btn-row"),h=l.whatNext.primary,v=h.id==="fix_all"||h.id==="check_again"||h.id==="open_pr";if(p||!v){let F=h.label;h.id==="fix_all"&&o.copiedKey==="fix"?F="Fix prompt copied":h.id==="check_again"&&o.copiedKey==="check"?F="Check prompt copied":h.id==="open_pr"&&o.copiedKey==="open_pr"&&(F="Prompt copied");let O=U("pd-go pd-btn",F,()=>{if(h.id==="fix_all")Y(h.prompt||"/astack-mode Fix the verified blocking findings and re-verify on HEAD.","/astack-mode fix prompt","fix");else if(h.id==="check_again")Y("/pre-pr Re-compile PR dossier and verify HEAD.","/pre-pr","check");else if(h.id==="read_files"){let K=l.footer.files.priorityFiles;i&&K.length===1&&Te(K[0].uri)&&typeof e?.openFile=="function"?e.openFile(K[0].uri,K[0].path,K[0].line||1):(o.panel="files",o.who=null,o.pick=-1,C="files",c())}else h.id==="read_notes"?z():h.id==="full_report"?k("report"):h.id==="open_pr"&&Y("/astack-mode Open the pull request for this verified branch.","open PR prompt","open_pr")});O.setAttribute("data-pd-action",h.id),b.appendChild(O)}let S=l.whatNext.secondary;if(S){if(S.id==="toggle_problems"){let F=o.panel==="problems",O=U("pd-soft pd-btn pd-btn-outline",F?S.labelOpen:S.labelClosed,()=>k("problems"));O.setAttribute("data-pd-panel-trigger","problems"),O.setAttribute("aria-expanded",String(F)),b.appendChild(O)}else if(S.id==="approve"&&p){let F=o.copiedKey==="approve"?"Approval copied":S.label,O=U("pd-soft pd-btn pd-btn-outline",F,()=>{Y("Approved after reviewing the PR dossier. Ready to merge or open the pull request.","PR approval","approve")});O.setAttribute("data-pd-action","approve"),b.appendChild(O)}}b.children.length>0&&Q.appendChild(b)}q.appendChild(Q),D.appendChild(q);let M=null;if(o.panel==="problems"&&!o.working){let f=n("div","pd-problems");f.setAttribute("data-pd-panel","problems"),M=f;let b=l.problems.filter(h=>!o.who||h.reviewerKeys.includes(o.who));if(o.who){let h=l.reviewers.find(K=>K.key===o.who)?.label||o.who,v=b.filter(K=>K.blocking).length,S=b.length-v,F=n("div","pd-filter-bar");F.appendChild(n("p","pd-filter-text",v>0?`${h} found ${v} of the ${l.problemActionCount}`:`${h} left ${S} ${S===1?"note":"notes"}`));let O=U("pd-quiet pd-inline-btn","Show all",()=>{o.who=null,o.pick=-1,c()});O.setAttribute("data-pd-action","clear_filter"),F.appendChild(O),f.appendChild(F)}if(b.length===0)f.appendChild(n("p","pd-empty","No matching problems in this view."));else{let h=b.some(v=>v.blocking);l.problems.forEach((v,S)=>{if(o.who&&!v.reviewerKeys.includes(o.who))return;h&&!v.blocking&&(h=!1,f.appendChild(n("p","pd-prob-split","Smaller notes. These do not block the merge.")));let F=o.pick===S,O=n("div","pd-prob-item"),K=U("pd-soft pd-prob-btn",null,()=>{o.pick=o.pick===S?-1:S,o.copiedKey=null,c()});K.setAttribute("data-pd-prob-idx",String(S)),K.setAttribute("aria-expanded",String(F));let ae=n("span","pd-prob-head");if(ae.appendChild(n("span","pd-prob-title",v.title)),ae.appendChild(n("span","pd-prob-by",v.by)),K.appendChild(ae),K.appendChild(Qe(F)),O.appendChild(K),F){let oe=n("div","pd-prob-detail");oe.appendChild(n("span","pd-detail-key","The fix")),oe.appendChild(n("span","pd-detail-val",v.fix)),oe.appendChild(n("span","pd-detail-key","In the code"));let se=n("span","pd-detail-code-col");v.sources.forEach((j,xe)=>{let ue=n("span","pd-source");if(j.label&&v.sources.length>1&&ue.appendChild(n("span","pd-source-name",j.label)),ue.appendChild(n("span","pd-detail-tech",j.text)),j.where){let Be=`p:${v.id}:${xe}`,rt=o.copiedKey===Be?"Path copied":j.where,Fe=U("pd-quiet pd-where-btn",rt,()=>{V(j.uri,j.file,j.line,Be)});Fe.title=j.fullWhere||j.where,ue.appendChild(Fe)}se.appendChild(ue)}),oe.appendChild(se),O.appendChild(oe)}f.appendChild(O)})}D.appendChild(f)}let g=n("footer","pd-footer"),y=n("nav","pd-nav");y.setAttribute("aria-label","More about this change");let E=U(`pd-quiet pd-nav-btn${o.panel==="files"?" is-active":""}`,l.footer.files.label,()=>k("files"));E.setAttribute("data-pd-panel-trigger","files"),E.setAttribute("aria-expanded",String(o.panel==="files"));let _=U(`pd-quiet pd-nav-btn${o.panel==="checks"?" is-active":""}`,"Checks",()=>k("checks"));_.setAttribute("data-pd-panel-trigger","checks"),_.setAttribute("aria-expanded",String(o.panel==="checks"));let R=U(`pd-quiet pd-nav-btn${o.panel==="undo"?" is-active":""}`,"Undo",()=>k("undo"));R.setAttribute("data-pd-panel-trigger","undo"),R.setAttribute("aria-expanded",String(o.panel==="undo"));let P=U(`pd-quiet pd-nav-btn pd-nav-right${o.panel==="report"?" is-active":""}`,"Full report",()=>k("report"));P.setAttribute("data-pd-panel-trigger","report"),P.setAttribute("aria-expanded",String(o.panel==="report")),y.append(E,_,R,P),g.appendChild(y);let G=null;if(o.panel==="files"){let f=n("div","pd-drawer");f.setAttribute("data-pd-panel","files"),G=f,f.appendChild(n("p","pd-drawer-lead",l.footer.files.summary));let{priorityFiles:b,otherFiles:h}=l.footer.files;if(b.length>0){let v=n("div","pd-file-list");for(let S of b){let F=n("div","pd-file-row"),O=U("pd-quiet pd-file-btn",S.name,()=>{V(S.uri,S.path,S.line,`f:${S.path}`)});O.title=S.path,F.appendChild(O),F.appendChild(n("span","pd-file-note",S.note)),v.appendChild(F)}f.appendChild(v)}if(h.length>0){if(b.length===0||o.showAllFiles){let v=n("div","pd-file-list");for(let S of h){let F=n("div","pd-file-row"),O=U("pd-quiet pd-file-btn",S.name,()=>{V(S.uri,S.path,S.line,`f:${S.path}`)});O.title=S.path,F.appendChild(O),F.appendChild(n("span","pd-file-note",`+${S.additions}/-${S.deletions}`)),v.appendChild(F)}f.appendChild(v)}if(b.length>0){let v=U("pd-quiet pd-inline-btn",o.showAllFiles?`Hide other ${h.length} clean files`:`Show other ${h.length} clean files`,()=>{o.showAllFiles=!o.showAllFiles,c()});f.appendChild(v)}}g.appendChild(f)}else if(o.panel==="checks"){let f=n("div","pd-drawer");if(f.setAttribute("data-pd-panel","checks"),G=f,f.appendChild(n("p","pd-drawer-lead",l.footer.checks.lead)),l.footer.checks.sub&&f.appendChild(n("p","pd-drawer-sub",l.footer.checks.sub)),l.footer.checks.trustLine&&f.appendChild(n("p","pd-drawer-sub",l.footer.checks.trustLine)),l.footer.checks.dropped.length>0){let b=U("pd-quiet pd-inline-btn",o.showDropped?`Hide ruled-out claims (${l.footer.checks.dropped.length})`:`Checked and ruled out (${l.footer.checks.dropped.length})`,()=>{o.showDropped=!o.showDropped,c()});if(b.setAttribute("aria-expanded",String(o.showDropped)),f.appendChild(b),o.showDropped){let h=n("ul","pd-dropped-list");for(let v of l.footer.checks.dropped){let S=n("li");S.append(n("strong","",v.claim),document.createTextNode(`: ${v.reason}`)),h.appendChild(S)}f.appendChild(h)}}g.appendChild(f)}else if(o.panel==="undo"){let f=n("div","pd-drawer");f.setAttribute("data-pd-panel","undo"),G=f,f.appendChild(n("p","pd-drawer-lead",l.footer.undoLead));let b=n("div","pd-undo-box");b.appendChild(n("code","pd-undo-code",l.footer.undo));let h=U("pd-quiet pd-undo-copy",o.copiedKey==="undo"?"Copied":"Copy",()=>{I("undo",v=>Z(l.footer.undo,"undo command",v))});b.appendChild(h),f.appendChild(b),g.appendChild(f)}else if(o.panel==="report"){let f=n("div","pd-drawer");f.setAttribute("data-pd-panel","report"),G=f;let b=n("div","pd-report-grid");for(let v of l.footer.fullReport.metrics)b.appendChild(n("span","pd-detail-key",v.label)),b.appendChild(n("span","pd-report-val",v.value));f.appendChild(b);let h=n("div","pd-btn-row");if(i&&l.footer.fullReport.canOpenFile&&Te(l.footer.fullReport.prReviewUri)&&typeof e?.openFile=="function"){let v=U("pd-soft pd-btn pd-btn-outline pd-btn-sm","Open pr-review.md",()=>e.openFile(l.footer.fullReport.prReviewUri,"pr-review.md"));v.setAttribute("data-pd-action","open_pr_review"),h.appendChild(v)}if(p&&x?.updateModelContext&&typeof e?.updateModelContext=="function"){let v=U("pd-soft pd-btn pd-btn-outline pd-btn-sm",o.copiedKey==="ctx"?"Summary attached":"Attach summary to chat",async()=>{try{if(await e.updateModelContext(l.footer.fullReport.attachSummaryText),!w())return;o.copiedKey="ctx",c(),u("Attached dossier summary to your next message.")}catch(S){w()&&u(`Could not attach context: ${S.message}`)}});v.setAttribute("data-pd-action","attach_summary"),h.appendChild(v)}h.children.length>0&&f.appendChild(h),g.appendChild(f)}if(D.appendChild(g),!e?.nested){let f=n("div","pd-status");f.id="status-line",f.setAttribute("role","status"),f.setAttribute("aria-live","polite"),D.appendChild(f)}if(typeof d.addEventListener=="function"&&typeof d.removeEventListener=="function"){let f=b=>{if(b.key==="Escape"){if(o.panel==="problems"&&o.pick>=0){b.preventDefault(),b.stopPropagation();let h=o.pick;o.pick=-1,c(),ze(d,"data-pd-prob-idx",String(h))}else if(o.panel){b.preventDefault(),b.stopPropagation();let h=o.panel;o.panel=null,o.who=null,o.pick=-1,c(),ze(d,"data-pd-panel-trigger",h)}}};d.addEventListener("keydown",f),o.keyCleanup=()=>d.removeEventListener("keydown",f)}d.replaceChildren(D),C==="problems"&&M?Ze(M):C&&G&&Ze(G)}function Je(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;if(!t||!t.scope){ie("AStack Trust Status","Trust diagnostics unavailable.",a);return}let d=t.scope,s=t.trust,o=t.calibration,l=n("div","shell"),m=n("div","hdr");m.appendChild(n("h2","title","AStack Trust & Pipeline Status"));let p=n("div","badges"),i=d.kind==="enrolled_repo"?"ok":d.kind==="git_unregistered"?"warn":"";if(p.appendChild(n("span",`pill ${i}`.trim(),d.kind)),t.freshness&&p.appendChild(n("span",`pill ${t.freshness==="fresh"?"ok":"warn"}`,`Freshness: ${t.freshness}`)),p.appendChild(n("span","pill",`${t.receiptCount??0} receipt(s)`)),m.appendChild(p),l.appendChild(m),d.kind==="non_repo"){let u=n("div","card");u.appendChild(n("p","empty","Non-git workspace: AStack Earned Trust and receipt gates are inactive.")),l.appendChild(u)}else{let u=n("div","card");if(u.appendChild(n("h3","card-title","Repository Trust Summary")),s?(u.appendChild(n("div","row",`Repo ID: ${d.repoId||"unknown"}`)),u.appendChild(n("div","row",`Auto Mode: ${s.beastOn?"ON":"OFF"} \xB7 Promotion: ${s.promotionMode||"manual"}`)),u.appendChild(n("div","row",`Chain Valid: ${s.chainValid?"valid":"BROKEN"}${s.frozen?" (FROZEN at L0)":""}`))):u.appendChild(n("div","row muted",`Git repository (${d.repoId||"unregistered"}) \xB7 Policy present: ${t.policyPresent?"yes":"no"}`)),l.appendChild(u),o?.byCategory&&Object.keys(o.byCategory).length>0){let c=n("div","card");c.appendChild(n("h3","card-title","Category Trust Matrix"));let w=n("table","matrix-table"),x=document.createElement("thead"),C=document.createElement("tr");for(let z of["Category","Level","Ceiling","EMA","Brier","Clean/Edit/Revert"])C.appendChild(n("th","",z));x.appendChild(C),w.appendChild(x);let k=document.createElement("tbody");for(let[z,I]of Object.entries(o.byCategory)){let N=document.createElement("tr");N.appendChild(n("td","mono",z)),N.appendChild(n("td","",`L${I.level}`)),N.appendChild(n("td","",`L${I.ceiling}`)),N.appendChild(n("td","num",Number(I.score??0).toFixed(2))),N.appendChild(n("td","num",Number(I.brier??0).toFixed(3))),N.appendChild(n("td","num",`${I.clean??0}/${I.edited??0}/${I.reverted??0}`)),k.appendChild(N)}w.appendChild(k),c.appendChild(w),l.appendChild(c)}}if(!e?.nested){let u=n("div","status-line");u.id="status-line",l.appendChild(u)}a.replaceChildren(l)}var tt=[{id:"rail",label:"Rail & Intent"},{id:"commands",label:"Commands"},{id:"findings",label:"PR Findings"},{id:"topology",label:"Boundaries Topology"},{id:"doctor",label:"Doctor & Trust"}],Qt=new Set(tt.map(r=>r.id));function Xt(r,t){if(!t)return!1;let e=r.toLowerCase(),a=String(t).trim().toLowerCase();if(!a)return!1;if(e===a)return!0;let d=a.match(/^([1-6])\b/);return d?e.startsWith(`${d[1]}.`):a==="plan"||a.includes("investigate")||a.includes("understand")?e.startsWith("2."):a==="build"?e.startsWith("3."):a==="review"||a==="pre-pr"?e.startsWith("5."):a==="ship"||a.includes("merge")?e.startsWith("6."):e.includes(a)}var Zt=["1. Understand & Align","2. Implementation Plan","3. Build & Guard","4. Clean & Harden","5. Live Proof & AI Review","6. Visual PR Review & Merge"],et=new WeakMap;function be(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;let d=i=>e?.setStatus?e.setStatus(i):X(i,a),s=e?.hostCaps||{},o=et.get(a);o||(o={activeTab:"rail",lastRequestedTab:null,visibilityHandler:null},et.set(a,o)),typeof t?.tab=="string"&&Qt.has(t.tab)&&t.tab!==o.lastRequestedTab&&(o.activeTab=t.tab,o.lastRequestedTab=t.tab);let l=()=>({...t?.workspaceDir?{cwd:t.workspaceDir}:{},...t?.artifactDir?{artifactDir:t.artifactDir}:{},...t?.conversationId?{conversationId:t.conversationId}:{},...t?.stage?{stage:t.stage}:{}});typeof document<"u"&&(o.visibilityHandler&&(document.removeEventListener("visibilitychange",o.visibilityHandler),o.visibilityHandler=null),typeof e?.callTool=="function"&&e?.mode!=="static"&&e?.mode!=="sidecar"&&(o.visibilityHandler=()=>{if(document.visibilityState==="visible"){let i=document.activeElement;if(i&&typeof a.contains=="function"&&a.contains(i)&&["INPUT","TEXTAREA","SELECT"].includes(i.tagName))return;e.callTool("get_workbench_state",l()).then(c=>{c?.structuredContent&&be(a,c.structuredContent,e)}).catch(()=>{})}},document.addEventListener("visibilitychange",o.visibilityHandler)));let m=async()=>{if(typeof e?.callTool=="function"){d("Refreshing Workbench state...");try{let i=await e.callTool("get_workbench_state",l());i?.structuredContent&&(be(a,i.structuredContent,e),d("Workbench refreshed."))}catch(i){d(`Workbench refresh failed: ${i.message}`)}}},p=()=>{let i=n("div","shell");if(e?.embedHeader!==!1){let k=n("div","hdr");k.appendChild(n("h2","title","AStack Workbench"));let z=n("div","badges");if(t?.stage&&z.appendChild(n("span","pill ok",String(t.stage))),typeof t?.latencyMs=="number"&&z.appendChild(n("span","pill",`${t.latencyMs.toFixed(1)} ms (${t.cacheHit?"warm":"cold"})`)),typeof e?.callTool=="function"){let I=n("button","btn btn-sm","Refresh");I.type="button",I.addEventListener("click",m),z.appendChild(I)}k.appendChild(z),i.appendChild(k)}let u=n("div","tabs");for(let k of tt){let z=n("button",`tab ${o.activeTab===k.id?"active":""}`,k.label);z.type="button",z.addEventListener("click",()=>{o.activeTab=k.id,p()}),u.appendChild(z)}i.appendChild(u);let c=n("div"),w={...e,nested:!0,stateKey:a,onRequestRedraw:p,setStatus:d};if(o.activeTab==="rail"){let k=n("div","card");k.appendChild(n("h3","card-title","6-Stage Pipeline Rail"));let z=String(t?.stage||"");for(let Y of Zt){let V=Xt(Y,z),D=n("div","row");D.appendChild(n("span",V?"banner-title":"muted",Y)),D.appendChild(n("span",`pill ${le(V?"ok":"")}`.trim(),V?"ACTIVE":"READY")),k.appendChild(D)}c.appendChild(k);let I=n("div");we(I,t?.commands||{},w,{compact:!0,onOpenAll:()=>{o.activeTab="commands",p()}}),c.appendChild(I);let N=n("div");Oe(N,t?.intent||{},w),c.appendChild(N)}else if(o.activeTab==="commands")we(c,t?.commands||{},w,{compact:!1});else if(o.activeTab==="findings")fe(c,t?.dossier||{},w);else if(o.activeTab==="topology")Ie(c,t?.audit||{},w);else if(o.activeTab==="doctor"){let k=n("div");ke(k,t?.doctor||{},w);let z=n("div");Je(z,t?.trustStatus||{},w),c.append(k,z)}i.appendChild(c);let x=n("div","actions");if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let k=n("button","btn","Sync Context to Model");k.type="button",k.addEventListener("click",async()=>{let z=t?.dossier?.viewModel?.reviewSummary?.blockingCount??0,I=t?.audit?.ok??!0;try{let N=await e.updateModelContext(`AStack Workbench: stage=${t?.stage||"active"}, blockingFindings=${z}, archAuditOk=${I}`);if(N&&N.isError===!0)throw new Error(N.errorMessage||"Host rejected context update");d("Synced workbench summary to next chat turn.")}catch(N){d(`Could not sync context: ${N?.message||"host error"}`)}}),x.appendChild(k)}if(typeof e?.toggleAuxPane=="function"){let k=n("button","btn","Toggle Panel");k.type="button",k.addEventListener("click",()=>e.toggleAuxPane({action:"toggle"})),x.appendChild(k)}x.children.length>0&&i.appendChild(x);let C=n("div","status-line");C.id="status-line",i.appendChild(C),a.replaceChildren(i)};p()}globalThis.AStackWorkbench={render:be,renderPrDossier:fe,BASE_THEME_CSS:Ne,PR_DOSSIER_CSS:Le};})();
