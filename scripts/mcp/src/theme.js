import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";

export const PASS_THROUGH_SCHEMA = {
  "~standard": {
    version: 1,
    vendor: "astack",
    validate: (value) => ({ value }),
  },
};

export const BASE_THEME_CSS = `
  :root {
    color-scheme: light dark;
    --bg: var(--color-background-primary, #ffffff);
    --bg-2: var(--color-background-secondary, #f5f6f8);
    --bg-3: var(--color-background-tertiary, #eceef2);
    --fg: var(--color-text-primary, #1b1d21);
    --fg-muted: var(--color-text-secondary, #5a6069);
    --fg-faint: var(--color-text-tertiary, #828993);
    --border: var(--color-border-primary, rgba(27, 29, 33, 0.14));
    --accent: var(--color-ring-primary, #2563eb);
    --ok: var(--color-text-success, #16a34a);
    --ok-bg: var(--color-background-success, rgba(22, 163, 74, 0.12));
    --warn: var(--color-text-warning, #b45309);
    --warn-bg: var(--color-background-warning, rgba(180, 83, 9, 0.12));
    --err: var(--color-text-danger, #dc2626);
    --err-bg: var(--color-background-danger, rgba(220, 38, 38, 0.12));
    --font: var(--font-sans, system-ui, -apple-system, sans-serif);
    --mono: var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  }
  :root[data-theme="dark"] {
    --bg: var(--color-background-primary, #131519);
    --bg-2: var(--color-background-secondary, #1a1d23);
    --bg-3: var(--color-background-tertiary, #232730);
    --fg: var(--color-text-primary, #eef0f4);
    --fg-muted: var(--color-text-secondary, #a2a8b4);
    --fg-faint: var(--color-text-tertiary, #747b87);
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
  html, body { margin: 0; padding: 0; background: var(--bg); color: var(--fg); font-family: var(--font); font-size: 13px; line-height: 1.45; }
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
  .btn:focus-visible, .tab:focus-visible, .link-btn:focus-visible, summary:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; border-radius: 4px; }
  .btn:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn.primary { background: color-mix(in srgb, var(--accent) 16%, var(--bg)); border-color: color-mix(in srgb, var(--accent) 45%, var(--border)); }
  .link-btn { appearance: none; border: 0; background: transparent; color: var(--accent); font-family: var(--mono); font-size: 12px; font-variant-numeric: tabular-nums; padding: 0; cursor: pointer; text-align: left; word-break: break-all; transition: color 0.12s ease; }
  .link-btn:hover { text-decoration: underline; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .status-line { font-size: 11.5px; color: var(--fg-muted); min-height: 16px; }
  .muted { color: var(--fg-muted); }
  .mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
  .num { font-variant-numeric: tabular-nums; }
  .axis-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  @media (min-width: 820px) { .axis-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  @media (max-width: 340px) { .axis-grid { grid-template-columns: 1fr; } }
  .axis-card { background: var(--bg-2); border: 1px solid var(--border); border-radius: 7px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px; font-variant-numeric: tabular-nums; min-width: 0; }
  .axis-card.ok { border-color: color-mix(in srgb, var(--ok) 34%, var(--border)); }
  .axis-card.warn { border-color: color-mix(in srgb, var(--warn) 36%, var(--border)); }
  .axis-card.err { border-color: color-mix(in srgb, var(--err) 40%, var(--border)); }
  .axis-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 6px; }
  .axis-label { font-size: 11px; font-weight: 600; color: var(--fg-muted); text-transform: uppercase; letter-spacing: 0.03em; white-space: nowrap; }
  .axis-sub { font-size: 11.5px; color: var(--fg-muted); line-height: 1.35; }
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
`;

export function domEl(tag, cls = "", text = null) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== null && text !== undefined) node.textContent = String(text);
  return node;
}

export function applyContextTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

export function renderStatus(msg) {
  let el = document.getElementById("status-line");
  if (!el) {
    const root = document.getElementById("app");
    if (!root) return;
    const shell = root.querySelector(".shell") || root.appendChild(domEl("div", "shell"));
    el = domEl("div", "status-line");
    el.id = "status-line";
    shell.appendChild(el);
  }
  el.textContent = msg || "";
}

export function renderErrorCard(title, message) {
  const root = document.getElementById("app");
  if (!root) return;
  const shell = domEl("div", "shell");
  const hdr = domEl("div", "hdr");
  hdr.appendChild(domEl("h2", "title", title));
  const badges = domEl("div", "badges");
  badges.appendChild(domEl("span", "pill err", "ERROR"));
  hdr.appendChild(badges);
  const card = domEl("div", "card");
  card.appendChild(domEl("p", "muted", message));
  shell.append(hdr, card);
  root.replaceChildren(shell);
}

export async function openFileInSidePane(app, fileUri, setStatus) {
  if (!fileUri) return;
  try {
    const res = await app.request(
      { method: "com.google.antigravity/toggle-aux-pane", params: { tabType: "fileView", uri: fileUri } },
      PASS_THROUGH_SCHEMA,
    );
    if (res?.isError && setStatus) {
      setStatus(`File path copied: ${fileUri}`);
    }
  } catch (err) {
    if (setStatus) {
      setStatus(err?.code === -32601 ? `Side pane open unsupported by host (${fileUri})` : `Could not open ${fileUri}`);
    }
  }
}

export function bootMcpApp(appName, { onInput, onResult, onCancel, onHostChange } = {}) {
  const app = new App({ name: appName, version: "0.4.0" }, {}, { autoResize: true });

  app.ontoolinput = (params) => onInput?.(params?.arguments ?? {}, app);
  app.ontoolresult = (result) => onResult?.(result, app);
  app.ontoolcancelled = (params) => onCancel?.(params?.reason ?? "Cancelled", app);
  app.onhostcontextchanged = (ctx) => {
    applyContextTheme(ctx);
    onHostChange?.(ctx, app);
  };

  return {
    app,
    connect: async () => {
      await app.connect();
      const ctx = app.getHostContext();
      applyContextTheme(ctx);
      onHostChange?.(ctx, app);
      return {
        capabilities: app.getHostCapabilities(),
        context: ctx,
      };
    },
  };
}
