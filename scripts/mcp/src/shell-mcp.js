import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";
import { domEl, renderErrorCard, renderStatus } from "./dom.js";
import { render as renderPrDossier } from "./views/pr-dossier.js";
import { render as renderArchAudit } from "./views/arch-audit.js";
import { render as renderTlaViewer } from "./views/tla-viewer.js";
import { render as renderProofViewer } from "./views/proof-viewer.js";
import { render as renderDoctor } from "./views/doctor.js";
import { render as renderTrust } from "./views/trust.js";
import { render as renderIntent } from "./views/intent.js";
import { render as renderControlTower } from "./views/control-tower.js";
import { render as renderWorkbench } from "./views/workbench.js";

export const PASS_THROUGH_SCHEMA = {
  "~standard": {
    version: 1,
    vendor: "astack",
    validate: (value) => ({ value }),
  },
};

const VIEW_SPECS = {
  "pr-dossier": {
    title: "AStack PR Dossier",
    loading: "Compiling PR review dossier...",
    fallbackError: "Could not compile PR dossier.",
    render: renderPrDossier,
  },
  "arch-audit": {
    title: "AStack Architecture Audit",
    loading: "Scanning repository architecture...",
    fallbackError: "Architecture audit failed.",
    render: renderArchAudit,
  },
  "tla-viewer": {
    title: "AStack TLA+ Viewer",
    loading: "Loading TLA+ specification...",
    fallbackError: "Could not load TLA+ specification.",
    render: renderTlaViewer,
  },
  "proof-viewer": {
    title: "AStack Proof Viewer",
    loading: "Verifying .astack-proof bundle...",
    fallbackError: "Could not load .astack-proof snapshot.",
    render: renderProofViewer,
  },
  "doctor": {
    title: "AStack Workspace Doctor",
    loading: "Running workspace diagnostics...",
    fallbackError: "Workspace doctor failed.",
    render: renderDoctor,
  },
  "trust": {
    title: "AStack Trust Status",
    loading: "Loading trust status...",
    fallbackError: "Could not read trust status.",
    render: renderTrust,
  },
  "intent": {
    title: "AStack Intent Card",
    loading: "Recording Intent Card...",
    fallbackError: "Could not declare Intent Card.",
    render: renderIntent,
  },
  "control-tower": {
    title: "AStack Control Tower",
    loading: "Loading AStack Control Tower...",
    fallbackError: "Could not load Control Tower state.",
    render: renderControlTower,
  },
  "workbench": {
    title: "AStack Workbench",
    loading: "Loading AStack Workbench...",
    fallbackError: "Could not load Workbench state.",
    render: renderWorkbench,
  },
};

export function decodeContentResult(res) {
  const item = Array.isArray(res?.contents) ? res.contents[0] : null;
  if (!item) return "";
  if (typeof item.text === "string") return item.text;
  if (typeof item.blob === "string") {
    const bin = atob(item.blob);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }
  return "";
}

export function applyContextTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

