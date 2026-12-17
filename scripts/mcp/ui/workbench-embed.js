(()=>{var ze=`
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
`;var Be=`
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
`;function r(n,t="",e=null){let i=document.createElement(n);return t&&(i.className=t),e!=null&&(i.textContent=String(e)),i}function V(n,t=null){let e=t||document.getElementById("app");if(!e)return;let i=e.querySelector("#status-line")||document.getElementById("status-line");if(!i){let d=e.querySelector(".shell")||e.appendChild(r("div","shell"));i=r("div","status-line"),i.id="status-line",d.appendChild(i)}i.textContent=n||""}function ne(n,t,e=null){let i=e||document.getElementById("app");if(!i)return;let d=r("div","shell"),s=r("div","hdr");s.appendChild(r("h2","title",n));let o=r("div","badges");o.appendChild(r("span","pill err","ERROR")),s.appendChild(o);let l=r("div","card");l.appendChild(r("p","muted",t)),d.append(s,l),i.replaceChildren(d)}function Q(n,t,e=V){if(typeof navigator<"u"&&navigator.clipboard?.writeText){navigator.clipboard.writeText(n).then(()=>e(`Copied ${t}: ${n}`),()=>e(`Copy ready (${t}): ${n}`));return}e(`Copy ready (${t}): ${n}`)}function de(n){return n==="err"?"err":n==="warn"?"warn":n==="ok"?"ok":""}var Xe="http://www.w3.org/2000/svg";function ee(n,t={},e=null){let i=document.createElementNS(Xe,n);for(let[d,s]of Object.entries(t))i.setAttribute(d,String(s));return e!=null&&(i.textContent=String(e)),i}function Fe(n,t={},e=null){let i=Array.isArray(n?.zones)?n.zones:[],d=Array.isArray(n?.edges)?n.edges:[],s=r("div","card"),o=r("div","card-head");o.appendChild(r("h3","card-title","Boundaries Topology"));let l=d.filter(E=>E.violated).length;if(o.appendChild(r("span",`pill ${l>0?"err":"ok"}`,l>0?`${l} violated edge(s)`:`${i.length} zones \xB7 ${d.length} edges`)),s.appendChild(o),i.length===0)return s.appendChild(r("p","empty","No boundary zones declared in .agents/boundaries.json.")),s;let b=Math.max(1,Math.min(4,i.length)),p=160,a=60,g=56,c=20,$=24,m=c*2+b*p+(b-1)*g,S=Math.ceil(i.length/b),C=$*2+S*(a+54),T=new Map;i.forEach((E,F)=>{let M=F%b,j=Math.floor(F/b),N=c+M*(p+g),A=$+j*(a+64);T.set(E.id,{x:N,y:A,cx:N+p/2,cy:A+a/2})});let L=r("div","svg-wrap"),z=ee("svg",{viewBox:`0 0 ${m} ${C}`,width:"100%",height:String(Math.min(280,Math.max(140,C))),role:"img","aria-label":"Repository boundary zone topology graph"}),q=ee("defs");for(let[E,F]of[["arrow-ok","var(--ok)"],["arrow-err","var(--err)"]]){let M=ee("marker",{id:E,viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});M.appendChild(ee("path",{d:"M 0 1 L 10 5 L 0 9 z",fill:F})),q.appendChild(M)}z.appendChild(q);let K=i[0].id,P=r("div","pin-box");P.style.marginTop="8px";let X=()=>{let E=i.find(N=>N.id===K)||i[0];P.replaceChildren(),P.appendChild(r("div","pin-title",`Zone: ${E.label} (${E.fileCount??0} files)`));let F=d.filter(N=>N.from===E.id||N.to===E.id);if(F.length>0){let N=r("div","pill-strip");for(let A of F)N.appendChild(r("span",`pill ${A.violated?"err":"ok"}`,`${A.from} -> ${A.to} (${A.count})${A.violated?` [${A.ruleId||"violated"}]`:""}`));P.appendChild(N)}let M=Array.isArray(E.files)?E.files.slice(0,12):[],j=N=>t?.setStatus?t.setStatus(N):V(N,e);for(let N of M){let A=typeof N=="string"?N:N.path,O=typeof N=="object"?N.uri:null,G=r("div","file-row"),I=r("button","link-btn",A);I.type="button",I.addEventListener("click",()=>{O&&typeof t?.openFile=="function"?t.openFile(O,A):Q(A,"file path",j)}),G.appendChild(I),P.appendChild(G)}(E.files||[]).length===0&&P.appendChild(r("p","empty","No matched files in this zone."))};for(let E of d){let F=T.get(E.from),M=T.get(E.to);if(!F||!M)continue;let j=M.cx-F.cx,N=Math.min(F.cy,M.cy)-Math.max(22,Math.abs(j)*.14),A=`M ${F.cx} ${F.cy} Q ${(F.cx+M.cx)/2} ${N} ${M.cx} ${M.cy}`,O=E.violated?"var(--err)":"var(--ok)";z.appendChild(ee("path",{d:A,fill:"none",stroke:O,"stroke-width":E.violated?2.4:1.6,...E.violated?{"stroke-dasharray":"5 3"}:{},"marker-end":`url(#${E.violated?"arrow-err":"arrow-ok"})`}));let G=(F.cx+M.cx)/2,I=(F.cy+M.cy)/4+N/2-4;z.appendChild(ee("text",{x:G,y:Math.max(12,I),"text-anchor":"middle",fill:O,"font-size":10,"font-family":"var(--mono)","font-weight":600},E.violated?`VIOLATION x${E.count}`:`${E.count}`))}for(let E of i){let F=T.get(E.id),M=d.some(I=>I.violated&&(I.from===E.id||I.to===E.id)),j=ee("g",{role:"button",tabindex:"0","aria-label":`${E.label} zone (${E.fileCount??0} files)`,style:"cursor: pointer;"}),N=ee("rect",{x:F.x,y:F.y,width:p,height:a,rx:8,fill:"var(--bg-2)",stroke:M?"var(--err)":K===E.id?"var(--accent)":"var(--border)","stroke-width":K===E.id?2:1.4}),A=ee("text",{x:F.cx,y:F.y+24,"text-anchor":"middle",fill:"var(--fg)","font-size":12,"font-weight":600},E.label),O=ee("text",{x:F.cx,y:F.y+42,"text-anchor":"middle",fill:"var(--fg-muted)","font-size":11,"font-family":"var(--mono)"},`${E.fileCount??0} files`);j.append(N,A,O);let G=()=>{K=E.id;for(let I of z.querySelectorAll("rect"))I.setAttribute("stroke","var(--border)"),I.setAttribute("stroke-width","1.4");N.setAttribute("stroke",M?"var(--err)":"var(--accent)"),N.setAttribute("stroke-width","2"),X()};j.addEventListener("click",G),j.addEventListener("keydown",I=>{(I.key==="Enter"||I.key===" ")&&(I.preventDefault(),G())}),z.appendChild(j)}return L.appendChild(z),s.appendChild(L),X(),s.appendChild(P),s}function be(n,t,e,i){let d=r("div","card");d.appendChild(r("h3","card-title",`${t} (${e.length})`)),e.length===0?d.appendChild(r("p","empty","None detected.")):e.slice(0,25).forEach(s=>d.appendChild(i(s))),n.appendChild(d)}function xe(n,t,e,i){let d=r("button","link-btn",t);return d.type="button",d.addEventListener("click",()=>{e&&typeof n?.openFile=="function"?n.openFile(e,t):Q(t,"file path",i)}),d}function Ne(n,t,e={}){let i=n||document.getElementById("app");if(!i)return;if(!t?.summary){ne("AStack Architecture Audit","Architecture audit failed.",i);return}let d=t.summary,s=e?.hostCaps||{},o=c=>e?.setStatus?e.setStatus(c):V(c,i),l=r("div","shell"),b=r("div","hdr");b.appendChild(r("h2","title","AStack Architecture Audit"));let p=r("div","badges");p.appendChild(r("span",`pill ${t.ok?"ok":"err"}`,t.ok?"PASS":"VIOLATIONS")),p.appendChild(r("span","pill",`${d.filesScanned} files`)),p.appendChild(r("span",`pill ${d.shallowModules>0?"warn":""}`,`${d.shallowModules} shallow`)),p.appendChild(r("span",`pill ${d.gardeningHits>0?"warn":""}`,`${d.gardeningHits} gardening`)),b.appendChild(p),l.appendChild(b),t.topology?.zones?.length>0&&l.appendChild(Fe(t.topology,{...e,setStatus:o},i)),be(l,"Boundary & Banned Pattern Hits",[...t.boundaryViolations||[],...t.bannedHits||[]],c=>{let $=r("div","row"),m=r("div");return m.append(xe(e,c.file,c.uri,o),r("div","muted",c.detail)),$.appendChild(m),$}),be(l,"Shallow Module Warnings",t.shallowModules||[],c=>{let $=r("div","row"),m=r("div");return m.append(xe(e,c.file,c.uri,o),r("div","muted",c.reason)),$.appendChild(m),$}),be(l,"Gardening Hits",t.gardeningHits||[],c=>{let $=r("div","row"),m=r("div");return m.append(xe(e,`${c.file}:${c.line}`,c.uri,o),r("div","muted mono",`[${c.id}] ${c.snippet}`)),$.appendChild(m),$});let a=!t.ok||d.boundaryViolations>0||d.bannedHits>0||d.shallowModules>0||d.gardeningHits>0,g=r("div","actions");if(s?.message&&a&&typeof e?.sendMessage=="function"){let c=r("button","btn primary","Run /correct");c.type="button",c.addEventListener("click",async()=>{try{await e.sendMessage("/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json."),o("Sent /correct prompt.")}catch($){o(`Could not send message: ${$.message}`)}}),g.appendChild(c)}if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let c=r("button","btn","Attach audit context");c.type="button",c.addEventListener("click",async()=>{let $=`Architecture Audit (${t.ok?"PASS":"FAIL"}): files=${d.filesScanned}, boundaries=${d.boundaryViolations}, banned=${d.bannedHits}, shallow=${d.shallowModules}, gardening=${d.gardeningHits}.`;try{await e.updateModelContext($),o("Attached audit context.")}catch(m){o(`Could not attach context: ${m.message}`)}}),g.appendChild(c)}if(g.children.length>0&&l.appendChild(g),!e?.nested){let c=r("div","status-line");c.id="status-line",l.appendChild(c)}i.replaceChildren(l)}var Ze=/<[^>\s][^>]*>/,Me=new WeakMap;function Je(n,t){let e=Me.get(n);return e||(e={draftText:"",activeCommand:null,activeCopyOnly:!1,newChat:!1,sending:!1,lastError:null,searchQuery:"",expandedStages:new Set(t?[t]:["build"]),showMoreByStage:new Set,composerOpen:!1,focusComposer:!1,redraw:null},Me.set(n,e)),e}function se(n,t){return t?`${n.command||""} ${n.label||""} ${n.description||""} ${n.defaultPrompt||""}`.toLowerCase().includes(t):!0}async function Le(n,{actions:t={},setStatus:e=V,label:i="command",manualOnly:d=!0}={}){let s=String(n||"").trim();if(!s)return{mode:"copy_only",ok:!1};let o=!!(t?.hostCaps?.message&&typeof t?.sendMessage=="function"),l=t?.h2Policy?.manualOnlySkills??"copy_only";if(!o||d&&l==="copy_only")return Q(s,i,e),{mode:"copy_only",ok:!0};e(`Sending ${i} to chat...`);try{let p=await t.sendMessage(s);if(p&&p.isError===!0)throw new Error(p.errorMessage||"Host rejected message");return e(`Sent ${i} to chat.`),{mode:"sent",ok:!0}}catch(p){return Q(s,i,a=>e(`Could not send (${p?.message||"host error"}). ${a}`)),{mode:"copy_fallback",ok:!1,error:p?.message||"host error"}}}function ve(n,t={},e={},i={}){let d=n||document.getElementById("app");if(!d)return;let s=!!i?.compact,o=h=>e?.setStatus?e.setStatus(h):V(h,d),l=e?.stateKey||d,b=Array.isArray(t?.stages)?t.stages:[],p=t?.activeStageId||b[0]?.id||"build",a=Je(l,p),g=!!(e?.hostCaps?.message&&typeof e?.sendMessage=="function"),c=!!(e?.hostCaps?.updateModelContext&&typeof e?.updateModelContext=="function"),$=new Set;for(let h of b)for(let y of[...h.primary??[],...h.autoSubCommands??[],...h.moreCommands??[]])y?.dispatchMode==="copy_only"&&y?.command&&$.add(String(y.command).trim().toLowerCase());let m=h=>{let y=/(?:^|\s)(\/[a-z][a-z0-9_-]*)/gi,R;for(;(R=y.exec(String(h||"")))!==null;)if($.has(R[1].toLowerCase()))return!0;return!1},S=h=>!g||h?.dispatchMode==="copy_only"?"copy_only":h?.dispatchMode==="instant"?"instant":"compose",C=null,T=null,L=null,z=null,q=null,K=null,P=null,X=()=>{let h=!!a.draftText.trim();C&&(C.disabled=a.sending||!h||!g),T&&(T.disabled=a.sending||!h),L&&(L.disabled=a.sending||!h||!c),z&&(z.disabled=!h),q&&(q.disabled=a.sending||!h&&!a.lastError)},E=async(h,y,R)=>{let _=String(h||"").trim();if(!(!_||a.sending||!g)){a.sending=!0,a.lastError=null,(a.redraw||I)();try{let f=R?{meta:{"com.google.antigravity/message":{target:"new"}}}:{},v=await e.sendMessage(_,f);if(v&&v.isError===!0)throw new Error(v.errorMessage||"Host rejected message");a.sending=!1,a.draftText="",a.activeCommand=null,a.activeCopyOnly=!1,a.lastError=null,s&&(a.composerOpen=!1),(a.redraw||I)(),o(R?`Started new chat with ${y||"command"}`:`Sent ${y||"command"} to chat`)}catch(f){a.sending=!1,a.draftText=_,a.activeCommand=y||a.activeCommand,a.composerOpen=!0,a.lastError=f?.message||"Could not dispatch message",(a.redraw||I)(),o(`Could not send to chat (${a.lastError}). Copy fallback ready.`)}}},F=h=>{let y=h?.command?`${h.command} `:"";a.draftText=h?.defaultPrompt||y,a.activeCommand=h?.command||null,a.activeCopyOnly=S(h)==="copy_only",a.composerOpen=!0,a.lastError=null,a.focusComposer=!0,(a.redraw||I)()},M=(h,y,R=!1)=>{if(!h||a.sending)return;if(R){F(h);return}let _=S(h);if(_==="copy_only"){Q(h.defaultPrompt||h.command,h.command||"command",o);return}if(_==="instant"&&!y?.shiftKey){let f=!s||a.composerOpen||!!a.draftText||!!a.lastError;E(h.defaultPrompt||h.command,h.command,f?a.newChat:!1);return}F(h)},j=h=>{let y=S(h),R=h?.dispatchMode==="copy_only"?"Copy for /":y==="copy_only"?"Copy":y==="instant"?"Send":"...",_=[h.description||h.command];y==="instant"?_.push("Click to send now. Shift+Click to edit first."):y==="compose"?_.push("Opens in command composer before sending."):_.push("Copies prompt for Antigravity native / menu.");let f=r("button",`cmd-pill cmd-mode-${y}`);return f.type="button",f.disabled=a.sending,f.dataset.command=h.command,f.dataset.dispatchMode=y,f.title=_.join(" \u2014 "),f.setAttribute("aria-label",`${h.label||h.command} (${R})`),f.appendChild(r("span","mono cmd-pill-name",h.label||h.command)),f.appendChild(r("span","cmd-pill-badge",R)),f.addEventListener("click",v=>M(h,v,!1)),f},N=h=>{let y=S(h),R=r("div","cmd-preset"),_=r("div","cmd-preset-head"),f=r("div","cmd-preset-info");f.appendChild(r("span","cmd-preset-title",h.label||h.command)),h.command&&h.label!==h.command&&f.appendChild(r("code","mono cmd-preset-cmd",h.command)),_.appendChild(f);let v=r("div","cmd-preset-actions"),k=y==="copy_only"?h?.dispatchMode==="copy_only"?"Copy for /":"Copy":y==="instant"?"Run":"Compose",u=r("button",`btn btn-sm ${y==="instant"?"primary":""}`.trim(),k);if(u.type="button",u.disabled=a.sending,u.dataset.presetId=h.id,u.addEventListener("click",w=>M(h,w,!1)),v.appendChild(u),y!=="compose"){let w=r("button","btn btn-sm","Edit");w.type="button",w.disabled=a.sending,w.setAttribute("aria-label",y==="copy_only"?`Edit ${h.label||h.command} before copying`:`Edit ${h.label||h.command} before sending`),w.addEventListener("click",x=>M(h,x,!0)),v.appendChild(w)}return _.appendChild(v),R.appendChild(_),h.description&&R.appendChild(r("div","cmd-preset-desc",h.description)),R},A=()=>{let h=!g||a.activeCopyOnly,y=()=>!g||a.activeCopyOnly||m(a.draftText),R=()=>{let x=a.draftText.trim();x&&Q(x,a.activeCommand||x.split(/\s+/)[0]||"command",B=>o(g?`${B} (use Antigravity native / menu)`:B))},_=r("div","cmd-composer");if(a.activeCommand||a.lastError){let x=r("div","cmd-composer-meta");a.activeCommand&&x.appendChild(r("span","pill ok mono",a.activeCommand)),a.lastError&&x.appendChild(r("span","pill err",`Send failed: ${a.lastError}`)),_.appendChild(x)}let f=r("div","cmd-input-row"),v=r("input","cmd-input");if(v.type="text",v.value=a.draftText,v.disabled=a.sending,v.placeholder=h?"Edit manual /command to copy to clipboard...":"Type a /command or click a pill below...",v.setAttribute("aria-label",h?"Command prompt to copy for native slash menu":"Command prompt to send to chat"),v.addEventListener("input",x=>{a.draftText=x.target.value,X()}),v.addEventListener("keydown",x=>{x.key==="Enter"&&!x.shiftKey?(x.preventDefault(),y()?R():E(a.draftText,a.activeCommand||a.draftText.split(/\s+/)[0],a.newChat)):x.key==="Escape"&&(x.preventDefault(),a.draftText="",a.activeCommand=null,a.activeCopyOnly=!1,a.lastError=null,s&&(a.composerOpen=!1),(a.redraw||I)())}),K=v,f.appendChild(v),h){let x=r("button","btn primary cmd-copy-primary-btn",g?"Copy for /":"Copy");x.type="button",x.addEventListener("click",R),T=x,C=null,f.appendChild(x)}else{let x=r("button","btn primary cmd-send-btn",a.sending?"Sending...":"Send");x.type="button",x.addEventListener("click",()=>{if(y()){R();return}E(a.draftText,a.activeCommand||a.draftText.split(/\s+/)[0],a.newChat)}),C=x,T=null,f.appendChild(x)}_.appendChild(f);let k=r("div","cmd-controls");if(!h){let x=r("label","cmd-checkbox"),B=document.createElement("input");B.type="checkbox",B.checked=a.newChat,B.disabled=a.sending,B.addEventListener("change",D=>{a.newChat=!!D.target.checked}),x.appendChild(B),x.appendChild(document.createTextNode(" New chat")),k.appendChild(x)}if(c){let x=r("button","btn btn-sm cmd-attach-btn","Attach context");x.type="button",x.addEventListener("click",async()=>{let B=a.draftText.trim();if(!B||a.sending)return;a.sending=!0,(a.redraw||I)();let D="Attached command context to next chat turn.";try{let J=await e.updateModelContext(B);if(J&&J.isError===!0)throw new Error(J.errorMessage||"Host rejected context update")}catch(J){D=`Could not attach context: ${J?.message||"host error"}`}finally{a.sending=!1,(a.redraw||I)(),o(D)}}),L=x,k.appendChild(x)}else L=null;let u=r("button",`btn btn-sm cmd-copy-btn ${a.lastError?"cmd-copy-alert":""}`.trim(),"Copy");u.type="button",u.addEventListener("click",()=>{let x=a.draftText.trim();x&&Q(x,a.activeCommand||"command",o)}),z=u,k.appendChild(u);let w=r("button","btn btn-sm cmd-clear-btn","Clear");return w.type="button",w.addEventListener("click",()=>{a.draftText="",a.activeCommand=null,a.activeCopyOnly=!1,a.lastError=null,s&&(a.composerOpen=!1),(a.redraw||I)()}),q=w,k.appendChild(w),_.appendChild(k),X(),_},O=(h,y,{primary:R,autoSubs:_,moreCmds:f,forceShowMore:v,onToggleMore:k})=>{if(R.length>0){let u=r("div","cmd-pills");for(let w of R)u.appendChild(j(w));h.appendChild(u)}if(_.length>0){h.appendChild(r("div","cmd-sublabel","Triggered automatically"));let u=r("div","cmd-pills");for(let w of _)u.appendChild(j(w));h.appendChild(u)}if(f.length>0){let u=v||a.showMoreByStage.has(y),w=r("button","btn btn-sm cmd-more-toggle",u?`Hide extra (${f.length})`:`More commands (${f.length})`);if(w.type="button",w.setAttribute("aria-expanded",String(u)),w.addEventListener("click",()=>{a.showMoreByStage.has(y)?a.showMoreByStage.delete(y):a.showMoreByStage.add(y),k()}),h.appendChild(w),u){let x=r("div","cmd-pills");for(let B of f)x.appendChild(j(B));h.appendChild(x)}}},G=h=>{let y=a.searchQuery.trim().toLowerCase(),R=document.createDocumentFragment(),_=(t?.delegateMenu??[]).filter(u=>se(u,y));if(_.length>0){let u=r("div","card");u.appendChild(r("h3","card-title","Delegate"));let w=r("div","cmd-preset-list");for(let x of _)w.appendChild(N(x));u.appendChild(w),R.appendChild(u)}let f=t?.colleagueReview,v=[...f?.primary?[f.primary]:[],...f?.presets??[],...f?.manualChecks??[]].filter(u=>se(u,y));if(v.length>0){let u=r("div","card");u.appendChild(r("h3","card-title","Review PR Presets"));let w=r("div","cmd-preset-list");for(let x of v)w.appendChild(N(x));u.appendChild(w),R.appendChild(u)}let k=0;for(let u of b){let w=(u.primary??[]).filter(Y=>se(Y,y)),x=(u.autoSubCommands??[]).filter(Y=>se(Y,y)),B=(u.moreCommands??[]).filter(Y=>se(Y,y)),D=(u.examples??[]).filter(Y=>se(Y,y)),J=w.length+x.length+B.length+D.length;if(y&&J===0)continue;k+=1;let ie=y?!0:a.expandedStages.has(u.id),ae=r("details","cmd-accordion");ie&&(ae.open=!0);let U=r("summary");U.appendChild(r("span","",u.title||u.id));let ce=r("span","badges");u.id===p&&ce.appendChild(r("span","pill ok","ACTIVE")),ce.appendChild(r("span","pill",`${w.length+x.length+B.length} cmds`)),U.appendChild(ce),U.addEventListener("click",Y=>{Y.preventDefault(),a.expandedStages.has(u.id)?a.expandedStages.delete(u.id):a.expandedStages.add(u.id),ae.open=a.expandedStages.has(u.id)}),ae.appendChild(U);let re=r("div","cmd-stage-body");if(O(re,u.id,{primary:w,autoSubs:x,moreCmds:B,forceShowMore:!!y,onToggleMore:()=>G(h)}),D.length>0){re.appendChild(r("div","cmd-sublabel","Ready prompts"));let Y=r("div","cmd-preset-list");for(let me of D)Y.appendChild(N(me));re.appendChild(Y)}ae.appendChild(re),R.appendChild(ae)}if(y&&_.length===0&&v.length===0&&k===0){let u=r("div","card");u.appendChild(r("p","empty",`No commands match "${a.searchQuery}".`)),R.appendChild(u)}h.replaceChildren(R)},I=()=>{let h=r("div",s?"cmd-strip card":"cmd-full");if(g||h.appendChild(r("div","cmd-banner","Host does not advertise ui/message. Clicking any command copies it to your clipboard.")),s){let y=b.find(_=>_.id===p)||b[0],R=r("div","card-head");if(R.appendChild(r("h3","card-title",y?`Quick Commands \xB7 ${y.title}`:"Quick Commands")),typeof i?.onOpenAll=="function"){let _=r("button","btn btn-sm","All commands");_.type="button",_.addEventListener("click",()=>i.onOpenAll()),R.appendChild(_)}h.appendChild(R),y?O(h,y.id,{primary:y.primary??[],autoSubs:y.autoSubCommands??[],moreCmds:y.moreCommands??[],forceShowMore:!1,onToggleMore:I}):h.appendChild(r("p","empty","Command catalog unavailable.")),(a.composerOpen||a.draftText||a.lastError)&&h.appendChild(A())}else{h.appendChild(A());let y=r("div","cmd-search-wrap"),R=r("input","cmd-search");R.type="search",R.value=a.searchQuery;let _=new Set(b.flatMap(f=>[...f.primary??[],...f.autoSubCommands??[],...f.moreCommands??[]].map(v=>v.command))).size;R.placeholder=_>0?`Filter ${_} commands by name or description...`:"Filter commands by name or description...",R.setAttribute("aria-label","Filter commands"),R.addEventListener("input",f=>{a.searchQuery=f.target.value,P&&G(P)}),y.appendChild(R),h.appendChild(y),P=r("div","cmd-sections"),G(P),h.appendChild(P)}if(e?.nested)d.replaceChildren(h);else{let y=r("div","shell");y.appendChild(h);let R=r("div","status-line");R.id="status-line",y.appendChild(R),d.replaceChildren(y)}if(a.focusComposer&&K){a.focusComposer=!1;let y=K,R=()=>{typeof y.focus=="function"&&y.focus();let _=Ze.exec(y.value||"");if(typeof y.setSelectionRange=="function")if(_)y.setSelectionRange(_.index,_.index+_[0].length);else{let f=(y.value||"").length;y.setSelectionRange(f,f)}};y.isConnected===!1&&typeof queueMicrotask=="function"?queueMicrotask(R):R()}};a.redraw=typeof e?.onRequestRedraw=="function"?e.onRequestRedraw:I,I()}function et(n){return n==="pass"?"ok":n==="warn"?"warn":""}function ye(n,t={},e={}){let i=n||document.getElementById("app");if(!i)return;if(!t||!Array.isArray(t.checks)){ne("AStack Workspace Doctor","Workspace diagnostics unavailable.",i);return}let d=a=>e?.setStatus?e.setStatus(a):V(a,i),s=r("div","shell"),o=r("div","hdr");o.appendChild(r("h2","title",`Workspace Doctor \xB7 ${t.workspace||"repo"}`));let l=r("div","badges");l.appendChild(r("span",`pill ${t.ok?"ok":"warn"}`,t.ok?"HEALTHY":"WARNINGS")),l.appendChild(r("span","pill",`${t.checks.length} checks`)),typeof t.staleWorktrees=="number"&&l.appendChild(r("span",`pill ${t.staleWorktrees>0?"warn":""}`.trim(),`${t.staleWorktrees} extra worktree(s)`)),o.appendChild(l),s.appendChild(o);let b=r("div","card");b.appendChild(r("h3","card-title","Diagnostic Checks"));for(let a of t.checks){let g=r("div","row"),c=r("div","signal-info"),$=r("div","signal-head");$.appendChild(r("span",`pill ${de(et(a.status))}`.trim(),String(a.status||"info").toUpperCase())),$.appendChild(r("span","mono",a.id)),c.appendChild($),a.detail&&c.appendChild(r("div","muted",a.detail)),g.appendChild(c),b.appendChild(g)}s.appendChild(b);let p=r("div","card");if(p.style.display=t._scaffoldResult?"block":"none",t._scaffoldResult){let a=t._scaffoldResult;p.appendChild(r("h3","card-title","Scaffold Output"));let g=Array.isArray(a.created)?a.created:[],c=Array.isArray(a.skipped)?a.skipped:[];p.appendChild(r("div","row",`Created (${g.length}): ${g.join(", ")||"none"}`)),p.appendChild(r("div","row muted",`Skipped (${c.length}): ${c.join(", ")||"none"}`))}if(s.appendChild(p),typeof e?.callTool=="function"&&e?.mode!=="sidecar"&&e?.readOnly!==!0){let a=r("div","actions"),g=r("button","btn primary","Scaffold Repo Policies");g.type="button",g.addEventListener("click",async()=>{g.disabled=!0,d("Scaffolding .agents policies...");try{let c=await e.callTool("scaffold_repo_policies",t.cwd?{cwd:t.cwd}:{});if(c?.isError){let m=c.content?.find(S=>S?.type==="text")?.text||"Scaffold failed.";g.disabled=!1,d(m);return}let $=c?.structuredContent??{created:[],skipped:[]};ye(i,{...t,_scaffoldResult:$},e),d(`Policies scaffolded: ${($.created||[]).length} created, ${($.skipped||[]).length} skipped.`)}catch(c){g.disabled=!1,d(`Scaffold failed: ${c.message}`)}}),a.appendChild(g),s.appendChild(a)}if(!e?.nested){let a=r("div","status-line");a.id="status-line",s.appendChild(a)}i.replaceChildren(s)}function Ie(n,t={},e={}){let i=n||document.getElementById("app");if(!i)return;let d=p=>e?.setStatus?e.setStatus(p):V(p,i),s=t?.intent??(t?.goal?t:null),o=r("div","shell"),l=r("div","hdr");l.appendChild(r("h2","title","Pre-Write Intent Card"));let b=r("div","badges");if(s?(b.appendChild(r("span","pill",s.category||"core")),b.appendChild(r("span",`pill ${t.wideScope?"warn":"ok"}`,t.wideScope?"Wide Scope":"Scoped")),s.predictedRisk!==void 0&&s.predictedRisk!==null&&b.appendChild(r("span","pill",`Risk: ${s.predictedRisk}`))):b.appendChild(r("span","pill","Unregistered")),l.appendChild(b),o.appendChild(l),s){let p=r("div","card");p.appendChild(r("h3","card-title","Goal & Scope")),p.appendChild(r("p","banner-line",s.goal||"")),t.wideScopeReason&&p.appendChild(r("div","muted",`Scope note: ${t.wideScopeReason}`));let a=Array.isArray(s.affectedGlobs)?s.affectedGlobs:[],g=r("div","pill-strip");for(let c of a)g.appendChild(r("span","pill mono",c));if(p.appendChild(g),o.appendChild(p),Array.isArray(s.assumptions)&&s.assumptions.length>0){let c=r("div","card");c.appendChild(r("h3","card-title",`Assumptions (${s.assumptions.length})`));let $=r("ul","dropped-list");for(let m of s.assumptions)$.appendChild(r("li","",m));c.appendChild($),o.appendChild(c)}if(Array.isArray(s.edgeCases)&&s.edgeCases.length>0){let c=r("div","card");c.appendChild(r("h3","card-title",`Edge Cases (${s.edgeCases.length})`));let $=r("ul","dropped-list");for(let m of s.edgeCases)$.appendChild(r("li","",m));c.appendChild($),o.appendChild(c)}if(s.rollbackPlan){let c=r("div","intent-strip"),$=r("div","intent-left");$.appendChild(r("strong","","Rollback:")),$.appendChild(r("code","rollback-code",s.rollbackPlan));let m=r("button","btn btn-sm","Copy");m.type="button",m.addEventListener("click",()=>Q(s.rollbackPlan,"rollback command",d)),c.append($,m),o.appendChild(c)}}else{let p=r("div","card");p.appendChild(r("p","empty","No Intent Card declared for this session yet.")),o.appendChild(p)}if(!e?.nested){let p=r("div","status-line");p.id="status-line",o.appendChild(p)}i.replaceChildren(o)}var tt="http://www.w3.org/2000/svg",he=[{key:"verifier",label:"Correctness",ringIndex:0},{key:"critic",label:"Design",ringIndex:1},{key:"security",label:"Security",ringIndex:2}],rt=[{r:47,openDash:"230 65.3",staleDash:"12 9.09",rot:-10,drawCls:"pd-draw1",turnCls:"pd-turn1"},{r:33,openDash:"162 45.3",staleDash:"12 8.73",rot:190,drawCls:"pd-draw2",turnCls:"pd-turn2"},{r:19,openDash:"92 27.4",staleDash:"11 8.9",rot:75,drawCls:"pd-draw3",turnCls:"pd-turn3"}],nt=[{r:12,openDash:"58 17.4",staleDash:"4.4 3.14",rot:-10},{r:7.8,openDash:"36.5 12.5",staleDash:"4 3",rot:190},{r:3.6,openDash:"15.5 7.1",staleDash:"3.2 2.45",rot:75}],ot={blocked:"Not safe to merge yet",stale:"Check it again",unchecked:"Not checked yet",your_turn:"Good so far. Your turn.",ready:"Safe to merge"},Pe={review_md:"REVIEW.md rules",risk_policy:"risk policy",test_integrity:"test integrity",intent_scope:"scope",trust_boundaries:"trust boundaries",freshness:"freshness",prove_test:"proof that the tests catch this change"},at={deletes_assertions:"test_integrity",scope_drift:"intent_scope",bundled_sidecar_permissions:"trust_boundaries",cross_zone_import:"trust_boundaries",prove_test_failed:"prove_test"},it=new Set(["critic_opposed","security_failed"]),dt={verifier:"findings.json",critic:"critique.json",security:"security-findings.json"},st=["zero","one","two","three"];function Z(n,t,e=`${t}s`){return`${n} ${n===1?t:e}`}function ke(n,t=!1){let e=st[n]??String(n);return t?e.charAt(0).toUpperCase()+e.slice(1):e}function $e(n){return n.length===0?"":n.length===1?n[0]:n.length===2?`${n[0]} and ${n[1]}`:`${n.slice(0,-1).join(", ")}, and ${n[n.length-1]}`}function oe(n){return String(n||"").replace(/\\/g,"/").replace(/^\.\//,"").trim()}function Ce(n){let t=oe(n);if(!t)return"";let e=t.lastIndexOf("/");return e>=0?t.slice(e+1):t}function pe(n,t=48){let e=String(n||"").replace(/\s+/g," ").trim();return e?e.length<=t?e:`${e.slice(0,t-1).replace(/\s+\S*$/,"").trim()||e.slice(0,t-1).trim()}...`:""}function H(n){let t=String(n||"").replace(/\s+/g," ").trim();return t?/[.!?]$/.test(t)?t:`${t}.`:""}function lt(n){let t=String(n||"").trim();return t?/^[A-Z]{2,}/.test(t)||/^REVIEW\.md/.test(t)||/^\./.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1):""}function te(n,t={}){let e=typeof document.createElementNS=="function"?document.createElementNS(tt,n):document.createElement(n);for(let[i,d]of Object.entries(t))d!=null&&e.setAttribute(i,String(d));return e}function pt(n,t){let e=n.header?.branchName?String(n.header.branchName).trim():"";if(e)return{prefix:"AStack PR dossier",detail:e,mono:!0,snapshotBadge:t};let i=pe(n.intentStrip?.goal,48);if(i)return{prefix:"AStack PR dossier",detail:i,mono:!1,snapshotBadge:t};let d=n.header?.shortHead&&n.header.shortHead!=="none"?n.header.shortHead:"";return{prefix:"AStack PR dossier",detail:d||null,mono:!!d,snapshotBadge:t}}function ct(n,t,{mode:e,freshness:i,hasGovOrSecTrigger:d,missing:s}){if(!t?.attached)return n.key==="security"&&!s.includes("security_cleared")&&(e==="ready_to_ship"||e==="policy_gate"&&!d)?{answer:"skipped",ringState:"skipped",statusText:"Not needed",attached:!1}:{answer:"none",ringState:"not_run",statusText:"Not run",attached:!1};let o=String(t.status||""),l=Number(t.blockingCount??0),b=Number(t.totalCount??0),p=!!t.stale||e==="stale_evidence"&&i==="dirty_after_verify",a=(g,c,$)=>({answer:g,ringState:c,statusText:$,attached:!0,outOfDate:p});return t.tone==="err"||l>0||o==="FAIL"||o==="oppose"?a("no","blocked",p?"Said no on old code":"Says no"):p?a("old","stale","Out of date"):o==="ESCALATE_HUMAN"?a("ask","notes","Needs your call"):o==="concerns"?a("concerns","notes","Has concerns"):o!=="PASS"&&o!=="PASS_WITH_NOTES"&&o!=="no-objection"?a("none","not_run","No answer yet"):o==="PASS_WITH_NOTES"||b>0?a("notes","notes","Has notes"):a("yes","passed","Says yes")}function ft(n,t){return n==="defect_blocked"?"blocked":n==="ready_to_ship"?"ready":t[0].answer==="none"?"unchecked":n==="stale_evidence"?"stale":"your_turn"}function le(n){return typeof n=="string"?n.replace(/\s+/g," ").trim():""}function Se(n,t){let e=n.find(i=>t.includes(i.answer)&&i.plainSummary);return e?H(pe(e.plainSummary,280)):""}var ut=new Set(["the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","has","use","with","this","that","from","into"]);function De(n){return new Set(String(n||"").toLowerCase().replace(/[^a-z0-9_]+/g," ").split(/\s+/).filter(t=>t.length>=3&&!ut.has(t)))}function ht(n,t){let e=De(n),i=De(t),d=0;for(let s of e)i.has(s)&&(d+=1);return d>=2}function ue(n){let t=String(n.title||"").trim(),e=String(n.detail||"").trim();return n.axis==="critic"&&e&&t.length<=32&&!/\s/.test(t)?e:t||e||"Review issue"}function Oe(n){return[n?.title,n?.detail,n?.evidence].filter(Boolean).join(" ")}function gt(n){let t=le(n.symbol).replace(/[`'"\s]/g,"").replace(/\(.*$/,"");return t&&n.file?`${n.file}#${t}`:null}function mt(n){let t=new Set,e=new Set;for(let i of n){if(!i.symbolKey)continue;let d=`${i.axis}|${i.symbolKey}`;t.has(d)&&e.add(i.symbolKey),t.add(d)}return e}function bt(n,t,e){if(n.items.some(s=>s.axis===t.axis))return n.file&&t.file&&n.file===t.file&&n.line===t.line&&ue(n.items[0]).toLowerCase()===ue(t).toLowerCase();if(!n.file||!t.file||n.file!==t.file)return!1;if(n.symbolKey&&t.symbolKey)return n.symbolKey===t.symbolKey&&!e.has(t.symbolKey);let i=!!(n.ruleRef&&t.ruleRef&&n.ruleRef===t.ruleRef),d=ht(Oe(n.items[0]),Oe(t));return!i&&!d?!1:n.line&&t.line?Math.abs(n.line-t.line)<=5:!n.line&&!t.line}function Ae(n){let t={verifier:0,security:1,critic:2};return[...n].sort((e,i)=>{let d=(i.blocking?1:0)-(e.blocking?1:0);return d!==0?d:(t[e.axis]??9)-(t[i.axis]??9)})}function xt(n){for(let t of Ae(n)){let e=ue(t);if(e)return H(e)}return"Review issue found."}function vt(n){for(let t of Ae(n)){let e=String(t.suggestedFix||"").trim();if(e)return H(e)}return"Fix this issue and run the check again."}function yt(n,t){let e=t.toLowerCase(),i=[];for(let d of[n.detail,n.evidence]){let s=H(d);s&&s.toLowerCase()!==e&&!i.includes(s)&&i.push(s)}return i.length>0?i.join(" "):n.id?`Flagged under ${n.id}.`:"Reported during review."}function Ee(n,t){let e=Ce(n);return{file:n||null,line:t||1,where:e?`${e}${t?`:${t}`:""}`:null,fullWhere:n?`${n}${t?`:${t}`:""}`:null}}function wt(n,t){let e=H(ue(n));return{label:he.find(i=>i.key===n.axis)?.label??null,text:e.toLowerCase()===t.toLowerCase()?yt(n,t):e,uri:n.uri||null,...Ee(n.file,n.line)}}function kt(n,t){let e=Ae(n.items),i=e.find(p=>le(p.plain?.problem)),d=i??e[0],s=i?H(le(i.plain.problem)):xt(n.items),o=[d,...e].map(p=>le(p.plain?.fix)).find(Boolean),l=he.filter(p=>n.items.some(a=>a.axis===p.key)),b=l.map(p=>p.label);return{id:n.items[0]?.id||`P-${t+1}`,title:s,by:b.length===3?"Found by all three reviewers":`Found by ${b.join(" and ")}`,fix:o?H(o):vt(n.items),uri:d.uri||n.uri,...Ee(n.file,d.line||n.line),sources:l.flatMap(p=>n.items.filter(a=>a.axis===p.key)).map(p=>wt(p,s)),sourceIds:n.items.map(p=>p.id).filter(Boolean),reviewers:b,reviewerKeys:l.map(p=>p.key),blocking:n.items.some(p=>!!p.blocking)}}function Ct(n,t){let e=H(n.detail),i=/modified/i.test(e);if(n.id==="review_md"&&!i){let d=t.verifier?.reviewMdViolations??[],s=d.length||Number.parseInt(e,10)||0;return{title:s>0?`The change breaks ${Z(s,"rule")} in REVIEW.md.`:"The change breaks the rules in REVIEW.md.",fix:"Follow the rules, or ask the team to change them in a separate pull request.",tech:d.length>0?d.map(H).join(" "):e,axis:"verifier"}}if(n.id==="review_md"||n.id==="risk_policy")return{title:`The change edits ${n.id==="review_md"?"REVIEW.md":"the risk policy"}, the rules it is judged by.`,fix:"Move that edit to its own pull request so a person can approve it.",tech:e};if(n.id==="test_integrity"){let d=t.assertionSummary??{},s=d.flaggedFiles??[],o=s[0],l=`The change removes too many test checks (${Number(d.removed??0)} removed, ${Number(d.added??0)} added).`,b=s.length===1?"One test file lost too many of its checks.":`${s.length} test files lost too many of their checks.`;return{title:s.length>0?b:l,fix:"Put the removed checks back, or explain why the behavior changed.",tech:e,file:o?.path,line:o?.line,uri:o?.uri}}if(n.id==="intent_scope"){let d=Number(t.intentStrip?.driftedCount??0);return{title:`It changed ${d>0?Z(d,"file"):"files"} outside the plan you set.`,fix:"Take those files out, or update the plan to include them.",tech:e}}return n.id==="trust_boundaries"?{title:"The change crosses a boundary between parts of the code.",fix:"Go through the public entry point instead.",tech:e}:{title:`${n.label} failed.`,fix:"Resolve this check and run the check again.",tech:e}}function St(n){let t=new Map;for(let e of n.guardrails||[])(e.tone==="err"||e.status==="FAIL")&&t.set(e.id,{id:e.id,...Ct(e,n)});n.proveTest?.attached&&n.proveTest.status==="FAILED"&&t.set("prove_test",{id:"prove_test",title:"The tests still pass without this change, so they do not prove it works.",fix:"Write a test that fails without the change and passes with it.",tech:H(n.proveTest.reason||"The prove-test run failed.")});for(let e of n.signals||[]){if(e.tone!=="err"||it.has(e.id))continue;let i=at[e.id]??e.id,d=t.get(i);if(d){e.evidence&&(d.tech=H(e.evidence)),!d.file&&e.file&&Object.assign(d,{file:e.file,line:e.line,uri:e.uri});continue}let s=e.id==="test_regression",o=e.evidence||`The ${e.id.replace(/_/g," ")} check failed`;t.set(i,{id:i,title:s?"A test that used to pass now fails.":H(o),fix:s?"Make that test pass again.":"Resolve this check and run the check again.",tech:H(o),file:e.file,line:e.line,uri:e.uri})}return[...t.values()]}function $t(n,t){let e=(t.reviewSummary?.items||[]).filter(i=>i.blocking);if(n.id==="review_md")return n.axis==="verifier"&&e.some(i=>i.axis==="verifier");if(n.id==="test_integrity"){let i=new Set((t.assertionSummary?.flaggedFiles||[]).map(d=>oe(d.path)));return e.some(d=>d.category==="test_weakening"&&i.has(oe(d.file)))}return!1}function we(n){let t=he.find(i=>i.key===n.axis),e={uri:n.uri||null,...Ee(oe(n.file),n.line)};return{id:n.id,title:n.title,by:t?`Found by ${t.label}`:"Found by automated checks",fix:n.fix,...e,sources:[{label:null,text:n.tech,...e}],sourceIds:[n.id],reviewers:t?[t.label]:[],reviewerKeys:t?[t.key]:[],blocking:!0}}function At(n,{reviewers:t,failedChecks:e,problems:i}){let d=e.filter(o=>!$t(o,n)).map(we),s=o=>[...i,...d].some(l=>l.reviewerKeys.includes(o));for(let o of t)o.answer!=="no"||s(o.key)||d.push(we({id:`${o.key}_says_no`,axis:o.key,title:H(pe(o.plainSummary||o.summary||`${o.label} says no`,160)),fix:"Read what this reviewer wrote in the full report.",tech:H(o.summary||"The report lists no separate findings.")}));if(d.length===0&&!i.some(o=>o.blocking)){let o=n.decision?.why||"A check failed";d.push(we({id:"blocked",title:H(pe(o,160)),fix:"Resolve this check and run the check again.",tech:H(o)}))}return d}function Et(n,{state:t,reviewers:e,failedChecks:i}){let s=(Array.isArray(n.reviewSummary?.items)?n.reviewSummary.items:[]).map(p=>{let a={...p,file:oe(p.file),line:Number.isInteger(p.line)&&p.line>0?p.line:null};return{...a,symbolKey:gt(a)}}),o=mt(s),l=[];for(let p of s){let a=l.find(g=>bt(g,p,o));a?(a.items.push(p),a.line??=p.line,a.uri??=p.uri||null,a.symbolKey??=p.symbolKey):l.push({file:p.file,line:p.line,uri:p.uri||null,ruleRef:p.ruleRef||null,symbolKey:p.symbolKey,items:[p]})}let b=l.map(kt);return t==="blocked"&&b.push(...At(n,{reviewers:e,failedChecks:i,problems:b})),b.sort((p,a)=>p.blocking!==a.blocking?p.blocking?-1:1:p.reviewers.length!==a.reviewers.length?a.reviewers.length-p.reviewers.length:String(p.file||"").localeCompare(String(a.file||""))||(p.line||0)-(a.line||0))}function Rt({lead:n,reviewers:t,touchesGov:e}){let i=t.find(s=>s.answer==="ask"),d=t.find(s=>s.answer==="concerns");return e?`${n?"It also":"This change"} touches the code that limits what agents can do, and only a person can approve that.`:i?`${i.label} wants a person to decide.`:d?`${d.label} has concerns, so a person must decide.`:"Changes with this much risk need a person to approve them."}function _t(n,t){return t.some(e=>e.outOfDate)?"You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong.":n.header?.freshness==="missing_receipts"?"The reviewers answered, but no passing test run is saved for this version.":n.proveTest?.stale?"The code changed after we proved that the tests catch this change, so that proof may be wrong.":"The code changed after the last test run, so the old result may be wrong."}function Tt({summary:n,reviewers:t,problems:e,touchesGov:i}){let d=Se(t,["no"]);if(d)return d;let s=e.filter(p=>p.blocking),o=t.filter(p=>p.answer==="no"),l;if(o.length>0){let p=s.filter(g=>g.reviewerKeys.length>0).length,a=s.length-p;l=`${$e(o.map(g=>g.label))} found ${Z(p,"problem")} that must be fixed first.`,a>0&&(l+=` Automated checks found ${a} more.`)}else l=s.length===1?s[0].title:`${s.length} automated checks stopped it.`;let b=n||(i?"This change decides what agents can do without asking you.":"");return b?`${b} ${l}`:l}function zt(n,{state:t,reviewers:e,problems:i,touchesGov:d}){if(t==="stale")return _t(n,e);let s=H(pe(n.intentStrip?.goal,110));if(t==="unchecked"){let p=e.some(a=>a.answer!=="none"&&a.attached)?"Nobody has checked if it works, so we cannot say if it is safe.":"We cannot say if it is safe until the reviewers look at it.";return[s,p].filter(Boolean).join(" ")}let o=Se(e,["ask"])||Se(e,["yes","notes","concerns"]);if(t==="blocked")return Tt({summary:o,reviewers:e,problems:i,touchesGov:d});if(t==="your_turn"){let p=e.find(g=>g.answer==="ask")?.summary,a=o||H(pe(p,240))||s;return[a,Rt({lead:a,reviewers:e,touchesGov:d})].filter(Boolean).join(" ")}if(o)return o;let l=Number(n.reading?.totalFiles??0),b=l>0?`Nothing in the ${Z(l,"changed file")} needs fixing.`:"Nothing needs fixing.";return[s,b].filter(Boolean).join(" ")}function Bt(n,{state:t,problems:e,touchesGov:i}){let d=n.reading||{},s=Number(d.totalFiles??0),o=new Map;for(let m of e)if(!(t==="blocked"&&!m.blocking))for(let S of new Set(m.sources.map(C=>C.file).filter(Boolean)))o.set(S,(o.get(S)||0)+1);let l=new Set;for(let m of n.signals||[])if(m.id==="new_path"){for(let S of String(m.evidence||"").split(",")){let C=oe(S);C&&l.add(C)}m.file&&l.add(oe(m.file))}let b=new Map;for(let m of d.reviewFirst||[]){let S=oe(m.path);b.set(S,{path:S,name:Ce(S),line:m.line||1,uri:m.uri||null,tier:Number(m.tier??1),signals:Array.isArray(m.signals)?m.signals:[],additions:Number(m.additions??0),deletions:Number(m.deletions??0),isNew:l.has(S)})}for(let m of d.remainingClusters||[])for(let S of m.files||[]){let C=oe(S.path);b.has(C)||b.set(C,{path:C,name:Ce(C),line:S.line||1,uri:S.uri||null,tier:Number(S.tier??0),signals:Array.isArray(S.signals)?S.signals:[],additions:Number(S.additions??0),deletions:Number(S.deletions??0),isNew:l.has(C)})}let p={blocked:(m,S)=>S>0,your_turn:(m,S)=>S>0||m.tier>=3||m.signals.includes("touches_governance"),ready:m=>m.tier>=2}[t],a=[],g=new Set;for(let[m,S]of b.entries()){let C=o.get(m)||0;if(p?.(S,C)){g.add(m);let T=[];C>0&&T.push(Z(C,t==="blocked"?"problem":"note")),t!=="blocked"&&S.tier>=2&&T.push(i&&S.tier>=3?"touches agent limits":"high risk"),S.isNew&&T.push("new file"),a.push({...S,problemCount:C,note:T.join(", ")||"flagged"})}}a.sort((m,S)=>S.problemCount-m.problemCount||S.tier-m.tier||m.path.localeCompare(S.path));let c=[...b.values()].filter(m=>!g.has(m.path)),$;if(s===0)$="No changed files against the base branch.";else if(a.length>0){let m=a.length===1?"this one":`these ${a.length}`,S=t==="your_turn"?"before you approve":"first",C=c.length>0&&t!=="ready"?` No problems were found in the other ${c.length}.`:"";$=`Read ${m} ${S}.${C}`}else t==="ready"?$=s===1?"The changed file is low risk.":`All ${s} changed files are low risk.`:$=`${Z(s,"file")} changed.`;return{totalFiles:s,label:Z(s,"file"),summary:$,priorityFiles:a,otherFiles:c}}function Ft(n,{failedIds:t,missing:e}){let i=[];for(let s of n.guardrails||[])s.tone!=="warn"||t.has(s.id)||(s.id!=="freshness"?i.push(H(`${s.label}: ${s.detail}`)):n.header?.freshness==="missing_receipts"?i.push("No passing test run is saved for this version."):i.push("The last check ran on an older version of the code."));let d=n.proveTest||{};if(t.has("prove_test")||(d.attached&&d.stale?i.push("The proof that the tests catch this change is out of date."):d.attached&&d.status!=="PROVEN"?i.push("We could not tell if the tests catch this change."):!d.attached&&e.includes("prove_test_proven")&&i.push("We have no proof yet that the tests catch this change.")),n.backPressure?.queueFull){let s=Number(n.backPressure.pendingHumanReviews??n.backPressure.maxPendingHumanReviews??0);i.push(`${Z(s,"other change is","other changes are")} already waiting for a person.`)}return i}function Nt(n,{failedChecks:t,missing:e}){let i=new Set(t.map(g=>g.id)),d=Ft(n,{failedIds:i,missing:e}),s=(n.guardrails||[]).filter(g=>g.tone==="ok"&&!i.has(g.id)).map(g=>Pe[g.id]||lt(g.label));n.proveTest?.attached&&n.proveTest.status==="PROVEN"&&!n.proveTest.stale&&s.push(Pe.prove_test);let o=[...t.map(g=>g.title),...d],l;t.length>0?l=`${ke(t.length,!0)} ${t.length===1?"check":"checks"} failed. ${o.join(" ")}`:o.length>0?l=o.join(" "):s.length>0?l=`All ${s.length} automated checks passed.`:l="No automated checks recorded yet.";let b="";s.length>0&&(b=`${o.length>0?`The other ${s.length} passed`:"Checked"}: ${$e(s)}.`);let p=Array.isArray(n.verifier?.dropped)?n.verifier.dropped:[],a=n.trustSummary?.autoMergeReason?H(n.trustSummary.autoMergeReason):null;return{lead:l,sub:b,open:d,dropped:p,trustLine:a}}function Mt(n){let t=n.filter(s=>s.attached&&s.answer!=="none");if(t.length===0)return"No reviewers have checked this change yet.";let e=`${ke(t.length,!0)} ${t.length===1?"reviewer":"reviewers"}`,i=t.filter(s=>s.outOfDate).length;if(i===t.length)return`${e} checked an older version.`;let d=t.length===1?`${e} checked it.`:`${e} checked it, each on their own.`;return i>0?`${d} ${ke(i,!0)} of them saw an older version.`:d}function Lt(n,{outOfTries:t,maxReviewRounds:e}){let i=Object.entries(dt).filter(([p])=>n.some(a=>a.reviewerKeys.includes(p))).map(([,p])=>p),d=i.length>0?` from ${$e(i)}`:"",s=p=>String(p).replace(/[^\w.:-]/g,"").slice(0,48),o=n.map((p,a)=>`${a+1}) ${p.sourceIds.map(s).join(" = ")}${p.reviewerKeys.length===0?" check":""}`).join("; "),l=/\bSM-\d/.test(o)?" SM-n is the nth smell in critique.json.":"",b=t?` I approve one more fix round after the ${e}-round limit.`:"";return`/astack-mode Fix ${Z(n.length,"blocking problem")}${d}, then re-verify on HEAD: ${o}.${l}${b}`}function It({reviewers:n,blockingProblems:t,reviewRound:e,maxReviewRounds:i}){let d=t.length,s=e>=i,o=n.find(b=>b.answer==="ask"),l=e>0?`Review try ${e} of ${i}.`:"";return s?l=`The agents used all ${i} tries, so they need your OK.`:o?l=`${o.label} wants a person to decide.`:n.some(b=>b.answer==="no"&&b.outOfDate)&&(l="Some answers are about older code, so a new check may clear them."),{lead:`Fix ${Z(d,"problem")}, then check again.`,sub:l,workingLead:`Fixing ${Z(d,"problem")} now.`,workingSub:"This card updates after the next check.",primary:{id:"fix_all",label:d===1?"Fix this problem":`Fix all ${d}`,prompt:Lt(t,{outOfTries:s,maxReviewRounds:i})},secondary:{id:"toggle_problems",labelClosed:d===1?"See the problem":"See the problems",labelOpen:d===1?"Hide the problem":"Hide the problems"}}}function Pt({state:n,problems:t}){return{lead:"Run the check on your latest code.",sub:n==="stale"?"The old answers stay in the full report.":"",workingLead:"Checking your latest code now.",workingSub:"This card updates when the reviewers finish.",primary:{id:"check_again",label:n==="stale"?"Check again":"Start the check"},secondary:t.length>0?{id:"toggle_problems",labelClosed:"See the old notes",labelOpen:"Hide the old notes"}:null}}function Dt({files:n,checks:t,noteCount:e,absent:i,touchesGov:d}){let s=n.priorityFiles.length,o="";i?o=`${i.label} has not checked it yet.`:t.open.length>0?o=t.open[0]:e>0?o=`The reviewers left ${Z(e,"note")}.`:d&&s===1?o="It is the one that touches those limits.":d&&s>1&&(o=`These are the ${s} that touch those limits.`);let l="the changes",b={id:"full_report",label:"Full report"};return s>0?(l=Z(s,"file"),b={id:"read_files",label:s===1?"Read the file":`Read the ${s} files`}):e>0&&(l=Z(e,"note"),b={id:"read_notes",label:e===1?"Read the note":`Read the ${e} notes`}),{lead:`Read ${l}, then approve.`,sub:o,workingLead:"Waiting for your approval.",workingSub:"",primary:b,secondary:{id:"approve",label:"Approve"}}}function Ot({noteCount:n}){return{lead:n>0?"Nothing you must fix.":"Nothing to fix.",sub:"Open the pull request when you are ready.",workingLead:"Ready to open.",workingSub:"",primary:{id:"open_pr",label:"Open the pull request"},secondary:null}}function je(n,{snapshotBadge:t=null}={}){let e=n?.viewModel,i=e.decision?.mode||"policy_gate",d=Array.isArray(e.signals)?e.signals:[],s=!!(e.trustSummary?.category==="governance"||d.some(A=>A.id==="touches_governance")),o=!!(s||e.security?.attached||d.some(A=>A.id==="security_failed"||A.id==="bundled_sidecar_permissions")),l=Array.isArray(e.missingMitigations)?e.missingMitigations:[],b={verifier:e.verifier?{attached:!!e.verifier.attached,status:e.verifier.verdict||(e.verifier.attached?"PENDING":"NOT RUN"),tone:e.verifier.verdictTone||"neutral",stale:!!e.verifier.stale,blockingCount:Number(e.verifier.counts?.important??0),totalCount:Number(e.verifier.counts?.all??0)}:{},critic:e.critic?{attached:!!e.critic.attached,status:e.critic.position||(e.critic.attached?"PENDING":"NOT RUN"),tone:e.critic.tone||"neutral",stale:!!e.critic.stale,blockingCount:e.critic.position==="oppose"?1:0,totalCount:Array.isArray(e.critic.smells)?e.critic.smells.length:0}:{},security:e.security?{attached:!!e.security.attached,status:e.security.verdict||(e.security.attached?"PENDING":"OPTIONAL"),tone:e.security.tone||"neutral",stale:!!e.security.stale,blockingCount:Number(e.security.importantCount??0),totalCount:Number(e.security.counts?.all??0)}:{}},p=he.map(A=>{let O=e.reviewSummary?.axes?.[A.key]||b[A.key]||{};return{key:A.key,label:A.label,ringIndex:A.ringIndex,...ct(A,O,{mode:i,freshness:e.header?.freshness,hasGovOrSecTrigger:o,missing:l}),plainSummary:le(O.plainSummary),summary:le(O.summary)}}),a=ft(i,p),g=St(e),c=Et(e,{state:a,reviewers:p,failedChecks:g});for(let A of p)A.matchingProblems=c.filter(O=>O.reviewerKeys.includes(A.key)).length,A.clickable=A.matchingProblems>0;let $=Bt(e,{state:a,problems:c,touchesGov:s}),m=Nt(e,{failedChecks:g,missing:l}),S=e.intentStrip?.rollbackPlan||e.actions?.rollbackCommand||"git revert HEAD",C=c.filter(A=>A.blocking),T=C.length>0?C.length:c.length,L=c.length-C.length,z=Number(e.header?.reviewRound??0),q=Number(e.header?.maxReviewRounds??3),K=String(e.header?.roundState||""),P=p.find(A=>A.answer==="none"&&l.includes(`${A.key}_cleared`)),X=ot[a],E;a==="blocked"?E=It({reviewers:p,blockingProblems:C,reviewRound:z,maxReviewRounds:q}):a==="your_turn"?((P||p.some(A=>A.answer==="ask"||A.answer==="concerns"))&&(X="Your turn to decide"),E=Dt({files:$,checks:m,noteCount:L,absent:P,touchesGov:s})):a==="ready"?E=Ot({noteCount:L}):(a==="unchecked"&&p.some(A=>A.attached&&A.answer!=="none")&&(X="Not fully checked yet"),E=Pt({state:a,problems:c}));let F=e.header||{},M=e.decision||{},j=[{label:"Risk tier",value:`Tier ${F.riskTier??1} (${F.riskLabel||"medium"})`},{label:"Risk score",value:`${Number(M.inherentScore??0).toFixed(2)} -> ${Number(M.residualScore??0).toFixed(2)} (${M.residual||"medium"})`},{label:"Freshness",value:`${F.freshness||"unknown"} (${F.shortHead||"none"})`},{label:"Review round",value:`${z}/${q} (${K||"open"})`}];e.trustSummary?.line&&j.push({label:"Trust",value:e.trustSummary.line});let N=`PR Dossier: ${M.badge||i} (${X}), Tier ${F.riskTier??1} (${F.riskLabel||"medium"}), freshness=${F.freshness||"unknown"}, inherent=${Number(M.inherentScore??0).toFixed(2)}, residual=${Number(M.residualScore??0).toFixed(2)}, problems=${c.length}, round=${z}/${q}.`;return{mode:i,state:a,headline:X,subtitle:pt(e,t),whyText:zt(e,{state:a,reviewers:p,problems:c,touchesGov:s}),howLead:Mt(p),reviewers:p,problems:c,problemActionCount:T,noteCount:L,whatNext:E,footer:{files:$,checks:m,undo:S,undoLead:/^(?:git|gh)\s/.test(S)?"Run this to take the change back out.":"How to take the change back out.",fullReport:{canOpenFile:!!(e.actions?.canOpenPrReview&&e.actions?.prReviewUri),prReviewUri:e.actions?.prReviewUri||null,metrics:j,attachSummaryText:N}}}}function He(n,t){return n==="blocked"?"var(--pd-err)":n==="stale"||n==="notes"?"var(--pd-warn)":n==="passed"?t==="ready_to_ship"?"var(--pd-ok)":"var(--pd-ring-pass)":n==="skipped"?"var(--pd-ring-skip)":"var(--pd-ring-muted)"}function We(n,{working:t=!1,animateDraw:e=!0}={}){let{mode:i,state:d,reviewers:s}=n,o=s.some(c=>c.ringState==="blocked"),l=s.every(c=>c.ringState==="blocked"),b=s.every(c=>c.ringState==="stale"),p=s.every(c=>!c.attached),a;t?a="Checking the code now":l?a="Three open rings: all three reviewers said no":b?a="Three dashed rings: every review is out of date":i==="ready_to_ship"?a="Closed green rings with a filled center: safe to merge":d==="unchecked"&&p?a="Three grey rings: nobody has checked this change yet":d==="your_turn"&&s.every(c=>c.answer==="yes"||c.answer==="skipped")?a="Closed rings with an open center: waiting for your approval":a=`Reviewer rings: ${s.map(c=>`${c.label} ${c.statusText}`).join(", ")}`;let g=te("svg",{class:"pd-hero-rings",width:104,height:104,viewBox:"0 0 104 104",fill:"none","stroke-width":6,role:"img","aria-label":a});return rt.forEach((c,$)=>{let S=s[$]?.ringState||"not_run",C={cx:52,cy:52,r:c.r,stroke:t?"var(--pd-err)":He(S,i)};t||S==="blocked"?(C["stroke-dasharray"]=c.openDash,C["stroke-linecap"]="round",(t||e)&&(C.class=t?c.turnCls:c.drawCls),C.style=`transform-origin: 52px 52px; transform: rotate(${c.rot}deg)`):S==="stale"&&(C["stroke-dasharray"]=c.staleDash,C["stroke-linecap"]="butt"),g.appendChild(te("circle",C))}),!t&&i==="ready_to_ship"?g.appendChild(te("circle",{cx:52,cy:52,r:7,fill:"var(--pd-ok)",stroke:"none"})):!t&&d==="your_turn"?g.appendChild(te("circle",{cx:52,cy:52,r:6,stroke:"var(--pd-warn)","stroke-width":4,fill:"none"})):!t&&i==="defect_blocked"&&!o?g.appendChild(te("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-err)","stroke-width":4.5,"stroke-dasharray":"32 12","stroke-linecap":"round",fill:"none",style:"transform-origin: 52px 52px; transform: rotate(-35deg)"})):!t&&d==="unchecked"&&p&&g.appendChild(te("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-warn)","stroke-width":4,"stroke-dasharray":"6 4",fill:"none"})),g}function Re(n,t,e){let i=te("svg",{class:"pd-mini-ring",width:28,height:28,viewBox:"0 0 28 28",fill:"none","stroke-width":2.4,"aria-hidden":"true"});return nt.forEach((d,s)=>{let o=s===n,l={cx:14,cy:14,r:d.r,stroke:o?He(t,e):"var(--pd-ring-muted)"};o&&t==="blocked"?(l["stroke-dasharray"]=d.openDash,l["stroke-linecap"]="round",l.transform=`rotate(${d.rot} 14 14)`):o&&t==="stale"&&(l["stroke-dasharray"]=d.staleDash,l["stroke-linecap"]="butt"),i.appendChild(te("circle",l))}),i}function Ke(n=!1){let t=te("svg",{class:n?"pd-chev pd-chev-open":"pd-chev",width:16,height:16,viewBox:"0 0 16 16",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});return t.appendChild(te("path",{d:"M6 3.5 10.5 8 6 12.5"})),t}var qe=new WeakMap,jt=new Set(["verifier","critic","security"]);function _e(n){if(typeof n!="string"||!n.trim())return!1;try{let t=new URL(n);return t.protocol==="file:"&&(t.hostname===""||t.hostname==="localhost")}catch{return!1}}function W(n,t,e){let i=r("button",n,t);return i.type="button",typeof e=="function"&&i.addEventListener("click",e),i}function Ve(n){typeof n?.scrollIntoView=="function"&&n.scrollIntoView({behavior:"smooth",block:"nearest"})}function Ge(n,t,e){let i=typeof n?.querySelectorAll=="function"?n.querySelectorAll("button"):[];for(let d of i)if(d?.getAttribute?.(t)===e&&typeof d.focus=="function"){d.focus();return}}function fe(n,t,e={},{snapshotBadge:i=null}={}){let d=n||(typeof document<"u"?document.getElementById("app"):null);if(!d)return;if(!t?.evidence){ne("AStack PR Dossier","Could not compile PR dossier.",d);return}if(!t?.viewModel){ne("AStack PR Dossier","Dossier view model unavailable. Re-run /pre-pr.",d);return}let s=e?.stateKey||d,o=qe.get(s);o||(o={panel:null,pick:-1,who:null,working:!1,copiedKey:null,showAllFiles:!1,showDropped:!1,appliedInitialAxis:null,animatedHero:!1,lastDataStamp:null,keyCleanup:null},qe.set(s,o));let l=je(t,{snapshotBadge:i}),b=`${t?.viewModel?.header?.shortHead||""}:${l.mode}:${l.problems.length}:${e?.mode||""}:${i?.label||""}`;o.lastDataStamp!==null&&o.lastDataStamp!==b&&(o.working=!1,o.pick=-1,o.panel=null,o.who=null),o.lastDataStamp=b;let p=!e?.readOnly&&!i&&e?.mode!=="static",a=!i&&e?.mode!=="static";e?.initialAxis&&e.initialAxis!==o.appliedInitialAxis&&(o.appliedInitialAxis=e.initialAxis,jt.has(e.initialAxis)&&(o.panel="problems",o.who=e.initialAxis,o.pick=-1)),typeof o.keyCleanup=="function"&&(o.keyCleanup(),o.keyCleanup=null);let g=f=>e?.setStatus?e.setStatus(f):V(f,d),c=()=>fe(d,t,e,{snapshotBadge:i}),$=e?.hostCaps||{},m=null,S=f=>{let v=o.panel===f?null:f;o.panel=v,o.who=null,o.pick=-1,o.copiedKey=null,m=v,c()},C=f=>{o.panel==="problems"&&o.who===f&&!o.working?o.who=null:(o.panel="problems",o.who=f,o.working=!1,m="problems"),o.pick=-1,o.copiedKey=null,c()},T=async(f,v,k)=>{let u=await Le(f,{actions:e,setStatus:g,label:v,manualOnly:!0});if(u?.mode==="sent"&&u?.ok){o.working=!0,o.panel=null,o.who=null,o.pick=-1,o.copiedKey=null,c();return}o.copiedKey=k,c()},L=(f,v,k,u)=>{if(a&&_e(f)&&typeof e?.openFile=="function"){e.openFile(f,v,k||1);return}Q(`${v}:${k||1}`,"file path",g),u&&(o.copiedKey=u,c())},z=r("section","pd-card");z.setAttribute("aria-label","AStack PR dossier");let q=r("div","pd-row pd-header");q.appendChild(We(l,{working:o.working,animateDraw:!o.animatedHero})),o.animatedHero=!0;let K=r("div","pd-title-wrap");K.appendChild(r("h1","pd-title",l.headline));let P=r("div","pd-subtitle");if(P.appendChild(r("span","",l.subtitle.prefix)),l.subtitle.detail&&P.appendChild(r("span",l.subtitle.mono?"pd-sub-mono":"pd-sub-text",l.subtitle.detail)),l.subtitle.snapshotBadge?.label){let f=de(l.subtitle.snapshotBadge.tone);P.appendChild(r("span",`pd-snapshot-pill ${f}`.trim(),l.subtitle.snapshotBadge.label))}K.appendChild(P),q.appendChild(K),z.appendChild(q);let X=r("div","pd-row");X.appendChild(r("h2","pd-label pd-label-why","Why")),X.appendChild(r("p","pd-lead",l.whyText)),z.appendChild(X);let E=r("div","pd-row");E.appendChild(r("h2","pd-label","How we know"));let F=r("div","pd-how-body");F.appendChild(r("p","pd-how-lead",l.howLead));let M=r("div","pd-reviewers");for(let f of l.reviewers){let v=o.panel==="problems"&&o.who===f.key&&!o.working,k=r("span","pd-rev-text");if(k.appendChild(r("span","pd-rev-name",f.label)),k.appendChild(r("span","pd-rev-status",f.statusText)),f.clickable){let u=W(`pd-soft pd-rev-btn${v?" is-active":""}`,null,()=>C(f.key));u.setAttribute("data-pd-reviewer",f.key),u.setAttribute("aria-pressed",String(v)),u.setAttribute("aria-label",`${f.label} ${f.statusText.toLowerCase()}. Show what it found`),u.appendChild(Re(f.ringIndex,f.ringState,l.mode)),u.appendChild(k),M.appendChild(u)}else{let u=r("div","pd-rev-cell");u.setAttribute("data-pd-reviewer",f.key),u.appendChild(Re(f.ringIndex,f.ringState,l.mode)),u.appendChild(k),M.appendChild(u)}}F.appendChild(M),E.appendChild(F),z.appendChild(E);let j=r("div","pd-row");j.appendChild(r("h2","pd-label pd-label-next","What next"));let N=r("div","pd-next-body");if(o.working){let f=r("div","pd-next-copy");f.setAttribute("role","status"),f.appendChild(r("p","pd-next-lead",l.whatNext.workingLead)),l.whatNext.workingSub&&f.appendChild(r("p","pd-next-sub",l.whatNext.workingSub)),N.appendChild(f);let v=r("div","pd-btn-row"),k=W("pd-soft pd-btn","Stop",()=>{o.working=!1,c()});v.appendChild(k),N.appendChild(v)}else{let f=r("div","pd-next-copy");f.appendChild(r("p","pd-next-lead",l.whatNext.lead)),l.whatNext.sub&&f.appendChild(r("p","pd-next-sub",l.whatNext.sub)),N.appendChild(f);let v=r("div","pd-btn-row"),k=l.whatNext.primary,u=k.id==="fix_all"||k.id==="check_again"||k.id==="open_pr";if(p||!u){let x=k.label;k.id==="fix_all"&&o.copiedKey==="fix"?x="Fix prompt copied":k.id==="check_again"&&o.copiedKey==="check"?x="Check prompt copied":k.id==="open_pr"&&o.copiedKey==="open_pr"&&(x="Prompt copied");let B=W("pd-go pd-btn",x,()=>{if(k.id==="fix_all")T(k.prompt||"/astack-mode Fix the verified blocking findings and re-verify on HEAD.","/astack-mode fix prompt","fix");else if(k.id==="check_again")T("/pre-pr Re-compile PR dossier and verify HEAD.","/pre-pr","check");else if(k.id==="read_files"){let D=l.footer.files.priorityFiles;a&&D.length===1&&_e(D[0].uri)&&typeof e?.openFile=="function"?e.openFile(D[0].uri,D[0].path,D[0].line||1):(o.panel="files",o.who=null,o.pick=-1,m="files",c())}else k.id==="read_notes"?S("problems"):k.id==="full_report"?S("report"):k.id==="open_pr"&&T("/astack-mode Open the pull request for this verified branch.","open PR prompt","open_pr")});B.setAttribute("data-pd-action",k.id),v.appendChild(B)}let w=l.whatNext.secondary;if(w){if(w.id==="toggle_problems"){let x=o.panel==="problems",B=W("pd-soft pd-btn pd-btn-outline",x?w.labelOpen:w.labelClosed,()=>S("problems"));B.setAttribute("data-pd-panel-trigger","problems"),B.setAttribute("aria-expanded",String(x)),v.appendChild(B)}else if(w.id==="approve"&&p){let x=o.copiedKey==="approve"?"Approval copied":w.label,B=W("pd-soft pd-btn pd-btn-outline",x,()=>{T("Approved after reviewing the PR dossier. Ready to merge or open the pull request.","PR approval","approve")});B.setAttribute("data-pd-action","approve"),v.appendChild(B)}}v.children.length>0&&N.appendChild(v)}j.appendChild(N),z.appendChild(j);let A=null;if(o.panel==="problems"&&!o.working){let f=r("div","pd-problems");f.setAttribute("data-pd-panel","problems"),A=f;let v=l.problems.filter(k=>!o.who||k.reviewerKeys.includes(o.who));if(o.who){let k=l.reviewers.find(D=>D.key===o.who)?.label||o.who,u=v.filter(D=>D.blocking).length,w=v.length-u,x=r("div","pd-filter-bar");x.appendChild(r("p","pd-filter-text",u>0?`${k} found ${u} of the ${l.problemActionCount}`:`${k} left ${w} ${w===1?"note":"notes"}`));let B=W("pd-quiet pd-inline-btn","Show all",()=>{o.who=null,o.pick=-1,c()});B.setAttribute("data-pd-action","clear_filter"),x.appendChild(B),f.appendChild(x)}if(v.length===0)f.appendChild(r("p","pd-empty","No matching problems in this view."));else{let k=v.some(u=>u.blocking);l.problems.forEach((u,w)=>{if(o.who&&!u.reviewerKeys.includes(o.who))return;k&&!u.blocking&&(k=!1,f.appendChild(r("p","pd-prob-split","Smaller notes. These do not block the merge.")));let x=o.pick===w,B=r("div","pd-prob-item"),D=W("pd-soft pd-prob-btn",null,()=>{o.pick=o.pick===w?-1:w,o.copiedKey=null,c()});D.setAttribute("data-pd-prob-idx",String(w)),D.setAttribute("aria-expanded",String(x));let J=r("span","pd-prob-head");if(J.appendChild(r("span","pd-prob-title",u.title)),J.appendChild(r("span","pd-prob-by",u.by)),D.appendChild(J),D.appendChild(Ke(x)),B.appendChild(D),x){let ie=r("div","pd-prob-detail");ie.appendChild(r("span","pd-detail-key","The fix")),ie.appendChild(r("span","pd-detail-val",u.fix)),ie.appendChild(r("span","pd-detail-key","In the code"));let ae=r("span","pd-detail-code-col");u.sources.forEach((U,ce)=>{let re=r("span","pd-source");if(U.label&&u.sources.length>1&&re.appendChild(r("span","pd-source-name",U.label)),re.appendChild(r("span","pd-detail-tech",U.text)),U.where){let Y=`p:${u.id}:${ce}`,me=o.copiedKey===Y?"Path copied":U.where,Te=W("pd-quiet pd-where-btn",me,()=>{L(U.uri,U.file,U.line,Y)});Te.title=U.fullWhere||U.where,re.appendChild(Te)}ae.appendChild(re)}),ie.appendChild(ae),B.appendChild(ie)}f.appendChild(B)})}z.appendChild(f)}let O=r("footer","pd-footer"),G=r("nav","pd-nav");G.setAttribute("aria-label","More about this change");let I=W(`pd-quiet pd-nav-btn${o.panel==="files"?" is-active":""}`,l.footer.files.label,()=>S("files"));I.setAttribute("data-pd-panel-trigger","files"),I.setAttribute("aria-expanded",String(o.panel==="files"));let h=W(`pd-quiet pd-nav-btn${o.panel==="checks"?" is-active":""}`,"Checks",()=>S("checks"));h.setAttribute("data-pd-panel-trigger","checks"),h.setAttribute("aria-expanded",String(o.panel==="checks"));let y=W(`pd-quiet pd-nav-btn${o.panel==="undo"?" is-active":""}`,"Undo",()=>S("undo"));y.setAttribute("data-pd-panel-trigger","undo"),y.setAttribute("aria-expanded",String(o.panel==="undo"));let R=W(`pd-quiet pd-nav-btn pd-nav-right${o.panel==="report"?" is-active":""}`,"Full report",()=>S("report"));R.setAttribute("data-pd-panel-trigger","report"),R.setAttribute("aria-expanded",String(o.panel==="report")),G.append(I,h,y,R),O.appendChild(G);let _=null;if(o.panel==="files"){let f=r("div","pd-drawer");f.setAttribute("data-pd-panel","files"),_=f,f.appendChild(r("p","pd-drawer-lead",l.footer.files.summary));let{priorityFiles:v,otherFiles:k}=l.footer.files;if(v.length>0){let u=r("div","pd-file-list");for(let w of v){let x=r("div","pd-file-row"),B=W("pd-quiet pd-file-btn",w.name,()=>{L(w.uri,w.path,w.line,`f:${w.path}`)});B.title=w.path,x.appendChild(B),x.appendChild(r("span","pd-file-note",w.note)),u.appendChild(x)}f.appendChild(u)}if(k.length>0){if(v.length===0||o.showAllFiles){let u=r("div","pd-file-list");for(let w of k){let x=r("div","pd-file-row"),B=W("pd-quiet pd-file-btn",w.name,()=>{L(w.uri,w.path,w.line,`f:${w.path}`)});B.title=w.path,x.appendChild(B),x.appendChild(r("span","pd-file-note",`+${w.additions}/-${w.deletions}`)),u.appendChild(x)}f.appendChild(u)}if(v.length>0){let u=W("pd-quiet pd-inline-btn",o.showAllFiles?`Hide other ${k.length} clean files`:`Show other ${k.length} clean files`,()=>{o.showAllFiles=!o.showAllFiles,c()});f.appendChild(u)}}O.appendChild(f)}else if(o.panel==="checks"){let f=r("div","pd-drawer");if(f.setAttribute("data-pd-panel","checks"),_=f,f.appendChild(r("p","pd-drawer-lead",l.footer.checks.lead)),l.footer.checks.sub&&f.appendChild(r("p","pd-drawer-sub",l.footer.checks.sub)),l.footer.checks.trustLine&&f.appendChild(r("p","pd-drawer-sub",l.footer.checks.trustLine)),l.footer.checks.dropped.length>0){let v=W("pd-quiet pd-inline-btn",o.showDropped?`Hide ruled-out claims (${l.footer.checks.dropped.length})`:`Checked and ruled out (${l.footer.checks.dropped.length})`,()=>{o.showDropped=!o.showDropped,c()});if(v.setAttribute("aria-expanded",String(o.showDropped)),f.appendChild(v),o.showDropped){let k=r("ul","pd-dropped-list");for(let u of l.footer.checks.dropped){let w=r("li");w.append(r("strong","",u.claim),document.createTextNode(`: ${u.reason}`)),k.appendChild(w)}f.appendChild(k)}}O.appendChild(f)}else if(o.panel==="undo"){let f=r("div","pd-drawer");f.setAttribute("data-pd-panel","undo"),_=f,f.appendChild(r("p","pd-drawer-lead",l.footer.undoLead));let v=r("div","pd-undo-box");v.appendChild(r("code","pd-undo-code",l.footer.undo));let k=W("pd-quiet pd-undo-copy",o.copiedKey==="undo"?"Copied":"Copy",()=>{Q(l.footer.undo,"undo command",g),o.copiedKey="undo",c()});v.appendChild(k),f.appendChild(v),O.appendChild(f)}else if(o.panel==="report"){let f=r("div","pd-drawer");f.setAttribute("data-pd-panel","report"),_=f;let v=r("div","pd-report-grid");for(let u of l.footer.fullReport.metrics)v.appendChild(r("span","pd-detail-key",u.label)),v.appendChild(r("span","pd-report-val",u.value));f.appendChild(v);let k=r("div","pd-btn-row");if(a&&l.footer.fullReport.canOpenFile&&_e(l.footer.fullReport.prReviewUri)&&typeof e?.openFile=="function"){let u=W("pd-soft pd-btn pd-btn-outline pd-btn-sm","Open pr-review.md",()=>e.openFile(l.footer.fullReport.prReviewUri,"pr-review.md"));u.setAttribute("data-pd-action","open_pr_review"),k.appendChild(u)}if(p&&$?.updateModelContext&&typeof e?.updateModelContext=="function"){let u=W("pd-soft pd-btn pd-btn-outline pd-btn-sm",o.copiedKey==="ctx"?"Summary attached":"Attach summary to chat",async()=>{try{await e.updateModelContext(l.footer.fullReport.attachSummaryText),o.copiedKey="ctx",g("Attached dossier summary to your next message."),c()}catch(w){g(`Could not attach context: ${w.message}`)}});u.setAttribute("data-pd-action","attach_summary"),k.appendChild(u)}k.children.length>0&&f.appendChild(k),O.appendChild(f)}if(z.appendChild(O),!e?.nested){let f=r("div","pd-status");f.id="status-line",f.setAttribute("role","status"),f.setAttribute("aria-live","polite"),z.appendChild(f)}if(typeof d.addEventListener=="function"&&typeof d.removeEventListener=="function"){let f=v=>{if(v.key==="Escape"){if(o.panel==="problems"&&o.pick>=0){v.preventDefault(),v.stopPropagation();let k=o.pick;o.pick=-1,c(),Ge(d,"data-pd-prob-idx",String(k))}else if(o.panel){v.preventDefault(),v.stopPropagation();let k=o.panel;o.panel=null,o.who=null,o.pick=-1,c(),Ge(d,"data-pd-panel-trigger",k)}}};d.addEventListener("keydown",f),o.keyCleanup=()=>d.removeEventListener("keydown",f)}d.replaceChildren(z),m==="problems"&&A?Ve(A):m&&_&&Ve(_)}function Ue(n,t={},e={}){let i=n||document.getElementById("app");if(!i)return;if(!t||!t.scope){ne("AStack Trust Status","Trust diagnostics unavailable.",i);return}let d=t.scope,s=t.trust,o=t.calibration,l=r("div","shell"),b=r("div","hdr");b.appendChild(r("h2","title","AStack Trust & Pipeline Status"));let p=r("div","badges"),a=d.kind==="enrolled_repo"?"ok":d.kind==="git_unregistered"?"warn":"";if(p.appendChild(r("span",`pill ${a}`.trim(),d.kind)),t.freshness&&p.appendChild(r("span",`pill ${t.freshness==="fresh"?"ok":"warn"}`,`Freshness: ${t.freshness}`)),p.appendChild(r("span","pill",`${t.receiptCount??0} receipt(s)`)),b.appendChild(p),l.appendChild(b),d.kind==="non_repo"){let g=r("div","card");g.appendChild(r("p","empty","Non-git workspace: AStack Earned Trust and receipt gates are inactive.")),l.appendChild(g)}else{let g=r("div","card");if(g.appendChild(r("h3","card-title","Repository Trust Summary")),s?(g.appendChild(r("div","row",`Repo ID: ${d.repoId||"unknown"}`)),g.appendChild(r("div","row",`Auto Mode: ${s.beastOn?"ON":"OFF"} \xB7 Promotion: ${s.promotionMode||"manual"}`)),g.appendChild(r("div","row",`Chain Valid: ${s.chainValid?"valid":"BROKEN"}${s.frozen?" (FROZEN at L0)":""}`))):g.appendChild(r("div","row muted",`Git repository (${d.repoId||"unregistered"}) \xB7 Policy present: ${t.policyPresent?"yes":"no"}`)),l.appendChild(g),o?.byCategory&&Object.keys(o.byCategory).length>0){let c=r("div","card");c.appendChild(r("h3","card-title","Category Trust Matrix"));let $=r("table","matrix-table"),m=document.createElement("thead"),S=document.createElement("tr");for(let T of["Category","Level","Ceiling","EMA","Brier","Clean/Edit/Revert"])S.appendChild(r("th","",T));m.appendChild(S),$.appendChild(m);let C=document.createElement("tbody");for(let[T,L]of Object.entries(o.byCategory)){let z=document.createElement("tr");z.appendChild(r("td","mono",T)),z.appendChild(r("td","",`L${L.level}`)),z.appendChild(r("td","",`L${L.ceiling}`)),z.appendChild(r("td","num",Number(L.score??0).toFixed(2))),z.appendChild(r("td","num",Number(L.brier??0).toFixed(3))),z.appendChild(r("td","num",`${L.clean??0}/${L.edited??0}/${L.reverted??0}`)),C.appendChild(z)}$.appendChild(C),c.appendChild($),l.appendChild(c)}}if(!e?.nested){let g=r("div","status-line");g.id="status-line",l.appendChild(g)}i.replaceChildren(l)}var Qe=[{id:"rail",label:"Rail & Intent"},{id:"commands",label:"Commands"},{id:"findings",label:"PR Findings"},{id:"topology",label:"Boundaries Topology"},{id:"doctor",label:"Doctor & Trust"}],Ht=new Set(Qe.map(n=>n.id));function Wt(n,t){if(!t)return!1;let e=n.toLowerCase(),i=String(t).trim().toLowerCase();if(!i)return!1;if(e===i)return!0;let d=i.match(/^([1-6])\b/);return d?e.startsWith(`${d[1]}.`):i==="plan"||i.includes("investigate")||i.includes("understand")?e.startsWith("2."):i==="build"?e.startsWith("3."):i==="review"||i==="pre-pr"?e.startsWith("5."):i==="ship"||i.includes("merge")?e.startsWith("6."):e.includes(i)}var Kt=["1. Understand & Align","2. Implementation Plan","3. Build & Guard","4. Clean & Harden","5. Live Proof & AI Review","6. Visual PR Review & Merge"],Ye=new WeakMap;function ge(n,t={},e={}){let i=n||document.getElementById("app");if(!i)return;let d=a=>e?.setStatus?e.setStatus(a):V(a,i),s=e?.hostCaps||{},o=Ye.get(i);o||(o={activeTab:"rail",lastRequestedTab:null,visibilityHandler:null},Ye.set(i,o)),typeof t?.tab=="string"&&Ht.has(t.tab)&&t.tab!==o.lastRequestedTab&&(o.activeTab=t.tab,o.lastRequestedTab=t.tab);let l=()=>({...t?.workspaceDir?{cwd:t.workspaceDir}:{},...t?.artifactDir?{artifactDir:t.artifactDir}:{},...t?.conversationId?{conversationId:t.conversationId}:{},...t?.stage?{stage:t.stage}:{}});typeof document<"u"&&(o.visibilityHandler&&(document.removeEventListener("visibilitychange",o.visibilityHandler),o.visibilityHandler=null),typeof e?.callTool=="function"&&e?.mode!=="static"&&e?.mode!=="sidecar"&&(o.visibilityHandler=()=>{if(document.visibilityState==="visible"){let a=document.activeElement;if(a&&typeof i.contains=="function"&&i.contains(a)&&["INPUT","TEXTAREA","SELECT"].includes(a.tagName))return;e.callTool("get_workbench_state",l()).then(c=>{c?.structuredContent&&ge(i,c.structuredContent,e)}).catch(()=>{})}},document.addEventListener("visibilitychange",o.visibilityHandler)));let b=async()=>{if(typeof e?.callTool=="function"){d("Refreshing Workbench state...");try{let a=await e.callTool("get_workbench_state",l());a?.structuredContent&&(ge(i,a.structuredContent,e),d("Workbench refreshed."))}catch(a){d(`Workbench refresh failed: ${a.message}`)}}},p=()=>{let a=r("div","shell");if(e?.embedHeader!==!1){let C=r("div","hdr");C.appendChild(r("h2","title","AStack Workbench"));let T=r("div","badges");if(t?.stage&&T.appendChild(r("span","pill ok",String(t.stage))),typeof t?.latencyMs=="number"&&T.appendChild(r("span","pill",`${t.latencyMs.toFixed(1)} ms (${t.cacheHit?"warm":"cold"})`)),typeof e?.callTool=="function"){let L=r("button","btn btn-sm","Refresh");L.type="button",L.addEventListener("click",b),T.appendChild(L)}C.appendChild(T),a.appendChild(C)}let g=r("div","tabs");for(let C of Qe){let T=r("button",`tab ${o.activeTab===C.id?"active":""}`,C.label);T.type="button",T.addEventListener("click",()=>{o.activeTab=C.id,p()}),g.appendChild(T)}a.appendChild(g);let c=r("div"),$={...e,nested:!0,stateKey:i,onRequestRedraw:p,setStatus:d};if(o.activeTab==="rail"){let C=r("div","card");C.appendChild(r("h3","card-title","6-Stage Pipeline Rail"));let T=String(t?.stage||"");for(let q of Kt){let K=Wt(q,T),P=r("div","row");P.appendChild(r("span",K?"banner-title":"muted",q)),P.appendChild(r("span",`pill ${de(K?"ok":"")}`.trim(),K?"ACTIVE":"READY")),C.appendChild(P)}c.appendChild(C);let L=r("div");ve(L,t?.commands||{},$,{compact:!0,onOpenAll:()=>{o.activeTab="commands",p()}}),c.appendChild(L);let z=r("div");Ie(z,t?.intent||{},$),c.appendChild(z)}else if(o.activeTab==="commands")ve(c,t?.commands||{},$,{compact:!1});else if(o.activeTab==="findings")fe(c,t?.dossier||{},$);else if(o.activeTab==="topology")Ne(c,t?.audit||{},$);else if(o.activeTab==="doctor"){let C=r("div");ye(C,t?.doctor||{},$);let T=r("div");Ue(T,t?.trustStatus||{},$),c.append(C,T)}a.appendChild(c);let m=r("div","actions");if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let C=r("button","btn","Sync Context to Model");C.type="button",C.addEventListener("click",async()=>{let T=t?.dossier?.viewModel?.reviewSummary?.blockingCount??0,L=t?.audit?.ok??!0;try{let z=await e.updateModelContext(`AStack Workbench: stage=${t?.stage||"active"}, blockingFindings=${T}, archAuditOk=${L}`);if(z&&z.isError===!0)throw new Error(z.errorMessage||"Host rejected context update");d("Synced workbench summary to next chat turn.")}catch(z){d(`Could not sync context: ${z?.message||"host error"}`)}}),m.appendChild(C)}if(typeof e?.toggleAuxPane=="function"){let C=r("button","btn","Toggle Panel");C.type="button",C.addEventListener("click",()=>e.toggleAuxPane({action:"toggle"})),m.appendChild(C)}m.children.length>0&&a.appendChild(m);let S=r("div","status-line");S.id="status-line",a.appendChild(S),i.replaceChildren(a)};p()}globalThis.AStackWorkbench={render:ge,renderPrDossier:fe,BASE_THEME_CSS:ze,PR_DOSSIER_CSS:Be};})();
