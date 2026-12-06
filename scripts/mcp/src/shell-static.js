import { renderErrorCard, renderStatus } from "./dom.js";
import { render as renderPrDossier } from "./views/pr-dossier.js";
import { render as renderArchAudit } from "./views/arch-audit.js";

const STATIC_RENDERERS = {
  "pr-dossier": renderPrDossier,
  "arch-audit": renderArchAudit,
};

function bootStatic() {
  const root = document.getElementById("app");
  if (!root) return;
  const dataEl = document.getElementById("astack-data");
  const meta = document.querySelector('meta[name="astack-view"]');
  const viewId = meta?.getAttribute("content")?.trim() || "pr-dossier";
  const renderFn = STATIC_RENDERERS[viewId];
  if (!renderFn) {
    renderErrorCard("AStack Static Report", `Unsupported static view "${viewId}".`, root);
    return;
  }
  let payload = null;
  try {
    payload = JSON.parse(dataEl?.textContent || "null");
  } catch (err) {
    renderErrorCard("AStack Static Report", `Could not parse embedded JSON payload: ${err.message}`, root);
    return;
  }
  const actions = {
    mode: "static",
    hostCaps: {},
    setStatus: (msg) => renderStatus(msg, root),
  };
  renderFn(root, payload, actions);
}

if (typeof document !== "undefined") {
  bootStatic();
}