export async function openFileInSidePane(app, fileUri, setStatus = renderStatus) {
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
  const appVersion = typeof __ASTACK_VERSION__ === "string" ? __ASTACK_VERSION__ : "0.5.0";
  const app = new App({ name: appName, version: appVersion }, {}, { autoResize: true });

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

function getSelectedViewId() {
  const meta = typeof document !== "undefined" ? document.querySelector('meta[name="astack-view"]') : null;
  const candidate = meta?.getAttribute("content")?.trim();
  if (candidate && candidate !== "__ASTACK_VIEW__" && VIEW_SPECS[candidate]) {
    return candidate;
  }
  return "pr-dossier";
}

function buildActions(app, rawCaps, hostCtx, root) {
  const setStatus = (msg) => renderStatus(msg, root);
  return {
    mode: "mcp",
    hostCaps: {
      ...(rawCaps && typeof rawCaps === "object" ? rawCaps : {}),
      resourceWrite: Boolean(hostCtx?.["com.google.antigravity/resources"]?.write),
      resourceRead: Boolean(hostCtx?.["com.google.antigravity/resources"]?.read),
    },
    hostContext: hostCtx || {},
    setStatus,
    openFile: (uri) => openFileInSidePane(app, uri, setStatus),
    sendMessage: (text, opts = {}) =>
      app.sendMessage({
        role: "user",
        content: [{ type: "text", text }],
        ...(opts?.meta ? { _meta: opts.meta } : {}),
      }),
    updateModelContext: (text) =>
      app.updateModelContext({ content: [{ type: "text", text }] }),
    callTool: (name, args = {}) => app.callServerTool({ name, arguments: args }),
    readResource: (uri) => app.request({ method: "resources/read", params: { uri } }, PASS_THROUGH_SCHEMA),
    writeResource: (uri, text) =>
      app.request({ method: "com.google.antigravity/resources/write", params: { uri, text } }, PASS_THROUGH_SCHEMA),
    toggleAuxPane: (params) =>
      app.request({ method: "com.google.antigravity/toggle-aux-pane", params }, PASS_THROUGH_SCHEMA),
  };
}

function mountSelectedView() {
  const root = document.getElementById("app");
  if (!root) return;

  const viewId = getSelectedViewId();
  const spec = VIEW_SPECS[viewId];
  let latestData = null;
  let latestCaps = {};
  let latestCtx = {};
  let latestFile = { name: "Specification.tla", resourceUri: null };

  const currentActions = (app) => ({
    ...buildActions(app, latestCaps, latestCtx, root),
    onDataUpdate: (nextData) => {
      if (nextData && typeof nextData === "object") {
        latestData = nextData;
      }
    },
    onEdit: (nextSource) => {
      if (latestData && typeof latestData === "object") {
        latestData = { ...latestData, source: nextSource };
      }
    },
  });

  const handleTlaInput = (args, app) => {
    if (args?.file) {
      latestFile = {
        name: args.file.name || "Specification.tla",
        resourceUri: args.file.resourceUri || null,
      };
      latestData = { file: latestFile, source: latestData?.source || "" };
      spec.render(root, latestData, currentActions(app));
    }
  };

  const handleTlaResult = async (result, app) => {
    const f = result?.structuredContent?.file;
    if (!f) return;
    latestFile = { name: f.name || "Specification.tla", resourceUri: f.resourceUri || null };
    let source = "";
    if (latestFile.resourceUri) {
      try {
        const res = await app.request(
          { method: "resources/read", params: { uri: latestFile.resourceUri } },
          PASS_THROUGH_SCHEMA,
        );
        source = decodeContentResult(res);
      } catch (err) {
        renderStatus(`Could not load ${latestFile.name}: ${err.message}`, root);
      }
    }
    latestData = { file: latestFile, source, loadedSource: source };
    spec.render(root, latestData, currentActions(app));
  };

  const handleProofResult = async (result, app) => {
    const f = result?.structuredContent?.file;
    const localHeadSha = result?.structuredContent?.localHeadSha ?? null;
    if (result?.structuredContent?.bundle) {
      latestData = { bundle: result.structuredContent.bundle, localHeadSha };
      await spec.render(root, latestData, currentActions(app));
      return;
    }
    if (!f?.resourceUri) {
      renderErrorCard(spec.title, "No .astack-proof file URI returned.", root);
      return;
    }
    try {
      const res = await app.request(
        { method: "resources/read", params: { uri: f.resourceUri } },
        PASS_THROUGH_SCHEMA,
      );
      const rawText = decodeContentResult(res);
      const parsed = JSON.parse(rawText);
      latestData = { bundle: parsed, localHeadSha };
      await spec.render(root, latestData, currentActions(app));
    } catch (err) {
      renderErrorCard(spec.title, `Could not parse .astack-proof bundle: ${err.message}`, root);
    }
  };

  const { connect } = bootMcpApp(spec.title, {
    onInput: (args, app) => {
      if (viewId === "tla-viewer") {
        handleTlaInput(args, app);
        return;
      }
      if (!latestData) {
        root.replaceChildren(domEl("div", "shell", spec.loading));
      }
    },
    onResult: async (result, app) => {
      if (result?.isError) {
        const msg = result?.content?.find((c) => c?.type === "text")?.text || spec.fallbackError;
        renderErrorCard(spec.title, msg, root);
        return;
      }
      if (viewId === "tla-viewer") {
        await handleTlaResult(result, app);
        return;
      }
      if (viewId === "proof-viewer") {
        await handleProofResult(result, app);
        return;
      }
      if (!result?.structuredContent) {
        const msg = result?.content?.find((c) => c?.type === "text")?.text || spec.fallbackError;
        renderErrorCard(spec.title, msg, root);
        return;
      }
      latestData = result.structuredContent;
      await spec.render(root, latestData, currentActions(app));
    },
    onCancel: (reason) => {
      renderStatus(`Cancelled: ${reason}`, root);
    },
    onHostChange: (ctx, app) => {
      latestCaps = app.getHostCapabilities() || {};
      latestCtx = { ...latestCtx, ...(ctx || {}) };
      if (latestData) {
        spec.render(root, latestData, currentActions(app));
      }
    },
  });

  connect()
    .then(({ capabilities, context }) => {
      latestCaps = capabilities || {};
      latestCtx = { ...latestCtx, ...(context || {}) };
    })
    .catch((err) => {
      renderStatus(`MCP host connection warning: ${err.message}`, root);
    });
}

if (typeof document !== "undefined") {
  mountSelectedView();
}
