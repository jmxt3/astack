(()=>{var Be=`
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
`;var Fe=`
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
`;function n(r,t="",e=null){let a=document.createElement(r);return t&&(a.className=t),e!=null&&(a.textContent=String(e)),a}function U(r,t=null){let e=t||document.getElementById("app");if(!e)return;let a=e.querySelector("#status-line")||document.getElementById("status-line");if(!a){let d=e.querySelector(".shell")||e.appendChild(n("div","shell"));a=n("div","status-line"),a.id="status-line",d.appendChild(a)}a.textContent=r||""}function ie(r,t,e=null){let a=e||document.getElementById("app");if(!a)return;let d=n("div","shell"),s=n("div","hdr");s.appendChild(n("h2","title",r));let o=n("div","badges");o.appendChild(n("span","pill err","ERROR")),s.appendChild(o);let l=n("div","card");l.appendChild(n("p","muted",t)),d.append(s,l),a.replaceChildren(d)}async function X(r,t,e=U){let a=!1;if(typeof navigator<"u"&&navigator.clipboard?.writeText)try{await navigator.clipboard.writeText(r),a=!0}catch{a=!1}return e(`${a?"Copied":"Copy ready"} ${a?t:`(${t})`}: ${r}`),a}function pe(r){return r==="err"?"err":r==="warn"?"warn":r==="ok"?"ok":""}var rt="http://www.w3.org/2000/svg";function re(r,t={},e=null){let a=document.createElementNS(rt,r);for(let[d,s]of Object.entries(t))a.setAttribute(d,String(s));return e!=null&&(a.textContent=String(e)),a}function Ne(r,t={},e=null){let a=Array.isArray(r?.zones)?r.zones:[],d=Array.isArray(r?.edges)?r.edges:[],s=n("div","card"),o=n("div","card-head");o.appendChild(n("h3","card-title","Boundaries Topology"));let l=d.filter(A=>A.violated).length;if(o.appendChild(n("span",`pill ${l>0?"err":"ok"}`,l>0?`${l} violated edge(s)`:`${a.length} zones \xB7 ${d.length} edges`)),s.appendChild(o),a.length===0)return s.appendChild(n("p","empty","No boundary zones declared in .agents/boundaries.json.")),s;let x=Math.max(1,Math.min(4,a.length)),p=160,i=60,g=56,c=20,k=24,v=c*2+x*p+(x-1)*g,C=Math.ceil(a.length/x),w=k*2+C*(i+54),T=new Map;a.forEach((A,z)=>{let I=z%x,K=Math.floor(z/x),N=c+I*(p+g),$=k+K*(i+64);T.set(A.id,{x:N,y:$,cx:N+p/2,cy:$+i/2})});let P=n("div","svg-wrap"),F=re("svg",{viewBox:`0 0 ${v} ${w}`,width:"100%",height:String(Math.min(280,Math.max(140,w))),role:"img","aria-label":"Repository boundary zone topology graph"}),V=re("defs");for(let[A,z]of[["arrow-ok","var(--ok)"],["arrow-err","var(--err)"]]){let I=re("marker",{id:A,viewBox:"0 0 10 10",refX:8,refY:5,markerWidth:6,markerHeight:6,orient:"auto-start-reverse"});I.appendChild(re("path",{d:"M 0 1 L 10 5 L 0 9 z",fill:z})),V.appendChild(I)}F.appendChild(V);let O=a[0].id,j=n("div","pin-box");j.style.marginTop="8px";let Z=()=>{let A=a.find(N=>N.id===O)||a[0];j.replaceChildren(),j.appendChild(n("div","pin-title",`Zone: ${A.label} (${A.fileCount??0} files)`));let z=d.filter(N=>N.from===A.id||N.to===A.id);if(z.length>0){let N=n("div","pill-strip");for(let $ of z)N.appendChild(n("span",`pill ${$.violated?"err":"ok"}`,`${$.from} -> ${$.to} (${$.count})${$.violated?` [${$.ruleId||"violated"}]`:""}`));j.appendChild(N)}let I=Array.isArray(A.files)?A.files.slice(0,12):[],K=N=>t?.setStatus?t.setStatus(N):U(N,e);for(let N of I){let $=typeof N=="string"?N:N.path,W=typeof N=="object"?N.uri:null,Y=n("div","file-row"),L=n("button","link-btn",$);L.type="button",L.addEventListener("click",()=>{W&&typeof t?.openFile=="function"?t.openFile(W,$):X($,"file path",K)}),Y.appendChild(L),j.appendChild(Y)}(A.files||[]).length===0&&j.appendChild(n("p","empty","No matched files in this zone."))};for(let A of d){let z=T.get(A.from),I=T.get(A.to);if(!z||!I)continue;let K=I.cx-z.cx,N=Math.min(z.cy,I.cy)-Math.max(22,Math.abs(K)*.14),$=`M ${z.cx} ${z.cy} Q ${(z.cx+I.cx)/2} ${N} ${I.cx} ${I.cy}`,W=A.violated?"var(--err)":"var(--ok)";F.appendChild(re("path",{d:$,fill:"none",stroke:W,"stroke-width":A.violated?2.4:1.6,...A.violated?{"stroke-dasharray":"5 3"}:{},"marker-end":`url(#${A.violated?"arrow-err":"arrow-ok"})`}));let Y=(z.cx+I.cx)/2,L=(z.cy+I.cy)/4+N/2-4;F.appendChild(re("text",{x:Y,y:Math.max(12,L),"text-anchor":"middle",fill:W,"font-size":10,"font-family":"var(--mono)","font-weight":600},A.violated?`VIOLATION x${A.count}`:`${A.count}`))}for(let A of a){let z=T.get(A.id),I=d.some(L=>L.violated&&(L.from===A.id||L.to===A.id)),K=re("g",{role:"button",tabindex:"0","aria-label":`${A.label} zone (${A.fileCount??0} files)`,style:"cursor: pointer;"}),N=re("rect",{x:z.x,y:z.y,width:p,height:i,rx:8,fill:"var(--bg-2)",stroke:I?"var(--err)":O===A.id?"var(--accent)":"var(--border)","stroke-width":O===A.id?2:1.4}),$=re("text",{x:z.cx,y:z.y+24,"text-anchor":"middle",fill:"var(--fg)","font-size":12,"font-weight":600},A.label),W=re("text",{x:z.cx,y:z.y+42,"text-anchor":"middle",fill:"var(--fg-muted)","font-size":11,"font-family":"var(--mono)"},`${A.fileCount??0} files`);K.append(N,$,W);let Y=()=>{O=A.id;for(let L of F.querySelectorAll("rect"))L.setAttribute("stroke","var(--border)"),L.setAttribute("stroke-width","1.4");N.setAttribute("stroke",I?"var(--err)":"var(--accent)"),N.setAttribute("stroke-width","2"),Z()};K.addEventListener("click",Y),K.addEventListener("keydown",L=>{(L.key==="Enter"||L.key===" ")&&(L.preventDefault(),Y())}),F.appendChild(K)}return P.appendChild(F),s.appendChild(P),Z(),s.appendChild(j),s}function be(r,t,e,a){let d=n("div","card");d.appendChild(n("h3","card-title",`${t} (${e.length})`)),e.length===0?d.appendChild(n("p","empty","None detected.")):e.slice(0,25).forEach(s=>d.appendChild(a(s))),r.appendChild(d)}function xe(r,t,e,a){let d=n("button","link-btn",t);return d.type="button",d.addEventListener("click",()=>{e&&typeof r?.openFile=="function"?r.openFile(e,t):X(t,"file path",a)}),d}function Le(r,t,e={}){let a=r||document.getElementById("app");if(!a)return;if(!t?.summary){ie("AStack Architecture Audit","Architecture audit failed.",a);return}let d=t.summary,s=e?.hostCaps||{},o=c=>e?.setStatus?e.setStatus(c):U(c,a),l=n("div","shell"),x=n("div","hdr");x.appendChild(n("h2","title","AStack Architecture Audit"));let p=n("div","badges");p.appendChild(n("span",`pill ${t.ok?"ok":"err"}`,t.ok?"PASS":"VIOLATIONS")),p.appendChild(n("span","pill",`${d.filesScanned} files`)),p.appendChild(n("span",`pill ${d.shallowModules>0?"warn":""}`,`${d.shallowModules} shallow`)),p.appendChild(n("span",`pill ${d.gardeningHits>0?"warn":""}`,`${d.gardeningHits} gardening`)),x.appendChild(p),l.appendChild(x),t.topology?.zones?.length>0&&l.appendChild(Ne(t.topology,{...e,setStatus:o},a)),be(l,"Boundary & Banned Pattern Hits",[...t.boundaryViolations||[],...t.bannedHits||[]],c=>{let k=n("div","row"),v=n("div");return v.append(xe(e,c.file,c.uri,o),n("div","muted",c.detail)),k.appendChild(v),k}),be(l,"Shallow Module Warnings",t.shallowModules||[],c=>{let k=n("div","row"),v=n("div");return v.append(xe(e,c.file,c.uri,o),n("div","muted",c.reason)),k.appendChild(v),k}),be(l,"Gardening Hits",t.gardeningHits||[],c=>{let k=n("div","row"),v=n("div");return v.append(xe(e,`${c.file}:${c.line}`,c.uri,o),n("div","muted mono",`[${c.id}] ${c.snippet}`)),k.appendChild(v),k});let i=!t.ok||d.boundaryViolations>0||d.bannedHits>0||d.shallowModules>0||d.gardeningHits>0,g=n("div","actions");if(s?.message&&i&&typeof e?.sendMessage=="function"){let c=n("button","btn primary","Run /correct");c.type="button",c.addEventListener("click",async()=>{try{await e.sendMessage("/correct Review architecture audit findings and encode structural guards in types, lints, or .agents/boundaries.json."),o("Sent /correct prompt.")}catch(k){o(`Could not send message: ${k.message}`)}}),g.appendChild(c)}if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let c=n("button","btn","Attach audit context");c.type="button",c.addEventListener("click",async()=>{let k=`Architecture Audit (${t.ok?"PASS":"FAIL"}): files=${d.filesScanned}, boundaries=${d.boundaryViolations}, banned=${d.bannedHits}, shallow=${d.shallowModules}, gardening=${d.gardeningHits}.`;try{await e.updateModelContext(k),o("Attached audit context.")}catch(v){o(`Could not attach context: ${v.message}`)}}),g.appendChild(c)}if(g.children.length>0&&l.appendChild(g),!e?.nested){let c=n("div","status-line");c.id="status-line",l.appendChild(c)}a.replaceChildren(l)}var nt=/<[^>\s][^>]*>/,Me=new WeakMap;function ot(r,t){let e=Me.get(r);return e||(e={draftText:"",activeCommand:null,activeCopyOnly:!1,newChat:!1,sending:!1,lastError:null,searchQuery:"",expandedStages:new Set(t?[t]:["build"]),showMoreByStage:new Set,composerOpen:!1,focusComposer:!1,redraw:null},Me.set(r,e)),e}function ce(r,t){return t?`${r.command||""} ${r.label||""} ${r.description||""} ${r.defaultPrompt||""}`.toLowerCase().includes(t):!0}async function Ie(r,{actions:t={},setStatus:e=U,label:a="command",manualOnly:d=!0}={}){let s=String(r||"").trim();if(!s)return{mode:"copy_only",ok:!1};let o=!!(t?.hostCaps?.message&&typeof t?.sendMessage=="function"),l=t?.h2Policy?.manualOnlySkills??"copy_only";if(!o||d&&l==="copy_only")return{mode:"copy_only",ok:!0,copied:await X(s,a,e)};e(`Sending ${a} to chat...`);try{let p=await t.sendMessage(s);if(p&&p.isError===!0)throw new Error(p.errorMessage||"Host rejected message");return e(`Sent ${a} to chat.`),{mode:"sent",ok:!0}}catch(p){return{mode:"copy_fallback",ok:!1,copied:await X(s,a,g=>e(`Could not send (${p?.message||"host error"}). ${g}`)),error:p?.message||"host error"}}}function ve(r,t={},e={},a={}){let d=r||document.getElementById("app");if(!d)return;let s=!!a?.compact,o=m=>e?.setStatus?e.setStatus(m):U(m,d),l=e?.stateKey||d,x=Array.isArray(t?.stages)?t.stages:[],p=t?.activeStageId||x[0]?.id||"build",i=ot(l,p),g=!!(e?.hostCaps?.message&&typeof e?.sendMessage=="function"),c=!!(e?.hostCaps?.updateModelContext&&typeof e?.updateModelContext=="function"),k=new Set;for(let m of x)for(let y of[...m.primary??[],...m.autoSubCommands??[],...m.moreCommands??[]])y?.dispatchMode==="copy_only"&&y?.command&&k.add(String(y.command).trim().toLowerCase());let v=m=>{let y=/(?:^|\s)(\/[a-z][a-z0-9_-]*)/gi,E;for(;(E=y.exec(String(m||"")))!==null;)if(k.has(E[1].toLowerCase()))return!0;return!1},C=m=>!g||m?.dispatchMode==="copy_only"?"copy_only":m?.dispatchMode==="instant"?"instant":"compose",w=null,T=null,P=null,F=null,V=null,O=null,j=null,Z=()=>{let m=!!i.draftText.trim();w&&(w.disabled=i.sending||!m||!g),T&&(T.disabled=i.sending||!m),P&&(P.disabled=i.sending||!m||!c),F&&(F.disabled=!m),V&&(V.disabled=i.sending||!m&&!i.lastError)},A=async(m,y,E)=>{let _=String(m||"").trim();if(!(!_||i.sending||!g)){i.sending=!0,i.lastError=null,(i.redraw||L)();try{let R=E?{meta:{"com.google.antigravity/message":{target:"new"}}}:{},M=await e.sendMessage(_,R);if(M&&M.isError===!0)throw new Error(M.errorMessage||"Host rejected message");i.sending=!1,i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||L)(),o(E?`Started new chat with ${y||"command"}`:`Sent ${y||"command"} to chat`)}catch(R){i.sending=!1,i.draftText=_,i.activeCommand=y||i.activeCommand,i.composerOpen=!0,i.lastError=R?.message||"Could not dispatch message",(i.redraw||L)(),o(`Could not send to chat (${i.lastError}). Copy fallback ready.`)}}},z=m=>{let y=m?.command?`${m.command} `:"";i.draftText=m?.defaultPrompt||y,i.activeCommand=m?.command||null,i.activeCopyOnly=C(m)==="copy_only",i.composerOpen=!0,i.lastError=null,i.focusComposer=!0,(i.redraw||L)()},I=(m,y,E=!1)=>{if(!m||i.sending)return;if(E){z(m);return}let _=C(m);if(_==="copy_only"){X(m.defaultPrompt||m.command,m.command||"command",o);return}if(_==="instant"&&!y?.shiftKey){let R=!s||i.composerOpen||!!i.draftText||!!i.lastError;A(m.defaultPrompt||m.command,m.command,R?i.newChat:!1);return}z(m)},K=m=>{let y=C(m),E=m?.dispatchMode==="copy_only"?"Copy for /":y==="copy_only"?"Copy":y==="instant"?"Send":"...",_=[m.description||m.command];y==="instant"?_.push("Click to send now. Shift+Click to edit first."):y==="compose"?_.push("Opens in command composer before sending."):_.push("Copies prompt for Antigravity native / menu.");let R=n("button",`cmd-pill cmd-mode-${y}`);return R.type="button",R.disabled=i.sending,R.dataset.command=m.command,R.dataset.dispatchMode=y,R.title=_.join(" \u2014 "),R.setAttribute("aria-label",`${m.label||m.command} (${E})`),R.appendChild(n("span","mono cmd-pill-name",m.label||m.command)),R.appendChild(n("span","cmd-pill-badge",E)),R.addEventListener("click",M=>I(m,M,!1)),R},N=m=>{let y=C(m),E=n("div","cmd-preset"),_=n("div","cmd-preset-head"),R=n("div","cmd-preset-info");R.appendChild(n("span","cmd-preset-title",m.label||m.command)),m.command&&m.label!==m.command&&R.appendChild(n("code","mono cmd-preset-cmd",m.command)),_.appendChild(R);let M=n("div","cmd-preset-actions"),u=y==="copy_only"?m?.dispatchMode==="copy_only"?"Copy for /":"Copy":y==="instant"?"Run":"Compose",h=n("button",`btn btn-sm ${y==="instant"?"primary":""}`.trim(),u);if(h.type="button",h.disabled=i.sending,h.dataset.presetId=m.id,h.addEventListener("click",b=>I(m,b,!1)),M.appendChild(h),y!=="compose"){let b=n("button","btn btn-sm","Edit");b.type="button",b.disabled=i.sending,b.setAttribute("aria-label",y==="copy_only"?`Edit ${m.label||m.command} before copying`:`Edit ${m.label||m.command} before sending`),b.addEventListener("click",f=>I(m,f,!0)),M.appendChild(b)}return _.appendChild(M),E.appendChild(_),m.description&&E.appendChild(n("div","cmd-preset-desc",m.description)),E},$=()=>{let m=!g||i.activeCopyOnly,y=()=>!g||i.activeCopyOnly||v(i.draftText),E=()=>{let f=i.draftText.trim();f&&X(f,i.activeCommand||f.split(/\s+/)[0]||"command",S=>o(g?`${S} (use Antigravity native / menu)`:S))},_=n("div","cmd-composer");if(i.activeCommand||i.lastError){let f=n("div","cmd-composer-meta");i.activeCommand&&f.appendChild(n("span","pill ok mono",i.activeCommand)),i.lastError&&f.appendChild(n("span","pill err",`Send failed: ${i.lastError}`)),_.appendChild(f)}let R=n("div","cmd-input-row"),M=n("input","cmd-input");if(M.type="text",M.value=i.draftText,M.disabled=i.sending,M.placeholder=m?"Edit manual /command to copy to clipboard...":"Type a /command or click a pill below...",M.setAttribute("aria-label",m?"Command prompt to copy for native slash menu":"Command prompt to send to chat"),M.addEventListener("input",f=>{i.draftText=f.target.value,Z()}),M.addEventListener("keydown",f=>{f.key==="Enter"&&!f.shiftKey?(f.preventDefault(),y()?E():A(i.draftText,i.activeCommand||i.draftText.split(/\s+/)[0],i.newChat)):f.key==="Escape"&&(f.preventDefault(),i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||L)())}),O=M,R.appendChild(M),m){let f=n("button","btn primary cmd-copy-primary-btn",g?"Copy for /":"Copy");f.type="button",f.addEventListener("click",E),T=f,w=null,R.appendChild(f)}else{let f=n("button","btn primary cmd-send-btn",i.sending?"Sending...":"Send");f.type="button",f.addEventListener("click",()=>{if(y()){E();return}A(i.draftText,i.activeCommand||i.draftText.split(/\s+/)[0],i.newChat)}),w=f,T=null,R.appendChild(f)}_.appendChild(R);let u=n("div","cmd-controls");if(!m){let f=n("label","cmd-checkbox"),S=document.createElement("input");S.type="checkbox",S.checked=i.newChat,S.disabled=i.sending,S.addEventListener("change",B=>{i.newChat=!!B.target.checked}),f.appendChild(S),f.appendChild(document.createTextNode(" New chat")),u.appendChild(f)}if(c){let f=n("button","btn btn-sm cmd-attach-btn","Attach context");f.type="button",f.addEventListener("click",async()=>{let S=i.draftText.trim();if(!S||i.sending)return;i.sending=!0,(i.redraw||L)();let B="Attached command context to next chat turn.";try{let D=await e.updateModelContext(S);if(D&&D.isError===!0)throw new Error(D.errorMessage||"Host rejected context update")}catch(D){B=`Could not attach context: ${D?.message||"host error"}`}finally{i.sending=!1,(i.redraw||L)(),o(B)}}),P=f,u.appendChild(f)}else P=null;let h=n("button",`btn btn-sm cmd-copy-btn ${i.lastError?"cmd-copy-alert":""}`.trim(),"Copy");h.type="button",h.addEventListener("click",()=>{let f=i.draftText.trim();f&&X(f,i.activeCommand||"command",o)}),F=h,u.appendChild(h);let b=n("button","btn btn-sm cmd-clear-btn","Clear");return b.type="button",b.addEventListener("click",()=>{i.draftText="",i.activeCommand=null,i.activeCopyOnly=!1,i.lastError=null,s&&(i.composerOpen=!1),(i.redraw||L)()}),V=b,u.appendChild(b),_.appendChild(u),Z(),_},W=(m,y,{primary:E,autoSubs:_,moreCmds:R,forceShowMore:M,onToggleMore:u})=>{if(E.length>0){let h=n("div","cmd-pills");for(let b of E)h.appendChild(K(b));m.appendChild(h)}if(_.length>0){m.appendChild(n("div","cmd-sublabel","Triggered automatically"));let h=n("div","cmd-pills");for(let b of _)h.appendChild(K(b));m.appendChild(h)}if(R.length>0){let h=M||i.showMoreByStage.has(y),b=n("button","btn btn-sm cmd-more-toggle",h?`Hide extra (${R.length})`:`More commands (${R.length})`);if(b.type="button",b.setAttribute("aria-expanded",String(h)),b.addEventListener("click",()=>{i.showMoreByStage.has(y)?i.showMoreByStage.delete(y):i.showMoreByStage.add(y),u()}),m.appendChild(b),h){let f=n("div","cmd-pills");for(let S of R)f.appendChild(K(S));m.appendChild(f)}}},Y=m=>{let y=i.searchQuery.trim().toLowerCase(),E=document.createDocumentFragment(),_=(t?.delegateMenu??[]).filter(h=>ce(h,y));if(_.length>0){let h=n("div","card");h.appendChild(n("h3","card-title","Delegate"));let b=n("div","cmd-preset-list");for(let f of _)b.appendChild(N(f));h.appendChild(b),E.appendChild(h)}let R=t?.colleagueReview,M=[...R?.primary?[R.primary]:[],...R?.presets??[],...R?.manualChecks??[]].filter(h=>ce(h,y));if(M.length>0){let h=n("div","card");h.appendChild(n("h3","card-title","Review PR Presets"));let b=n("div","cmd-preset-list");for(let f of M)b.appendChild(N(f));h.appendChild(b),E.appendChild(h)}let u=0;for(let h of x){let b=(h.primary??[]).filter(J=>ce(J,y)),f=(h.autoSubCommands??[]).filter(J=>ce(J,y)),S=(h.moreCommands??[]).filter(J=>ce(J,y)),B=(h.examples??[]).filter(J=>ce(J,y)),D=b.length+f.length+S.length+B.length;if(y&&D===0)continue;u+=1;let G=y?!0:i.expandedStages.has(h.id),oe=n("details","cmd-accordion");G&&(oe.open=!0);let te=n("summary");te.appendChild(n("span","",h.title||h.id));let se=n("span","badges");h.id===p&&se.appendChild(n("span","pill ok","ACTIVE")),se.appendChild(n("span","pill",`${b.length+f.length+S.length} cmds`)),te.appendChild(se),te.addEventListener("click",J=>{J.preventDefault(),i.expandedStages.has(h.id)?i.expandedStages.delete(h.id):i.expandedStages.add(h.id),oe.open=i.expandedStages.has(h.id)}),oe.appendChild(te);let Q=n("div","cmd-stage-body");if(W(Q,h.id,{primary:b,autoSubs:f,moreCmds:S,forceShowMore:!!y,onToggleMore:()=>Y(m)}),B.length>0){Q.appendChild(n("div","cmd-sublabel","Ready prompts"));let J=n("div","cmd-preset-list");for(let le of B)J.appendChild(N(le));Q.appendChild(J)}oe.appendChild(Q),E.appendChild(oe)}if(y&&_.length===0&&M.length===0&&u===0){let h=n("div","card");h.appendChild(n("p","empty",`No commands match "${i.searchQuery}".`)),E.appendChild(h)}m.replaceChildren(E)},L=()=>{let m=n("div",s?"cmd-strip card":"cmd-full");if(g||m.appendChild(n("div","cmd-banner","Host does not advertise ui/message. Clicking any command copies it to your clipboard.")),s){let y=x.find(_=>_.id===p)||x[0],E=n("div","card-head");if(E.appendChild(n("h3","card-title",y?`Quick Commands \xB7 ${y.title}`:"Quick Commands")),typeof a?.onOpenAll=="function"){let _=n("button","btn btn-sm","All commands");_.type="button",_.addEventListener("click",()=>a.onOpenAll()),E.appendChild(_)}m.appendChild(E),y?W(m,y.id,{primary:y.primary??[],autoSubs:y.autoSubCommands??[],moreCmds:y.moreCommands??[],forceShowMore:!1,onToggleMore:L}):m.appendChild(n("p","empty","Command catalog unavailable.")),(i.composerOpen||i.draftText||i.lastError)&&m.appendChild($())}else{m.appendChild($());let y=n("div","cmd-search-wrap"),E=n("input","cmd-search");E.type="search",E.value=i.searchQuery;let _=new Set(x.flatMap(R=>[...R.primary??[],...R.autoSubCommands??[],...R.moreCommands??[]].map(M=>M.command))).size;E.placeholder=_>0?`Filter ${_} commands by name or description...`:"Filter commands by name or description...",E.setAttribute("aria-label","Filter commands"),E.addEventListener("input",R=>{i.searchQuery=R.target.value,j&&Y(j)}),y.appendChild(E),m.appendChild(y),j=n("div","cmd-sections"),Y(j),m.appendChild(j)}if(e?.nested)d.replaceChildren(m);else{let y=n("div","shell");y.appendChild(m);let E=n("div","status-line");E.id="status-line",y.appendChild(E),d.replaceChildren(y)}if(i.focusComposer&&O){i.focusComposer=!1;let y=O,E=()=>{typeof y.focus=="function"&&y.focus();let _=nt.exec(y.value||"");if(typeof y.setSelectionRange=="function")if(_)y.setSelectionRange(_.index,_.index+_[0].length);else{let R=(y.value||"").length;y.setSelectionRange(R,R)}};y.isConnected===!1&&typeof queueMicrotask=="function"?queueMicrotask(E):E()}};i.redraw=typeof e?.onRequestRedraw=="function"?e.onRequestRedraw:L,L()}function it(r){return r==="pass"?"ok":r==="warn"?"warn":""}function ye(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;if(!t||!Array.isArray(t.checks)){ie("AStack Workspace Doctor","Workspace diagnostics unavailable.",a);return}let d=i=>e?.setStatus?e.setStatus(i):U(i,a),s=n("div","shell"),o=n("div","hdr");o.appendChild(n("h2","title",`Workspace Doctor \xB7 ${t.workspace||"repo"}`));let l=n("div","badges");l.appendChild(n("span",`pill ${t.ok?"ok":"warn"}`,t.ok?"HEALTHY":"WARNINGS")),l.appendChild(n("span","pill",`${t.checks.length} checks`)),typeof t.staleWorktrees=="number"&&l.appendChild(n("span",`pill ${t.staleWorktrees>0?"warn":""}`.trim(),`${t.staleWorktrees} extra worktree(s)`)),o.appendChild(l),s.appendChild(o);let x=n("div","card");x.appendChild(n("h3","card-title","Diagnostic Checks"));for(let i of t.checks){let g=n("div","row"),c=n("div","signal-info"),k=n("div","signal-head");k.appendChild(n("span",`pill ${pe(it(i.status))}`.trim(),String(i.status||"info").toUpperCase())),k.appendChild(n("span","mono",i.id)),c.appendChild(k),i.detail&&c.appendChild(n("div","muted",i.detail)),g.appendChild(c),x.appendChild(g)}s.appendChild(x);let p=n("div","card");if(p.style.display=t._scaffoldResult?"block":"none",t._scaffoldResult){let i=t._scaffoldResult;p.appendChild(n("h3","card-title","Scaffold Output"));let g=Array.isArray(i.created)?i.created:[],c=Array.isArray(i.skipped)?i.skipped:[];p.appendChild(n("div","row",`Created (${g.length}): ${g.join(", ")||"none"}`)),p.appendChild(n("div","row muted",`Skipped (${c.length}): ${c.join(", ")||"none"}`))}if(s.appendChild(p),typeof e?.callTool=="function"&&e?.mode!=="sidecar"&&e?.readOnly!==!0){let i=n("div","actions"),g=n("button","btn primary","Scaffold Repo Policies");g.type="button",g.addEventListener("click",async()=>{g.disabled=!0,d("Scaffolding .agents policies...");try{let c=await e.callTool("scaffold_repo_policies",t.cwd?{cwd:t.cwd}:{});if(c?.isError){let v=c.content?.find(C=>C?.type==="text")?.text||"Scaffold failed.";g.disabled=!1,d(v);return}let k=c?.structuredContent??{created:[],skipped:[]};ye(a,{...t,_scaffoldResult:k},e),d(`Policies scaffolded: ${(k.created||[]).length} created, ${(k.skipped||[]).length} skipped.`)}catch(c){g.disabled=!1,d(`Scaffold failed: ${c.message}`)}}),i.appendChild(g),s.appendChild(i)}if(!e?.nested){let i=n("div","status-line");i.id="status-line",s.appendChild(i)}a.replaceChildren(s)}function Pe(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;let d=p=>e?.setStatus?e.setStatus(p):U(p,a),s=t?.intent??(t?.goal?t:null),o=n("div","shell"),l=n("div","hdr");l.appendChild(n("h2","title","Pre-Write Intent Card"));let x=n("div","badges");if(s?(x.appendChild(n("span","pill",s.category||"core")),x.appendChild(n("span",`pill ${t.wideScope?"warn":"ok"}`,t.wideScope?"Wide Scope":"Scoped")),s.predictedRisk!==void 0&&s.predictedRisk!==null&&x.appendChild(n("span","pill",`Risk: ${s.predictedRisk}`))):x.appendChild(n("span","pill","Unregistered")),l.appendChild(x),o.appendChild(l),s){let p=n("div","card");p.appendChild(n("h3","card-title","Goal & Scope")),p.appendChild(n("p","banner-line",s.goal||"")),t.wideScopeReason&&p.appendChild(n("div","muted",`Scope note: ${t.wideScopeReason}`));let i=Array.isArray(s.affectedGlobs)?s.affectedGlobs:[],g=n("div","pill-strip");for(let c of i)g.appendChild(n("span","pill mono",c));if(p.appendChild(g),o.appendChild(p),Array.isArray(s.assumptions)&&s.assumptions.length>0){let c=n("div","card");c.appendChild(n("h3","card-title",`Assumptions (${s.assumptions.length})`));let k=n("ul","dropped-list");for(let v of s.assumptions)k.appendChild(n("li","",v));c.appendChild(k),o.appendChild(c)}if(Array.isArray(s.edgeCases)&&s.edgeCases.length>0){let c=n("div","card");c.appendChild(n("h3","card-title",`Edge Cases (${s.edgeCases.length})`));let k=n("ul","dropped-list");for(let v of s.edgeCases)k.appendChild(n("li","",v));c.appendChild(k),o.appendChild(c)}if(s.rollbackPlan){let c=n("div","intent-strip"),k=n("div","intent-left");k.appendChild(n("strong","","Rollback:")),k.appendChild(n("code","rollback-code",s.rollbackPlan));let v=n("button","btn btn-sm","Copy");v.type="button",v.addEventListener("click",()=>X(s.rollbackPlan,"rollback command",d)),c.append(k,v),o.appendChild(c)}}else{let p=n("div","card");p.appendChild(n("p","empty","No Intent Card declared for this session yet.")),o.appendChild(p)}if(!e?.nested){let p=n("div","status-line");p.id="status-line",o.appendChild(p)}a.replaceChildren(o)}var at="http://www.w3.org/2000/svg",ge=[{key:"verifier",label:"Correctness",ringIndex:0},{key:"critic",label:"Design",ringIndex:1},{key:"security",label:"Security",ringIndex:2}],dt=[{r:47,openDash:"230 65.3",staleDash:"12 9.09",rot:-10,drawCls:"pd-draw1",turnCls:"pd-turn1"},{r:33,openDash:"162 45.3",staleDash:"12 8.73",rot:190,drawCls:"pd-draw2",turnCls:"pd-turn2"},{r:19,openDash:"92 27.4",staleDash:"11 8.9",rot:75,drawCls:"pd-draw3",turnCls:"pd-turn3"}],st=[{r:12,openDash:"58 17.4",staleDash:"4.4 3.14",rot:-10},{r:7.8,openDash:"36.5 12.5",staleDash:"4 3",rot:190},{r:3.6,openDash:"15.5 7.1",staleDash:"3.2 2.45",rot:75}],lt={blocked:"Not safe to merge yet",stale:"Check it again",unchecked:"Not checked yet",your_turn:"Good so far. Your turn.",ready:"Safe to merge"},De={review_md:"REVIEW.md rules",risk_policy:"risk policy",test_integrity:"test integrity",intent_scope:"scope",trust_boundaries:"trust boundaries",freshness:"freshness",prove_test:"proof that the tests catch this change"},pt={deletes_assertions:"test_integrity",scope_drift:"intent_scope",prove_test_failed:"prove_test"},He={bundled_sidecar_permissions:{title:"A bundled sidecar asks for new permissions.",fix:"Remove those permission keys, or ask a person to approve them."},cross_zone_import:{title:"The change crosses a boundary between parts of the code.",fix:"Go through the public entry point instead."}},ct=new Set(["critic_opposed","security_failed"]),We={verifier:"findings.json",critic:"critique.json",security:"security-findings.json"},ft=["zero","one","two","three"];function ee(r,t,e=`${t}s`){return`${r} ${r===1?t:e}`}function ke(r,t=!1){let e=ft[r]??String(r);return t?e.charAt(0).toUpperCase()+e.slice(1):e}function Ke(r){return r.length===0?"":r.length===1?r[0]:r.length===2?`${r[0]} and ${r[1]}`:`${r.slice(0,-1).join(", ")}, and ${r[r.length-1]}`}function ae(r){return String(r||"").replace(/\\/g,"/").replace(/^\.\//,"").trim()}function Ce(r){let t=ae(r);if(!t)return"";let e=t.lastIndexOf("/");return e>=0?t.slice(e+1):t}function fe(r,t=48){let e=String(r||"").replace(/\s+/g," ").trim();return e?e.length<=t?e:`${e.slice(0,t-1).replace(/\s+\S*$/,"").trim()||e.slice(0,t-1).trim()}...`:""}function H(r){let t=String(r||"").replace(/\s+/g," ").trim();return t?/[.!?]$/.test(t)?t:`${t}.`:""}function ut(r){let t=String(r||"").trim();return t?/^[A-Z]{2,}/.test(t)||/^REVIEW\.md/.test(t)||/^\./.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1):""}function ne(r,t={}){let e=typeof document.createElementNS=="function"?document.createElementNS(at,r):document.createElement(r);for(let[a,d]of Object.entries(t))d!=null&&e.setAttribute(a,String(d));return e}function ht(r,t){let e=r.header?.branchName?String(r.header.branchName).trim():"";if(e)return{prefix:"AStack PR dossier",detail:e,mono:!0,snapshotBadge:t};let a=fe(r.intentStrip?.goal,48);if(a)return{prefix:"AStack PR dossier",detail:a,mono:!1,snapshotBadge:t};let d=r.header?.shortHead&&r.header.shortHead!=="none"?r.header.shortHead:"";return{prefix:"AStack PR dossier",detail:d||null,mono:!!d,snapshotBadge:t}}function gt(r,t,{mode:e,freshness:a,hasGovOrSecTrigger:d,missing:s}){if(!t?.attached)return r.key==="security"&&!s.includes("security_cleared")&&(e==="ready_to_ship"||e==="policy_gate"&&!d)?{answer:"skipped",ringState:"skipped",statusText:"Not needed",attached:!1}:{answer:"none",ringState:"not_run",statusText:"Not run",attached:!1};let o=String(t.status||""),l=Number(t.blockingCount??0),x=Number(t.totalCount??0),p=!!t.stale||e==="stale_evidence"&&a==="dirty_after_verify",i=(c,k,v)=>({answer:c,ringState:k,statusText:v,attached:!0,outOfDate:p}),g=o==="ESCALATE_HUMAN";return!g&&(t.tone==="err"||l>0||o==="FAIL"||o==="oppose")?i("no","blocked",p?"Said no on old code":"Says no"):p?i("old","stale","Out of date"):g?i("ask","notes","Needs your call"):o==="concerns"?i("concerns","notes","Has concerns"):o!=="PASS"&&o!=="PASS_WITH_NOTES"&&o!=="no-objection"?i("none","not_run","No answer yet"):o==="PASS_WITH_NOTES"||x>0?i("notes","notes","Has notes"):i("yes","passed","Says yes")}function mt(r,t){return r==="defect_blocked"?"blocked":r==="ready_to_ship"?"ready":t[0].answer==="none"?"unchecked":r==="stale_evidence"?"stale":"your_turn"}function de(r){return typeof r=="string"?r.replace(/\s+/g," ").trim():""}function Se(r,t){let e=r.find(a=>t.includes(a.answer)&&a.plainSummary);return e?H(fe(e.plainSummary,280)):""}var bt=new Set(["the","and","for","are","but","not","you","all","can","had","her","was","one","our","out","has","use","with","this","that","from","into"]);function Oe(r){return new Set(String(r||"").toLowerCase().replace(/[^a-z0-9_]+/g," ").split(/\s+/).filter(t=>t.length>=3&&!bt.has(t)))}function xt(r,t){let e=Oe(r),a=Oe(t),d=0;for(let s of e)a.has(s)&&(d+=1);return d>=2}function he(r){let t=String(r.title||"").trim(),e=String(r.detail||"").trim();return r.axis==="critic"&&e&&t.length<=32&&!/\s/.test(t)?e:t||e||"Review issue"}function je(r){return[r?.title,r?.detail,r?.evidence].filter(Boolean).join(" ")}function vt(r){let t=de(r.symbol).replace(/[`'"\s]/g,"").replace(/\(.*$/,"");return t&&r.file?`${r.file}#${t}`:null}function yt(r){let t=new Set,e=new Set;for(let a of r){if(!a.symbolKey)continue;let d=`${a.axis}|${a.symbolKey}`;t.has(d)&&e.add(a.symbolKey),t.add(d)}return e}function wt(r,t,e){if(r.symbolKey&&t.symbolKey&&r.symbolKey!==t.symbolKey)return!1;if(r.items.some(s=>s.axis===t.axis))return r.file&&t.file&&r.file===t.file&&r.line===t.line&&he(r.items[0]).toLowerCase()===he(t).toLowerCase();if(!r.file||!t.file||r.file!==t.file||e.has(r.symbolKey)||e.has(t.symbolKey))return!1;if(r.symbolKey&&t.symbolKey)return!0;let a=!!(r.ruleRef&&t.ruleRef&&r.ruleRef===t.ruleRef),d=xt(je(r.items[0]),je(t));return!a&&!d?!1:r.line&&t.line?Math.abs(r.line-t.line)<=5:!r.line&&!t.line}function $e(r){let t={verifier:0,security:1,critic:2};return[...r].sort((e,a)=>{let d=(a.blocking?1:0)-(e.blocking?1:0);return d!==0?d:(t[e.axis]??9)-(t[a.axis]??9)})}function kt(r){for(let t of $e(r)){let e=he(t);if(e)return H(e)}return"Review issue found."}function Ct(r){for(let t of $e(r)){let e=String(t.suggestedFix||"").trim();if(e)return H(e)}return"Fix this issue and run the check again."}function St(r,t){let e=t.toLowerCase(),a=[];for(let d of[r.detail,r.evidence]){let s=H(d);s&&s.toLowerCase()!==e&&!a.includes(s)&&a.push(s)}return a.length>0?a.join(" "):r.id?`Flagged under ${r.id}.`:"Reported during review."}function Ae(r,t){let e=Ce(r);return{file:r||null,line:t||1,where:e?`${e}${t?`:${t}`:""}`:null,fullWhere:r?`${r}${t?`:${t}`:""}`:null}}function $t(r,t){let e=r.axis==="critic"?"":H(r.evidence),a=d=>d.toLowerCase().replace(/[.!?]$/,"");return!e||a(t).includes(a(e))?t:a(e).includes(a(t))?e:`${t} ${e}`}function At(r,t){let e=H(he(r));return{label:ge.find(a=>a.key===r.axis)?.label??null,text:e.toLowerCase()===t.toLowerCase()?St(r,t):$t(r,e),uri:r.uri||null,...Ae(r.file,r.line)}}function Et(r,t){let e=$e(r.items),a=e.find(p=>de(p.plain?.problem)),d=a??e[0],s=a?H(de(a.plain.problem)):kt(r.items),o=[d,...e].map(p=>de(p.plain?.fix)).find(Boolean),l=ge.filter(p=>r.items.some(i=>i.axis===p.key)),x=l.map(p=>p.label);return{id:r.items[0]?.id||`P-${t+1}`,title:s,by:x.length===3?"Found by all three reviewers":`Found by ${x.join(" and ")}`,fix:o?H(o):Ct(r.items),uri:d.uri||r.uri,...Ae(r.file,d.line||r.line),sources:l.flatMap(p=>r.items.filter(i=>i.axis===p.key)).map(p=>At(p,s)),refs:r.items.map(p=>p.ref),reviewers:x,reviewerKeys:l.map(p=>p.key),blocking:r.items.some(p=>!!p.blocking)}}function qe(r,t){let e=H(r.detail),a=/modified/i.test(e);if(r.id==="review_md"&&!a){let d=t.verifier?.reviewMdViolations??[],s=d.length||Number.parseInt(e,10)||0;return{title:s>0?`The change breaks ${ee(s,"rule")} in REVIEW.md.`:"The change breaks the rules in REVIEW.md.",fix:"Follow the rules, or ask the team to change them in a separate pull request.",tech:d.length>0?d.map(H).join(" "):e,axis:"verifier"}}if(r.id==="review_md"||r.id==="risk_policy")return{title:`The change edits ${r.id==="review_md"?"REVIEW.md":"the risk policy"}, the rules it is judged by.`,fix:"Move that edit to its own pull request so a person can approve it.",tech:e};if(r.id==="test_integrity"){let d=t.assertionSummary??{},s=d.flaggedFiles??[],o=s[0],l=`The change removes too many test checks (${Number(d.removed??0)} removed, ${Number(d.added??0)} added).`,x=s.length===1?"One test file lost too many of its checks.":`${s.length} test files lost too many of their checks.`;return{title:s.length>0?x:l,fix:"Put the removed checks back, or explain why the behavior changed.",tech:s.length>1?`${e} Files: ${s.map(p=>p.path).join(", ")}.`:e,file:o?.path,line:o?.line,uri:o?.uri}}if(r.id==="intent_scope"){let d=Number(t.intentStrip?.driftedCount??0);return{title:`It changed ${d>0?ee(d,"file"):"files"} outside the plan you set.`,fix:"Take those files out, or update the plan to include them.",tech:e}}return r.id==="trust_boundaries"?{...He.cross_zone_import,tech:e}:{title:`${r.label} failed.`,fix:"Resolve this check and run the check again.",tech:e}}function Rt(r){let t=new Map;for(let e of r.guardrails||[])(e.tone==="err"||e.status==="FAIL")&&t.set(e.id,{id:e.id,...qe(e,r)});r.proveTest?.attached&&r.proveTest.status==="FAILED"&&t.set("prove_test",{id:"prove_test",title:"The tests still pass without this change, so they do not prove it works.",fix:"Write a test that fails without the change and passes with it.",tech:H(r.proveTest.reason||"The prove-test run failed.")});for(let e of r.signals||[]){if(e.tone!=="err"||ct.has(e.id))continue;let a=He[e.id];if(a){t.delete("trust_boundaries"),t.set(e.id,{id:e.id,rowId:"trust_boundaries",...a,tech:H(e.evidence||a.title),file:e.file,line:e.line,uri:e.uri});continue}let d=pt[e.id]??e.id,s=t.get(d);if(s){e.evidence&&(s.tech=H(e.evidence)),!s.file&&e.file&&Object.assign(s,{file:e.file,line:e.line,uri:e.uri});continue}let o=e.id==="test_regression",l=e.evidence||`The ${e.id.replace(/_/g," ")} check failed`;t.set(d,{id:d,title:o?"A test that used to pass now fails.":H(l),fix:o?"Make that test pass again.":"Resolve this check and run the check again.",tech:H(l),file:e.file,line:e.line,uri:e.uri})}return[...t.values()]}function _t(r,t){let e=de(r).toLowerCase(),a=de(String(t??"")).toLowerCase();return!!e&&a.startsWith(e)&&!/^\w/.test(a.slice(e.length))}function Tt(r,t){let e=(t.reviewSummary?.items||[]).filter(x=>x.blocking),a,d,s;if(r.id==="review_md"&&r.axis==="verifier")a=t.verifier?.reviewMdViolations??[],s=x=>e.some(p=>_t(p.ruleRef,x)),d=x=>({...t,verifier:{...t.verifier,reviewMdViolations:x}});else if(r.id==="test_integrity")a=t.assertionSummary?.flaggedFiles??[],s=x=>e.some(p=>p.category==="test_weakening"&&ae(p.file)===ae(x.path)),d=x=>({...t,assertionSummary:{...t.assertionSummary,flaggedFiles:x}});else return r;let o=a.filter(x=>!s(x));if(o.length===a.length)return r;if(o.length===0)return null;let l=(t.guardrails||[]).find(x=>x.id===r.id)??{id:r.id,detail:r.tech};return{...r,...qe(l,d(o))}}function we(r){let t=ge.find(a=>a.key===r.axis),e={uri:r.uri||null,...Ae(ae(r.file),r.line)};return{id:r.id,title:r.title,by:t?`Found by ${t.label}`:"Found by automated checks",fix:r.fix,...e,sources:[{label:null,text:r.tech,...e}],refs:[r.ref??`${r.id} check`],reviewers:t?[t.label]:[],reviewerKeys:t?[t.key]:[],blocking:!0}}function zt(r,{reviewers:t,failedChecks:e,problems:a}){let d=e.map(o=>Tt(o,r)).filter(Boolean).map(we),s=o=>[...a,...d].some(l=>l.blocking&&l.reviewerKeys.includes(o));for(let o of t)o.answer!=="no"||s(o.key)||d.push(we({id:`${o.key}_says_no`,ref:`${We[o.key]} verdict`,axis:o.key,title:H(fe(o.plainSummary||o.summary||`${o.label} says no`,160)),fix:"Read what this reviewer wrote in the full report.",tech:H(o.summary||"The report lists no blocking findings.")}));if(d.length===0&&!a.some(o=>o.blocking)){let o=r.decision?.why||"A check failed";d.push(we({id:"blocked",title:H(fe(o,160)),fix:"Resolve this check and run the check again.",tech:H(o)}))}return d}function Bt(r,t){let e=We[r.axis]??"report",a=t.indexOf(r)+1;if(r.axis==="critic")return r.id==="CRITIC-1"?`${e} strongestObjection`:`${e} smell ${a}`;let d=String(r.id??"");return/^[\w.:-]{1,48}$/.test(d)&&t.filter(o=>String(o.id??"")===d).length===1?`${e} ${d}`:`${e} finding ${a}`}function Ft(r,{state:t,reviewers:e,failedChecks:a}){let d=Array.isArray(r.reviewSummary?.items)?r.reviewSummary.items:[],s=d.map(p=>{let i={...p,ref:Bt(p,d.filter(g=>g.axis===p.axis)),file:ae(p.file),line:Number.isInteger(p.line)&&p.line>0?p.line:null};return{...i,symbolKey:vt(i)}}),o=yt(s),l=[];for(let p of s){let i=l.find(g=>wt(g,p,o));i?(i.items.push(p),i.line??=p.line,i.uri??=p.uri||null,i.symbolKey??=p.symbolKey):l.push({file:p.file,line:p.line,uri:p.uri||null,ruleRef:p.ruleRef||null,symbolKey:p.symbolKey,items:[p]})}let x=l.map(Et);return t==="blocked"&&x.push(...zt(r,{reviewers:e,failedChecks:a,problems:x})),x.sort((p,i)=>p.blocking!==i.blocking?p.blocking?-1:1:p.reviewers.length!==i.reviewers.length?i.reviewers.length-p.reviewers.length:String(p.file||"").localeCompare(String(i.file||""))||(p.line||0)-(i.line||0))}function Nt({lead:r,reviewers:t,touchesGov:e}){let a=t.find(s=>s.answer==="ask"),d=t.find(s=>s.answer==="concerns");return e?`${r?"It also":"This change"} touches the code that limits what agents can do, and only a person can approve that.`:a?`${a.label} wants a person to decide.`:d?`${d.label} has concerns, so a person must decide.`:"Changes with this much risk need a person to approve them."}function Lt(r,t){return t.some(e=>e.outOfDate)?"You changed the code after the review. The reviewers have not seen your latest version, so their answers may be wrong.":r.header?.freshness==="missing_receipts"?"The reviewers answered, but no passing test run is saved for this version.":r.proveTest?.stale?"The code changed after we proved that the tests catch this change, so that proof may be wrong.":"The code changed after the last test run, so the old result may be wrong."}function Mt({summary:r,reviewers:t,problems:e,touchesGov:a}){let d=Se(t,["no"]);if(d)return d;let s=e.filter(p=>p.blocking),o=t.filter(p=>p.answer==="no"||s.some(i=>i.reviewerKeys.includes(p.key))),l;if(o.length>0){let p=s.filter(g=>g.reviewerKeys.length>0).length,i=s.length-p;l=`${Ke(o.map(g=>g.label))} found ${ee(p,"problem")} that must be fixed first.`,i>0&&(l+=` Automated checks found ${i} more.`)}else l=s.length===1?s[0].title:`${s.length} automated checks stopped it.`;let x=r||(a?"This change decides what agents can do without asking you.":"");return x?`${x} ${l}`:l}function It(r,{state:t,reviewers:e,problems:a,touchesGov:d}){if(t==="stale")return Lt(r,e);let s=H(fe(r.intentStrip?.goal,110));if(t==="unchecked"){let p=e.some(i=>i.answer!=="none"&&i.attached)?"Nobody has checked if it works, so we cannot say if it is safe.":"We cannot say if it is safe until the reviewers look at it.";return[s,p].filter(Boolean).join(" ")}let o=Se(e,["ask"])||Se(e,["yes","notes","concerns"]);if(t==="blocked")return Mt({summary:o,reviewers:e,problems:a,touchesGov:d});if(t==="your_turn"){let p=e.find(g=>g.answer==="ask")?.summary,i=o||H(fe(p,240))||s;return[i,Nt({lead:i,reviewers:e,touchesGov:d})].filter(Boolean).join(" ")}if(o)return o;let l=Number(r.reading?.totalFiles??0),x=l>0?`Nothing in the ${ee(l,"changed file")} needs fixing.`:"Nothing needs fixing.";return[s,x].filter(Boolean).join(" ")}function Pt(r,{state:t,problems:e,touchesGov:a}){let d=r.reading||{},s=Number(d.totalFiles??0),o=new Map;for(let v of e)if(!(t==="blocked"&&!v.blocking))for(let C of new Set(v.sources.map(w=>w.file).filter(Boolean)))o.set(C,(o.get(C)||0)+1);let l=new Set;for(let v of r.signals||[])if(v.id==="new_path"){for(let C of String(v.evidence||"").split(",")){let w=ae(C);w&&l.add(w)}v.file&&l.add(ae(v.file))}let x=new Map;for(let v of d.reviewFirst||[]){let C=ae(v.path);x.set(C,{path:C,name:Ce(C),line:v.line||1,uri:v.uri||null,tier:Number(v.tier??1),signals:Array.isArray(v.signals)?v.signals:[],additions:Number(v.additions??0),deletions:Number(v.deletions??0),isNew:l.has(C)})}for(let v of d.remainingClusters||[])for(let C of v.files||[]){let w=ae(C.path);x.has(w)||x.set(w,{path:w,name:Ce(w),line:C.line||1,uri:C.uri||null,tier:Number(C.tier??0),signals:Array.isArray(C.signals)?C.signals:[],additions:Number(C.additions??0),deletions:Number(C.deletions??0),isNew:l.has(w)})}let p={blocked:(v,C)=>C>0,your_turn:(v,C)=>C>0||v.tier>=3||v.signals.includes("touches_governance"),ready:v=>v.tier>=2}[t],i=[],g=new Set;for(let[v,C]of x.entries()){let w=o.get(v)||0;if(p?.(C,w)){g.add(v);let T=[];w>0&&T.push(ee(w,t==="blocked"?"problem":"note")),t!=="blocked"&&C.tier>=2&&T.push(a&&C.tier>=3?"touches agent limits":"high risk"),C.isNew&&T.push("new file"),i.push({...C,problemCount:w,note:T.join(", ")||"flagged"})}}i.sort((v,C)=>C.problemCount-v.problemCount||C.tier-v.tier||v.path.localeCompare(C.path));let c=[...x.values()].filter(v=>!g.has(v.path)),k;if(s===0)k="No changed files against the base branch.";else if(i.length>0){let v=i.length===1?"this one":`these ${i.length}`,C=t==="your_turn"?"before you approve":"first",w=c.length>0&&t!=="ready"?` No problems were found in the other ${c.length}.`:"";k=`Read ${v} ${C}.${w}`}else t==="ready"?k=s===1?"The changed file is low risk.":`All ${s} changed files are low risk.`:k=`${ee(s,"file")} changed.`;return{totalFiles:s,label:ee(s,"file"),summary:k,priorityFiles:i,otherFiles:c}}function Dt(r,{failedIds:t,missing:e}){let a=[];for(let s of r.guardrails||[])s.tone!=="warn"||t.has(s.id)||(s.id!=="freshness"?a.push(H(`${s.label}: ${s.detail}`)):r.header?.freshness==="missing_receipts"?a.push("No passing test run is saved for this version."):a.push("The last check ran on an older version of the code."));let d=r.proveTest||{};if(t.has("prove_test")||(d.attached&&d.stale?a.push("The proof that the tests catch this change is out of date."):d.attached&&d.status!=="PROVEN"?a.push("We could not tell if the tests catch this change."):!d.attached&&e.includes("prove_test_proven")&&a.push("We have no proof yet that the tests catch this change.")),r.backPressure?.queueFull){let s=Number(r.backPressure.pendingHumanReviews??r.backPressure.maxPendingHumanReviews??0);a.push(`${ee(s,"other change is","other changes are")} already waiting for a person.`)}return a}function Ot(r,{failedChecks:t,missing:e}){let a=new Set(t.map(g=>g.rowId??g.id)),d=Dt(r,{failedIds:a,missing:e}),s=(r.guardrails||[]).filter(g=>g.tone==="ok"&&!a.has(g.id)).map(g=>De[g.id]||ut(g.label));r.proveTest?.attached&&r.proveTest.status==="PROVEN"&&!r.proveTest.stale&&s.push(De.prove_test);let o=[...t.map(g=>g.title),...d],l;t.length>0?l=`${ke(a.size,!0)} ${a.size===1?"check":"checks"} failed. ${o.join(" ")}`:o.length>0?l=o.join(" "):s.length>0?l=`All ${s.length} automated checks passed.`:l="No automated checks recorded yet.";let x="";s.length>0&&(x=`${o.length>0?`The other ${s.length} passed`:"Checked"}: ${Ke(s)}.`);let p=Array.isArray(r.verifier?.dropped)?r.verifier.dropped:[],i=r.trustSummary?.autoMergeReason?H(r.trustSummary.autoMergeReason):null;return{lead:l,sub:x,open:d,dropped:p,trustLine:i}}function jt(r){let t=r.filter(s=>s.attached&&s.answer!=="none");if(t.length===0)return"No reviewers have checked this change yet.";let e=`${ke(t.length,!0)} ${t.length===1?"reviewer":"reviewers"}`,a=t.filter(s=>s.outOfDate).length;if(a===t.length)return`${e} checked an older version.`;let d=t.length===1?`${e} checked it.`:`${e} checked it, each on their own.`;return a>0?`${d} ${ke(a,!0)} of them saw an older version.`:d}function Ht(r,{outOfTries:t,maxReviewRounds:e}){let a=r.map((s,o)=>`${o+1}) ${s.refs.join(" = ")}`).join("; "),d=t?` I approve one more fix round after the ${e}-round limit.`:"";return`/astack-mode Fix ${ee(r.length,"blocking problem")}, then re-verify on HEAD: ${a}.${d}`}function Wt({reviewers:r,blockingProblems:t,reviewRound:e,maxReviewRounds:a}){let d=t.length,s=e>=a,o=r.find(i=>i.answer==="ask"),l=e>0?`Review try ${e} of ${a}.`:"";s?l=`The agents used all ${a} tries, so they need your OK.`:o?l=`${o.label} wants a person to decide.`:r.some(i=>i.outOfDate&&t.some(g=>g.reviewerKeys.includes(i.key)))&&(l="Some answers are about older code, so a new check may clear them.");let x=d===1?"Fix this problem":`Fix all ${d}`,p=d===1?"Approve and fix it":`Approve and fix all ${d}`;return{lead:`Fix ${ee(d,"problem")}, then check again.`,sub:l,workingLead:`Fixing ${ee(d,"problem")} now.`,workingSub:"This card updates after the next check.",primary:{id:"fix_all",label:s?p:x,prompt:Ht(t,{outOfTries:s,maxReviewRounds:a})},secondary:{id:"toggle_problems",labelClosed:d===1?"See the problem":"See the problems",labelOpen:d===1?"Hide the problem":"Hide the problems"}}}function Kt({state:r,problems:t}){return{lead:"Run the check on your latest code.",sub:r==="stale"?"The old answers stay in the full report.":"",workingLead:"Checking your latest code now.",workingSub:"This card updates when the reviewers finish.",primary:{id:"check_again",label:r==="stale"?"Check again":"Start the check"},secondary:t.length>0?{id:"toggle_problems",labelClosed:"See the old notes",labelOpen:"Hide the old notes"}:null}}function qt({files:r,checks:t,noteCount:e,absent:a,touchesGov:d}){let s=r.priorityFiles.length,o="";a?o=`${a.label} has not checked it yet.`:t.open.length>0?o=t.open[0]:e>0?o=`The reviewers left ${ee(e,"note")}.`:d&&s===1?o="It is the one that touches those limits.":d&&s>1&&(o=`These are the ${s} that touch those limits.`);let l="the changes",x={id:"full_report",label:"Full report"};return s>0?(l=ee(s,"file"),x={id:"read_files",label:s===1?"Read the file":`Read the ${s} files`}):e>0&&(l=ee(e,"note"),x={id:"read_notes",label:e===1?"Read the note":`Read the ${e} notes`}),{lead:`Read ${l}, then approve.`,sub:o,workingLead:"Waiting for your approval.",workingSub:"",primary:x,secondary:{id:"approve",label:"Approve"}}}function Vt({noteCount:r}){return{lead:r>0?"Nothing you must fix.":"Nothing to fix.",sub:"Open the pull request when you are ready.",workingLead:"Ready to open.",workingSub:"",primary:{id:"open_pr",label:"Open the pull request"},secondary:null}}function Ve(r,{snapshotBadge:t=null}={}){let e=r?.viewModel,a=e.decision?.mode||"policy_gate",d=Array.isArray(e.signals)?e.signals:[],s=!!(e.trustSummary?.category==="governance"||d.some($=>$.id==="touches_governance")),o=!!(s||e.security?.attached||d.some($=>$.id==="security_failed"||$.id==="bundled_sidecar_permissions")),l=Array.isArray(e.missingMitigations)?e.missingMitigations:[],x={verifier:e.verifier?{attached:!!e.verifier.attached,status:e.verifier.verdict||(e.verifier.attached?"PENDING":"NOT RUN"),tone:e.verifier.verdictTone||"neutral",stale:!!e.verifier.stale,blockingCount:Number(e.verifier.counts?.important??0),totalCount:Number(e.verifier.counts?.all??0)}:{},critic:e.critic?{attached:!!e.critic.attached,status:e.critic.position||(e.critic.attached?"PENDING":"NOT RUN"),tone:e.critic.tone||"neutral",stale:!!e.critic.stale,blockingCount:e.critic.position==="oppose"?1:0,totalCount:Array.isArray(e.critic.smells)?e.critic.smells.length:0}:{},security:e.security?{attached:!!e.security.attached,status:e.security.verdict||(e.security.attached?"PENDING":"OPTIONAL"),tone:e.security.tone||"neutral",stale:!!e.security.stale,blockingCount:Number(e.security.importantCount??0),totalCount:Number(e.security.counts?.all??0)}:{}},p=ge.map($=>{let W=e.reviewSummary?.axes?.[$.key]||x[$.key]||{};return{key:$.key,label:$.label,ringIndex:$.ringIndex,...gt($,W,{mode:a,freshness:e.header?.freshness,hasGovOrSecTrigger:o,missing:l}),plainSummary:de(W.plainSummary),summary:de(W.summary)}}),i=mt(a,p),g=Rt(e),c=Ft(e,{state:i,reviewers:p,failedChecks:g});for(let $ of p)$.matchingProblems=c.filter(W=>W.reviewerKeys.includes($.key)).length,$.clickable=$.matchingProblems>0;let k=Pt(e,{state:i,problems:c,touchesGov:s}),v=Ot(e,{failedChecks:g,missing:l}),C=e.intentStrip?.rollbackPlan||e.actions?.rollbackCommand||"git revert HEAD",w=c.filter($=>$.blocking),T=w.length>0?w.length:c.length,P=c.length-w.length,F=Number(e.header?.reviewRound??0),V=Number(e.header?.maxReviewRounds??3),O=String(e.header?.roundState||""),j=p.find($=>$.answer==="none"&&l.includes(`${$.key}_cleared`)),Z=lt[i],A;i==="blocked"?A=Wt({reviewers:p,blockingProblems:w,reviewRound:F,maxReviewRounds:V}):i==="your_turn"?((j||p.some($=>$.answer==="ask"||$.answer==="concerns"))&&(Z="Your turn to decide"),A=qt({files:k,checks:v,noteCount:P,absent:j,touchesGov:s})):i==="ready"?A=Vt({noteCount:P}):(i==="unchecked"&&p.some($=>$.attached&&$.answer!=="none")&&(Z="Not fully checked yet"),A=Kt({state:i,problems:c}));let z=e.header||{},I=e.decision||{},K=[{label:"Risk tier",value:`Tier ${z.riskTier??1} (${z.riskLabel||"medium"})`},{label:"Risk score",value:`${Number(I.inherentScore??0).toFixed(2)} -> ${Number(I.residualScore??0).toFixed(2)} (${I.residual||"medium"})`},{label:"Freshness",value:`${z.freshness||"unknown"} (${z.shortHead||"none"})`},{label:"Review round",value:`${F}/${V} (${O||"open"})`}];e.trustSummary?.line&&K.push({label:"Trust",value:e.trustSummary.line});let N=`PR Dossier: ${I.badge||a} (${Z}), Tier ${z.riskTier??1} (${z.riskLabel||"medium"}), freshness=${z.freshness||"unknown"}, inherent=${Number(I.inherentScore??0).toFixed(2)}, residual=${Number(I.residualScore??0).toFixed(2)}, problems=${c.length}, round=${F}/${V}.`;return{mode:a,state:i,headline:Z,subtitle:ht(e,t),whyText:It(e,{state:i,reviewers:p,problems:c,touchesGov:s}),howLead:jt(p),reviewers:p,problems:c,problemActionCount:T,noteCount:P,whatNext:A,footer:{files:k,checks:v,undo:C,undoLead:/^(?:git|gh)\s/.test(C)?"Run this to take the change back out.":"How to take the change back out.",fullReport:{canOpenFile:!!(e.actions?.canOpenPrReview&&e.actions?.prReviewUri),prReviewUri:e.actions?.prReviewUri||null,metrics:K,attachSummaryText:N}}}}function Ge(r,t){return r==="blocked"?"var(--pd-err)":r==="stale"||r==="notes"?"var(--pd-warn)":r==="passed"?t==="ready_to_ship"?"var(--pd-ok)":"var(--pd-ring-pass)":r==="skipped"?"var(--pd-ring-skip)":"var(--pd-ring-muted)"}function Ue(r,{working:t=!1,animateDraw:e=!0}={}){let{mode:a,state:d,reviewers:s}=r,o=s.some(c=>c.ringState==="blocked"),l=s.every(c=>c.ringState==="blocked"),x=s.every(c=>c.ringState==="stale"),p=s.every(c=>!c.attached),i;t?i="Checking the code now":l?i="Three open rings: all three reviewers said no":x?i="Three dashed rings: every review is out of date":a==="ready_to_ship"?i="Closed green rings with a filled center: safe to merge":d==="unchecked"&&p?i="Three grey rings: nobody has checked this change yet":d==="your_turn"&&s.every(c=>c.answer==="yes"||c.answer==="skipped")?i="Closed rings with an open center: waiting for your approval":i=`Reviewer rings: ${s.map(c=>`${c.label} ${c.statusText}`).join(", ")}`;let g=ne("svg",{class:"pd-hero-rings",width:104,height:104,viewBox:"0 0 104 104",fill:"none","stroke-width":6,role:"img","aria-label":i});return dt.forEach((c,k)=>{let C=s[k]?.ringState||"not_run",w={cx:52,cy:52,r:c.r,stroke:t?"var(--pd-err)":Ge(C,a)};t||C==="blocked"?(w["stroke-dasharray"]=c.openDash,w["stroke-linecap"]="round",(t||e)&&(w.class=t?c.turnCls:c.drawCls),w.style=`transform-origin: 52px 52px; transform: rotate(${c.rot}deg)`):C==="stale"&&(w["stroke-dasharray"]=c.staleDash,w["stroke-linecap"]="butt"),g.appendChild(ne("circle",w))}),!t&&a==="ready_to_ship"?g.appendChild(ne("circle",{cx:52,cy:52,r:7,fill:"var(--pd-ok)",stroke:"none"})):!t&&d==="your_turn"?g.appendChild(ne("circle",{cx:52,cy:52,r:6,stroke:"var(--pd-warn)","stroke-width":4,fill:"none"})):!t&&a==="defect_blocked"&&!o?g.appendChild(ne("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-err)","stroke-width":4.5,"stroke-dasharray":"32 12","stroke-linecap":"round",fill:"none",style:"transform-origin: 52px 52px; transform: rotate(-35deg)"})):!t&&d==="unchecked"&&p&&g.appendChild(ne("circle",{cx:52,cy:52,r:7,stroke:"var(--pd-warn)","stroke-width":4,"stroke-dasharray":"6 4",fill:"none"})),g}function Ee(r,t,e){let a=ne("svg",{class:"pd-mini-ring",width:28,height:28,viewBox:"0 0 28 28",fill:"none","stroke-width":2.4,"aria-hidden":"true"});return st.forEach((d,s)=>{let o=s===r,l={cx:14,cy:14,r:d.r,stroke:o?Ge(t,e):"var(--pd-ring-muted)"};o&&t==="blocked"?(l["stroke-dasharray"]=d.openDash,l["stroke-linecap"]="round",l.transform=`rotate(${d.rot} 14 14)`):o&&t==="stale"&&(l["stroke-dasharray"]=d.staleDash,l["stroke-linecap"]="butt"),a.appendChild(ne("circle",l))}),a}function Ye(r=!1){let t=ne("svg",{class:r?"pd-chev pd-chev-open":"pd-chev",width:16,height:16,viewBox:"0 0 16 16",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});return t.appendChild(ne("path",{d:"M6 3.5 10.5 8 6 12.5"})),t}var Qe=new WeakMap,Gt=new Set(["verifier","critic","security"]);function Re(r){if(typeof r!="string"||!r.trim())return!1;try{let t=new URL(r);return t.protocol==="file:"&&(t.hostname===""||t.hostname==="localhost")}catch{return!1}}function q(r,t,e){let a=n("button",r,t);return a.type="button",typeof e=="function"&&a.addEventListener("click",e),a}function Xe(r){typeof r?.scrollIntoView=="function"&&r.scrollIntoView({behavior:"smooth",block:"nearest"})}function _e(r,t,e){let a=typeof r?.querySelectorAll=="function"?r.querySelectorAll("button"):[];for(let d of a)if(d?.getAttribute?.(t)===e&&typeof d.focus=="function"){d.focus();return}}function ue(r,t,e={},{snapshotBadge:a=null}={}){let d=r||(typeof document<"u"?document.getElementById("app"):null);if(!d)return;if(!t?.evidence){ie("AStack PR Dossier","Could not compile PR dossier.",d);return}if(!t?.viewModel){ie("AStack PR Dossier","Dossier view model unavailable. Re-run /pre-pr.",d);return}let s=e?.stateKey||d,o=Qe.get(s);o||(o={panel:null,pick:-1,who:null,working:!1,copiedKey:null,showAllFiles:!1,showDropped:!1,appliedInitialAxis:null,animatedHero:!1,lastDataStamp:null,keyCleanup:null},Qe.set(s,o));let l=Ve(t,{snapshotBadge:a}),x=`${t?.viewModel?.header?.shortHead||""}:${l.mode}:${l.problems.length}:${e?.mode||""}:${a?.label||""}`;o.lastDataStamp!==null&&o.lastDataStamp!==x&&(o.working=!1,o.pick=-1,o.panel=null,o.who=null),o.lastDataStamp=x;let p=!e?.readOnly&&!a&&e?.mode!=="static",i=!a&&e?.mode!=="static";e?.initialAxis&&e.initialAxis!==o.appliedInitialAxis&&(o.appliedInitialAxis=e.initialAxis,Gt.has(e.initialAxis)&&(o.panel="problems",o.who=e.initialAxis,o.pick=-1)),typeof o.keyCleanup=="function"&&(o.keyCleanup(),o.keyCleanup=null);let g=u=>e?.setStatus?e.setStatus(u):U(u,d),c=()=>ue(d,t,e,{snapshotBadge:a}),k=e?.hostCaps||{},v=null,C=u=>{let h=o.panel===u?null:u;o.panel=h,o.who=null,o.pick=-1,o.copiedKey=null,v=h,c()},w=()=>{o.panel="problems",o.who=null,o.pick=-1,o.copiedKey=null,v="problems",c(),_e(d,"data-pd-prob-idx","0")},T=async(u,h)=>{let b="",f=await h(S=>{b=S});o.copiedKey=f?u:null,c(),b&&g(b)},P=u=>{o.panel==="problems"&&o.who===u&&!o.working?o.who=null:(o.panel="problems",o.who=u,o.working=!1,v="problems"),o.pick=-1,o.copiedKey=null,c()},F=async(u,h,b)=>{let f="",S=await Ie(u,{actions:e,setStatus:B=>{f=B,g(B)},label:h,manualOnly:!0});if(S?.mode==="sent"&&S?.ok){o.working=!0,o.panel=null,o.who=null,o.pick=-1,o.copiedKey=null,c();return}o.copiedKey=S?.copied?b:null,c(),f&&g(f)},V=(u,h,b,f)=>{if(i&&Re(u)&&typeof e?.openFile=="function"){e.openFile(u,h,b||1);return}T(f,S=>X(`${h}:${b||1}`,"file path",S))},O=n("section","pd-card");O.setAttribute("aria-label","AStack PR dossier");let j=n("div","pd-row pd-header");j.appendChild(Ue(l,{working:o.working,animateDraw:!o.animatedHero})),o.animatedHero=!0;let Z=n("div","pd-title-wrap");Z.appendChild(n("h1","pd-title",l.headline));let A=n("div","pd-subtitle");if(A.appendChild(n("span","",l.subtitle.prefix)),l.subtitle.detail&&A.appendChild(n("span",l.subtitle.mono?"pd-sub-mono":"pd-sub-text",l.subtitle.detail)),l.subtitle.snapshotBadge?.label){let u=pe(l.subtitle.snapshotBadge.tone);A.appendChild(n("span",`pd-snapshot-pill ${u}`.trim(),l.subtitle.snapshotBadge.label))}Z.appendChild(A),j.appendChild(Z),O.appendChild(j);let z=n("div","pd-row");z.appendChild(n("h2","pd-label pd-label-why","Why")),z.appendChild(n("p","pd-lead",l.whyText)),O.appendChild(z);let I=n("div","pd-row");I.appendChild(n("h2","pd-label","How we know"));let K=n("div","pd-how-body");K.appendChild(n("p","pd-how-lead",l.howLead));let N=n("div","pd-reviewers");for(let u of l.reviewers){let h=o.panel==="problems"&&o.who===u.key&&!o.working,b=n("span","pd-rev-text");if(b.appendChild(n("span","pd-rev-name",u.label)),b.appendChild(n("span","pd-rev-status",u.statusText)),u.clickable){let f=q(`pd-soft pd-rev-btn${h?" is-active":""}`,null,()=>P(u.key));f.setAttribute("data-pd-reviewer",u.key),f.setAttribute("aria-pressed",String(h)),f.setAttribute("aria-label",`${u.label} ${u.statusText.toLowerCase()}. Show what it found`),f.appendChild(Ee(u.ringIndex,u.ringState,l.mode)),f.appendChild(b),N.appendChild(f)}else{let f=n("div","pd-rev-cell");f.setAttribute("data-pd-reviewer",u.key),f.appendChild(Ee(u.ringIndex,u.ringState,l.mode)),f.appendChild(b),N.appendChild(f)}}K.appendChild(N),I.appendChild(K),O.appendChild(I);let $=n("div","pd-row");$.appendChild(n("h2","pd-label pd-label-next","What next"));let W=n("div","pd-next-body");if(o.working){let u=n("div","pd-next-copy");u.setAttribute("role","status"),u.appendChild(n("p","pd-next-lead",l.whatNext.workingLead)),l.whatNext.workingSub&&u.appendChild(n("p","pd-next-sub",l.whatNext.workingSub)),W.appendChild(u);let h=n("div","pd-btn-row"),b=q("pd-soft pd-btn","Stop",()=>{o.working=!1,c()});h.appendChild(b),W.appendChild(h)}else{let u=n("div","pd-next-copy");u.appendChild(n("p","pd-next-lead",l.whatNext.lead)),l.whatNext.sub&&u.appendChild(n("p","pd-next-sub",l.whatNext.sub)),W.appendChild(u);let h=n("div","pd-btn-row"),b=l.whatNext.primary,f=b.id==="fix_all"||b.id==="check_again"||b.id==="open_pr";if(p||!f){let B=b.label;b.id==="fix_all"&&o.copiedKey==="fix"?B="Fix prompt copied":b.id==="check_again"&&o.copiedKey==="check"?B="Check prompt copied":b.id==="open_pr"&&o.copiedKey==="open_pr"&&(B="Prompt copied");let D=q("pd-go pd-btn",B,()=>{if(b.id==="fix_all")F(b.prompt||"/astack-mode Fix the verified blocking findings and re-verify on HEAD.","/astack-mode fix prompt","fix");else if(b.id==="check_again")F("/pre-pr Re-compile PR dossier and verify HEAD.","/pre-pr","check");else if(b.id==="read_files"){let G=l.footer.files.priorityFiles;i&&G.length===1&&Re(G[0].uri)&&typeof e?.openFile=="function"?e.openFile(G[0].uri,G[0].path,G[0].line||1):(o.panel="files",o.who=null,o.pick=-1,v="files",c())}else b.id==="read_notes"?w():b.id==="full_report"?C("report"):b.id==="open_pr"&&F("/astack-mode Open the pull request for this verified branch.","open PR prompt","open_pr")});D.setAttribute("data-pd-action",b.id),h.appendChild(D)}let S=l.whatNext.secondary;if(S){if(S.id==="toggle_problems"){let B=o.panel==="problems",D=q("pd-soft pd-btn pd-btn-outline",B?S.labelOpen:S.labelClosed,()=>C("problems"));D.setAttribute("data-pd-panel-trigger","problems"),D.setAttribute("aria-expanded",String(B)),h.appendChild(D)}else if(S.id==="approve"&&p){let B=o.copiedKey==="approve"?"Approval copied":S.label,D=q("pd-soft pd-btn pd-btn-outline",B,()=>{F("Approved after reviewing the PR dossier. Ready to merge or open the pull request.","PR approval","approve")});D.setAttribute("data-pd-action","approve"),h.appendChild(D)}}h.children.length>0&&W.appendChild(h)}$.appendChild(W),O.appendChild($);let Y=null;if(o.panel==="problems"&&!o.working){let u=n("div","pd-problems");u.setAttribute("data-pd-panel","problems"),Y=u;let h=l.problems.filter(b=>!o.who||b.reviewerKeys.includes(o.who));if(o.who){let b=l.reviewers.find(G=>G.key===o.who)?.label||o.who,f=h.filter(G=>G.blocking).length,S=h.length-f,B=n("div","pd-filter-bar");B.appendChild(n("p","pd-filter-text",f>0?`${b} found ${f} of the ${l.problemActionCount}`:`${b} left ${S} ${S===1?"note":"notes"}`));let D=q("pd-quiet pd-inline-btn","Show all",()=>{o.who=null,o.pick=-1,c()});D.setAttribute("data-pd-action","clear_filter"),B.appendChild(D),u.appendChild(B)}if(h.length===0)u.appendChild(n("p","pd-empty","No matching problems in this view."));else{let b=h.some(f=>f.blocking);l.problems.forEach((f,S)=>{if(o.who&&!f.reviewerKeys.includes(o.who))return;b&&!f.blocking&&(b=!1,u.appendChild(n("p","pd-prob-split","Smaller notes. These do not block the merge.")));let B=o.pick===S,D=n("div","pd-prob-item"),G=q("pd-soft pd-prob-btn",null,()=>{o.pick=o.pick===S?-1:S,o.copiedKey=null,c()});G.setAttribute("data-pd-prob-idx",String(S)),G.setAttribute("aria-expanded",String(B));let oe=n("span","pd-prob-head");if(oe.appendChild(n("span","pd-prob-title",f.title)),oe.appendChild(n("span","pd-prob-by",f.by)),G.appendChild(oe),G.appendChild(Ye(B)),D.appendChild(G),B){let te=n("div","pd-prob-detail");te.appendChild(n("span","pd-detail-key","The fix")),te.appendChild(n("span","pd-detail-val",f.fix)),te.appendChild(n("span","pd-detail-key","In the code"));let se=n("span","pd-detail-code-col");f.sources.forEach((Q,J)=>{let le=n("span","pd-source");if(Q.label&&f.sources.length>1&&le.appendChild(n("span","pd-source-name",Q.label)),le.appendChild(n("span","pd-detail-tech",Q.text)),Q.where){let Te=`p:${f.id}:${J}`,tt=o.copiedKey===Te?"Path copied":Q.where,ze=q("pd-quiet pd-where-btn",tt,()=>{V(Q.uri,Q.file,Q.line,Te)});ze.title=Q.fullWhere||Q.where,le.appendChild(ze)}se.appendChild(le)}),te.appendChild(se),D.appendChild(te)}u.appendChild(D)})}O.appendChild(u)}let L=n("footer","pd-footer"),m=n("nav","pd-nav");m.setAttribute("aria-label","More about this change");let y=q(`pd-quiet pd-nav-btn${o.panel==="files"?" is-active":""}`,l.footer.files.label,()=>C("files"));y.setAttribute("data-pd-panel-trigger","files"),y.setAttribute("aria-expanded",String(o.panel==="files"));let E=q(`pd-quiet pd-nav-btn${o.panel==="checks"?" is-active":""}`,"Checks",()=>C("checks"));E.setAttribute("data-pd-panel-trigger","checks"),E.setAttribute("aria-expanded",String(o.panel==="checks"));let _=q(`pd-quiet pd-nav-btn${o.panel==="undo"?" is-active":""}`,"Undo",()=>C("undo"));_.setAttribute("data-pd-panel-trigger","undo"),_.setAttribute("aria-expanded",String(o.panel==="undo"));let R=q(`pd-quiet pd-nav-btn pd-nav-right${o.panel==="report"?" is-active":""}`,"Full report",()=>C("report"));R.setAttribute("data-pd-panel-trigger","report"),R.setAttribute("aria-expanded",String(o.panel==="report")),m.append(y,E,_,R),L.appendChild(m);let M=null;if(o.panel==="files"){let u=n("div","pd-drawer");u.setAttribute("data-pd-panel","files"),M=u,u.appendChild(n("p","pd-drawer-lead",l.footer.files.summary));let{priorityFiles:h,otherFiles:b}=l.footer.files;if(h.length>0){let f=n("div","pd-file-list");for(let S of h){let B=n("div","pd-file-row"),D=q("pd-quiet pd-file-btn",S.name,()=>{V(S.uri,S.path,S.line,`f:${S.path}`)});D.title=S.path,B.appendChild(D),B.appendChild(n("span","pd-file-note",S.note)),f.appendChild(B)}u.appendChild(f)}if(b.length>0){if(h.length===0||o.showAllFiles){let f=n("div","pd-file-list");for(let S of b){let B=n("div","pd-file-row"),D=q("pd-quiet pd-file-btn",S.name,()=>{V(S.uri,S.path,S.line,`f:${S.path}`)});D.title=S.path,B.appendChild(D),B.appendChild(n("span","pd-file-note",`+${S.additions}/-${S.deletions}`)),f.appendChild(B)}u.appendChild(f)}if(h.length>0){let f=q("pd-quiet pd-inline-btn",o.showAllFiles?`Hide other ${b.length} clean files`:`Show other ${b.length} clean files`,()=>{o.showAllFiles=!o.showAllFiles,c()});u.appendChild(f)}}L.appendChild(u)}else if(o.panel==="checks"){let u=n("div","pd-drawer");if(u.setAttribute("data-pd-panel","checks"),M=u,u.appendChild(n("p","pd-drawer-lead",l.footer.checks.lead)),l.footer.checks.sub&&u.appendChild(n("p","pd-drawer-sub",l.footer.checks.sub)),l.footer.checks.trustLine&&u.appendChild(n("p","pd-drawer-sub",l.footer.checks.trustLine)),l.footer.checks.dropped.length>0){let h=q("pd-quiet pd-inline-btn",o.showDropped?`Hide ruled-out claims (${l.footer.checks.dropped.length})`:`Checked and ruled out (${l.footer.checks.dropped.length})`,()=>{o.showDropped=!o.showDropped,c()});if(h.setAttribute("aria-expanded",String(o.showDropped)),u.appendChild(h),o.showDropped){let b=n("ul","pd-dropped-list");for(let f of l.footer.checks.dropped){let S=n("li");S.append(n("strong","",f.claim),document.createTextNode(`: ${f.reason}`)),b.appendChild(S)}u.appendChild(b)}}L.appendChild(u)}else if(o.panel==="undo"){let u=n("div","pd-drawer");u.setAttribute("data-pd-panel","undo"),M=u,u.appendChild(n("p","pd-drawer-lead",l.footer.undoLead));let h=n("div","pd-undo-box");h.appendChild(n("code","pd-undo-code",l.footer.undo));let b=q("pd-quiet pd-undo-copy",o.copiedKey==="undo"?"Copied":"Copy",()=>{T("undo",f=>X(l.footer.undo,"undo command",f))});h.appendChild(b),u.appendChild(h),L.appendChild(u)}else if(o.panel==="report"){let u=n("div","pd-drawer");u.setAttribute("data-pd-panel","report"),M=u;let h=n("div","pd-report-grid");for(let f of l.footer.fullReport.metrics)h.appendChild(n("span","pd-detail-key",f.label)),h.appendChild(n("span","pd-report-val",f.value));u.appendChild(h);let b=n("div","pd-btn-row");if(i&&l.footer.fullReport.canOpenFile&&Re(l.footer.fullReport.prReviewUri)&&typeof e?.openFile=="function"){let f=q("pd-soft pd-btn pd-btn-outline pd-btn-sm","Open pr-review.md",()=>e.openFile(l.footer.fullReport.prReviewUri,"pr-review.md"));f.setAttribute("data-pd-action","open_pr_review"),b.appendChild(f)}if(p&&k?.updateModelContext&&typeof e?.updateModelContext=="function"){let f=q("pd-soft pd-btn pd-btn-outline pd-btn-sm",o.copiedKey==="ctx"?"Summary attached":"Attach summary to chat",async()=>{try{await e.updateModelContext(l.footer.fullReport.attachSummaryText),o.copiedKey="ctx",g("Attached dossier summary to your next message."),c()}catch(S){g(`Could not attach context: ${S.message}`)}});f.setAttribute("data-pd-action","attach_summary"),b.appendChild(f)}b.children.length>0&&u.appendChild(b),L.appendChild(u)}if(O.appendChild(L),!e?.nested){let u=n("div","pd-status");u.id="status-line",u.setAttribute("role","status"),u.setAttribute("aria-live","polite"),O.appendChild(u)}if(typeof d.addEventListener=="function"&&typeof d.removeEventListener=="function"){let u=h=>{if(h.key==="Escape"){if(o.panel==="problems"&&o.pick>=0){h.preventDefault(),h.stopPropagation();let b=o.pick;o.pick=-1,c(),_e(d,"data-pd-prob-idx",String(b))}else if(o.panel){h.preventDefault(),h.stopPropagation();let b=o.panel;o.panel=null,o.who=null,o.pick=-1,c(),_e(d,"data-pd-panel-trigger",b)}}};d.addEventListener("keydown",u),o.keyCleanup=()=>d.removeEventListener("keydown",u)}d.replaceChildren(O),v==="problems"&&Y?Xe(Y):v&&M&&Xe(M)}function Ze(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;if(!t||!t.scope){ie("AStack Trust Status","Trust diagnostics unavailable.",a);return}let d=t.scope,s=t.trust,o=t.calibration,l=n("div","shell"),x=n("div","hdr");x.appendChild(n("h2","title","AStack Trust & Pipeline Status"));let p=n("div","badges"),i=d.kind==="enrolled_repo"?"ok":d.kind==="git_unregistered"?"warn":"";if(p.appendChild(n("span",`pill ${i}`.trim(),d.kind)),t.freshness&&p.appendChild(n("span",`pill ${t.freshness==="fresh"?"ok":"warn"}`,`Freshness: ${t.freshness}`)),p.appendChild(n("span","pill",`${t.receiptCount??0} receipt(s)`)),x.appendChild(p),l.appendChild(x),d.kind==="non_repo"){let g=n("div","card");g.appendChild(n("p","empty","Non-git workspace: AStack Earned Trust and receipt gates are inactive.")),l.appendChild(g)}else{let g=n("div","card");if(g.appendChild(n("h3","card-title","Repository Trust Summary")),s?(g.appendChild(n("div","row",`Repo ID: ${d.repoId||"unknown"}`)),g.appendChild(n("div","row",`Auto Mode: ${s.beastOn?"ON":"OFF"} \xB7 Promotion: ${s.promotionMode||"manual"}`)),g.appendChild(n("div","row",`Chain Valid: ${s.chainValid?"valid":"BROKEN"}${s.frozen?" (FROZEN at L0)":""}`))):g.appendChild(n("div","row muted",`Git repository (${d.repoId||"unregistered"}) \xB7 Policy present: ${t.policyPresent?"yes":"no"}`)),l.appendChild(g),o?.byCategory&&Object.keys(o.byCategory).length>0){let c=n("div","card");c.appendChild(n("h3","card-title","Category Trust Matrix"));let k=n("table","matrix-table"),v=document.createElement("thead"),C=document.createElement("tr");for(let T of["Category","Level","Ceiling","EMA","Brier","Clean/Edit/Revert"])C.appendChild(n("th","",T));v.appendChild(C),k.appendChild(v);let w=document.createElement("tbody");for(let[T,P]of Object.entries(o.byCategory)){let F=document.createElement("tr");F.appendChild(n("td","mono",T)),F.appendChild(n("td","",`L${P.level}`)),F.appendChild(n("td","",`L${P.ceiling}`)),F.appendChild(n("td","num",Number(P.score??0).toFixed(2))),F.appendChild(n("td","num",Number(P.brier??0).toFixed(3))),F.appendChild(n("td","num",`${P.clean??0}/${P.edited??0}/${P.reverted??0}`)),w.appendChild(F)}k.appendChild(w),c.appendChild(k),l.appendChild(c)}}if(!e?.nested){let g=n("div","status-line");g.id="status-line",l.appendChild(g)}a.replaceChildren(l)}var et=[{id:"rail",label:"Rail & Intent"},{id:"commands",label:"Commands"},{id:"findings",label:"PR Findings"},{id:"topology",label:"Boundaries Topology"},{id:"doctor",label:"Doctor & Trust"}],Ut=new Set(et.map(r=>r.id));function Yt(r,t){if(!t)return!1;let e=r.toLowerCase(),a=String(t).trim().toLowerCase();if(!a)return!1;if(e===a)return!0;let d=a.match(/^([1-6])\b/);return d?e.startsWith(`${d[1]}.`):a==="plan"||a.includes("investigate")||a.includes("understand")?e.startsWith("2."):a==="build"?e.startsWith("3."):a==="review"||a==="pre-pr"?e.startsWith("5."):a==="ship"||a.includes("merge")?e.startsWith("6."):e.includes(a)}var Qt=["1. Understand & Align","2. Implementation Plan","3. Build & Guard","4. Clean & Harden","5. Live Proof & AI Review","6. Visual PR Review & Merge"],Je=new WeakMap;function me(r,t={},e={}){let a=r||document.getElementById("app");if(!a)return;let d=i=>e?.setStatus?e.setStatus(i):U(i,a),s=e?.hostCaps||{},o=Je.get(a);o||(o={activeTab:"rail",lastRequestedTab:null,visibilityHandler:null},Je.set(a,o)),typeof t?.tab=="string"&&Ut.has(t.tab)&&t.tab!==o.lastRequestedTab&&(o.activeTab=t.tab,o.lastRequestedTab=t.tab);let l=()=>({...t?.workspaceDir?{cwd:t.workspaceDir}:{},...t?.artifactDir?{artifactDir:t.artifactDir}:{},...t?.conversationId?{conversationId:t.conversationId}:{},...t?.stage?{stage:t.stage}:{}});typeof document<"u"&&(o.visibilityHandler&&(document.removeEventListener("visibilitychange",o.visibilityHandler),o.visibilityHandler=null),typeof e?.callTool=="function"&&e?.mode!=="static"&&e?.mode!=="sidecar"&&(o.visibilityHandler=()=>{if(document.visibilityState==="visible"){let i=document.activeElement;if(i&&typeof a.contains=="function"&&a.contains(i)&&["INPUT","TEXTAREA","SELECT"].includes(i.tagName))return;e.callTool("get_workbench_state",l()).then(c=>{c?.structuredContent&&me(a,c.structuredContent,e)}).catch(()=>{})}},document.addEventListener("visibilitychange",o.visibilityHandler)));let x=async()=>{if(typeof e?.callTool=="function"){d("Refreshing Workbench state...");try{let i=await e.callTool("get_workbench_state",l());i?.structuredContent&&(me(a,i.structuredContent,e),d("Workbench refreshed."))}catch(i){d(`Workbench refresh failed: ${i.message}`)}}},p=()=>{let i=n("div","shell");if(e?.embedHeader!==!1){let w=n("div","hdr");w.appendChild(n("h2","title","AStack Workbench"));let T=n("div","badges");if(t?.stage&&T.appendChild(n("span","pill ok",String(t.stage))),typeof t?.latencyMs=="number"&&T.appendChild(n("span","pill",`${t.latencyMs.toFixed(1)} ms (${t.cacheHit?"warm":"cold"})`)),typeof e?.callTool=="function"){let P=n("button","btn btn-sm","Refresh");P.type="button",P.addEventListener("click",x),T.appendChild(P)}w.appendChild(T),i.appendChild(w)}let g=n("div","tabs");for(let w of et){let T=n("button",`tab ${o.activeTab===w.id?"active":""}`,w.label);T.type="button",T.addEventListener("click",()=>{o.activeTab=w.id,p()}),g.appendChild(T)}i.appendChild(g);let c=n("div"),k={...e,nested:!0,stateKey:a,onRequestRedraw:p,setStatus:d};if(o.activeTab==="rail"){let w=n("div","card");w.appendChild(n("h3","card-title","6-Stage Pipeline Rail"));let T=String(t?.stage||"");for(let V of Qt){let O=Yt(V,T),j=n("div","row");j.appendChild(n("span",O?"banner-title":"muted",V)),j.appendChild(n("span",`pill ${pe(O?"ok":"")}`.trim(),O?"ACTIVE":"READY")),w.appendChild(j)}c.appendChild(w);let P=n("div");ve(P,t?.commands||{},k,{compact:!0,onOpenAll:()=>{o.activeTab="commands",p()}}),c.appendChild(P);let F=n("div");Pe(F,t?.intent||{},k),c.appendChild(F)}else if(o.activeTab==="commands")ve(c,t?.commands||{},k,{compact:!1});else if(o.activeTab==="findings")ue(c,t?.dossier||{},k);else if(o.activeTab==="topology")Le(c,t?.audit||{},k);else if(o.activeTab==="doctor"){let w=n("div");ye(w,t?.doctor||{},k);let T=n("div");Ze(T,t?.trustStatus||{},k),c.append(w,T)}i.appendChild(c);let v=n("div","actions");if(s?.updateModelContext&&typeof e?.updateModelContext=="function"){let w=n("button","btn","Sync Context to Model");w.type="button",w.addEventListener("click",async()=>{let T=t?.dossier?.viewModel?.reviewSummary?.blockingCount??0,P=t?.audit?.ok??!0;try{let F=await e.updateModelContext(`AStack Workbench: stage=${t?.stage||"active"}, blockingFindings=${T}, archAuditOk=${P}`);if(F&&F.isError===!0)throw new Error(F.errorMessage||"Host rejected context update");d("Synced workbench summary to next chat turn.")}catch(F){d(`Could not sync context: ${F?.message||"host error"}`)}}),v.appendChild(w)}if(typeof e?.toggleAuxPane=="function"){let w=n("button","btn","Toggle Panel");w.type="button",w.addEventListener("click",()=>e.toggleAuxPane({action:"toggle"})),v.appendChild(w)}v.children.length>0&&i.appendChild(v);let C=n("div","status-line");C.id="status-line",i.appendChild(C),a.replaceChildren(i)};p()}globalThis.AStackWorkbench={render:me,renderPrDossier:ue,BASE_THEME_CSS:Be,PR_DOSSIER_CSS:Fe};})();
