import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_PLACEHOLDER = "__ASTACK_DATA__";
export const NOSCRIPT_PLACEHOLDER = "__ASTACK_NOSCRIPT__";
export const TITLE_PLACEHOLDER = "__ASTACK_TITLE__";

/**
 * Escapes JSON safely for embedding inside `<script type="application/json">` without closing tags or U+2028/U+2029 breaks.
 */
export function serializeSafeJsonForScript(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Escapes HTML special characters for safe inclusion inside `<title>` and `<noscript><pre>`.
 */
export function escapeHtml(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Renders a self-contained offline HTML artifact using committed zero-SDK static templates.
 */
export function renderStaticHtml({
  viewId,
  payload,
  markdownFallback = "",
  title = null,
  uiDir = path.join(__dirname, "ui"),
} = {}) {
  if (!viewId || !/^[a-z0-9-]+$/i.test(viewId)) {
    throw new Error(`Invalid static viewId: ${viewId}`);
  }
  const tplPath = path.join(uiDir, `static-${viewId}.html`);
  if (!fs.existsSync(tplPath)) {
    throw new Error(`Missing static HTML template for view "${viewId}": ${tplPath}. Run \`node --run build:mcp-ui\`.`);
  }
  const tpl = fs.readFileSync(tplPath, "utf8");
  const safeJson = serializeSafeJsonForScript(payload);
  const safeNoScript = escapeHtml(markdownFallback || "");
  const resolvedTitle = escapeHtml(title || (viewId === "arch-audit" ? "AStack Architecture Audit" : "AStack PR Dossier"));

  return tpl
    .replaceAll(TITLE_PLACEHOLDER, () => resolvedTitle)
    .replace(DATA_PLACEHOLDER, () => safeJson)
    .replace(NOSCRIPT_PLACEHOLDER, () => safeNoScript);
}
