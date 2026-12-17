#!/usr/bin/env node
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DATA_PLACEHOLDER, NOSCRIPT_PLACEHOLDER, TITLE_PLACEHOLDER } from "./render-static.mjs";
import { BASE_THEME_CSS, CONTROL_TOWER_CSS, PR_DOSSIER_CSS } from "./src/theme-css.js";
import { VIEWS } from "./views.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readPluginVersion() {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../plugin.json"), "utf8"));
    return typeof manifest.version === "string" && manifest.version.trim() ? manifest.version.trim() : "0.5.0";
  } catch {
    return "0.5.0";
  }
}

const MAX_MCP_BYTES = 1024 * 1024;
const MAX_STATIC_BYTES = 150 * 1024;
export const SHARED_APP_HTML = "astack-app.html";
export const WORKBENCH_EMBED_JS = "workbench-embed.js";
export const VIEW_META_PLACEHOLDER = "__ASTACK_VIEW__";

const STATIC_EXPORTS = [
  { id: "pr-dossier", title: "AStack PR Dossier", entry: "shell-static.js", out: "static-pr-dossier.html" },
  { id: "arch-audit", title: "AStack Architecture Audit", entry: "shell-static.js", out: "static-arch-audit.html" },
];

/**
 * Verifies via esbuild metafile that every SDK-free view module pulls in zero node_modules inputs.
 */
export async function verifyViewsSdkFree(views = VIEWS) {
  const srcDir = path.join(__dirname, "src");
  const viewsDir = path.join(srcDir, "views");
  const allViewFiles = fs.existsSync(viewsDir)
    ? fs.readdirSync(viewsDir).filter((f) => f.endsWith(".js")).map((f) => path.join(viewsDir, f))
    : [];
  const entryPoints = [...new Set([
    path.join(srcDir, "dom.js"),
    path.join(srcDir, "theme-css.js"),
    path.join(srcDir, "shell-static.js"),
    ...views.map((v) => path.join(viewsDir, `${v.id}.js`)).filter((p) => fs.existsSync(p)),
    ...allViewFiles,
  ])];

  const missingViews = views
    .filter((v) => v.renderFile !== false && !fs.existsSync(path.join(viewsDir, `${v.id}.js`)))
    .map((v) => v.id);
  if (missingViews.length > 0) {
    throw new Error(`Missing view renderer module(s) in scripts/mcp/src/views/: ${missingViews.join(", ")}`);
  }

  const shellMcpSrc = fs.readFileSync(path.join(srcDir, "shell-mcp.js"), "utf8");
  for (const v of views) {
    if (!shellMcpSrc.includes(`"${v.id}"`) && !shellMcpSrc.includes(`'${v.id}'`)) {
      throw new Error(`Registered view "${v.id}" in views.mjs is not wired into shell-mcp.js`);
    }
  }

  const res = await esbuild.build({
    entryPoints,
    bundle: true,
    format: "esm",
    outdir: path.join(__dirname, ".tmp-metafile-check"),
    write: false,
    metafile: true,
    platform: "browser",
    target: ["es2022"],
  });

  const inputs = Object.keys(res.metafile?.inputs ?? {});
  const leaked = inputs.filter((inp) => inp.replace(/\\/g, "/").includes("node_modules/"));
  if (leaked.length > 0) {
    throw new Error(`SDK / node_modules leak in view/static modules:\n- ${leaked.join("\n- ")}`);
  }
  return { checkedInputs: inputs.length };
}

function assertNoExternalUrls(html, fileName) {
  if (/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i.test(html)) {
    throw new Error(`${fileName} contains forbidden external URL reference`);
  }
}

export async function buildAllUi({ check = false, views = VIEWS } = {}) {
  const srcDir = path.join(__dirname, "src");
  const outDir = path.join(__dirname, "ui");
  if (!check) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  await verifyViewsSdkFree(views);

  const built = [];
  const drift = [];

  // 1. Shared MCP App bundle (`astack-app.html`)
  const pluginVersion = readPluginVersion();
  const mcpResult = await esbuild.build({
    entryPoints: [path.join(srcDir, "shell-mcp.js")],
    bundle: true,
    format: "iife",
    minify: true,
    write: false,
    metafile: true,
    platform: "browser",
    target: ["es2022"],
    define: {
      __ASTACK_VERSION__: JSON.stringify(pluginVersion),
    },
  });
  const mcpJs = mcpResult.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");
  const mcpHtml = [
    "<!doctype html>",
    `<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<meta name="astack-view" content="${VIEW_META_PLACEHOLDER}">`,
    `<title>AStack MCP App</title>`,
    `<style>${BASE_THEME_CSS}${CONTROL_TOWER_CSS}${PR_DOSSIER_CSS}</style>`,
    `</head><body><main id="app"></main><script>${mcpJs}</script></body></html>`,
    "",
  ]
    .join("\n")
    .replace(/\r\n/g, "\n");

  const mcpBytes = Buffer.byteLength(mcpHtml, "utf8");
  if (mcpBytes > MAX_MCP_BYTES) {
    throw new Error(`${SHARED_APP_HTML} bundle size ${mcpBytes} exceeds ${MAX_MCP_BYTES}-byte limit`);
  }
  assertNoExternalUrls(mcpHtml, SHARED_APP_HTML);

  const mcpOutPath = path.join(outDir, SHARED_APP_HTML);
  if (check) {
    if (!fs.existsSync(mcpOutPath)) {
      drift.push(`${SHARED_APP_HTML} (missing committed shared MCP bundle)`);
    } else if (fs.readFileSync(mcpOutPath, "utf8").replace(/\r\n/g, "\n") !== mcpHtml) {
      drift.push(`${SHARED_APP_HTML} (out of date with sources)`);
    }
  } else {
    fs.writeFileSync(mcpOutPath, mcpHtml, "utf8");
  }
  built.push({ out: SHARED_APP_HTML, bytes: mcpBytes, detail: `${views.length} views` });

  // 2. Standalone zero-SDK static HTML templates (per-view tree-shaken)
  for (const spec of STATIC_EXPORTS) {
    const viewModule = path.join(srcDir, "views", `${spec.id}.js`).replace(/\\/g, "/");
    const wrapperSource = `
      import { renderErrorCard, renderStatus } from "./dom.js";
      import { render } from ${JSON.stringify(viewModule)};
      const root = document.getElementById("app");
      const dataEl = document.getElementById("astack-data");
      if (root) {
        try {
          const payload = JSON.parse(dataEl?.textContent || "null");
          render(root, payload, { mode: "static", hostCaps: {}, setStatus: (m) => renderStatus(m, root) });
        } catch (err) {
          renderErrorCard(${JSON.stringify(spec.title)}, "Could not parse static report payload: " + err.message, root);
        }
      }
    `;
    const staticRes = await esbuild.build({
      stdin: {
        contents: wrapperSource,
        resolveDir: srcDir,
        loader: "js",
      },
      bundle: true,
      format: "iife",
      minify: true,
      write: false,
      metafile: true,
      platform: "browser",
      target: ["es2022"],
    });
    const staticInputs = Object.keys(staticRes.metafile?.inputs ?? {});
    const leaked = staticInputs.filter((inp) => inp.replace(/\\/g, "/").includes("node_modules/"));
    if (leaked.length > 0) {
      throw new Error(`Static bundle ${spec.out} leaked node_modules inputs:\n- ${leaked.join("\n- ")}`);
    }

    const staticJs = staticRes.outputFiles[0].text.replace(/<\/script>/gi, "<\\/script>");
    const staticStyle = spec.id === "pr-dossier" ? `${BASE_THEME_CSS}${PR_DOSSIER_CSS}` : BASE_THEME_CSS;
    const staticHtml = [
      "<!doctype html>",
      `<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`,
      `<meta name="astack-view" content="${spec.id}">`,
      `<title>${TITLE_PLACEHOLDER}</title>`,
      `<style>${staticStyle}</style>`,
      `</head><body><main id="app"></main><noscript><pre>${NOSCRIPT_PLACEHOLDER}</pre></noscript><script type="application/json" id="astack-data">${DATA_PLACEHOLDER}</script><script>${staticJs}</script></body></html>`,
      "",
    ]
      .join("\n")
      .replace(/\r\n/g, "\n");

    const staticBytes = Buffer.byteLength(staticHtml, "utf8");
    if (staticBytes > MAX_STATIC_BYTES) {
      throw new Error(`${spec.out} size ${staticBytes} exceeds ${MAX_STATIC_BYTES}-byte static budget`);
    }
    assertNoExternalUrls(staticHtml, spec.out);

    const staticPath = path.join(outDir, spec.out);
    if (check) {
      if (!fs.existsSync(staticPath)) {
        drift.push(`${spec.out} (missing committed static template)`);
      } else if (fs.readFileSync(staticPath, "utf8").replace(/\r\n/g, "\n") !== staticHtml) {
        drift.push(`${spec.out} (out of date with sources)`);
      }
    } else {
      fs.writeFileSync(staticPath, staticHtml, "utf8");
    }
    built.push({ out: spec.out, bytes: staticBytes, detail: "static, 0 node_modules" });
  }

  // 3. Zero-SDK embedded Workbench + PR Dossier IIFE for the native AStack sidecar panel
  const embedSource = [
    'import { BASE_THEME_CSS, PR_DOSSIER_CSS } from "./theme-css.js";',
    'import { render } from "./views/workbench.js";',
    'import { render as renderPrDossier } from "./views/pr-dossier.js";',
    "globalThis.AStackWorkbench = { render, renderPrDossier, BASE_THEME_CSS, PR_DOSSIER_CSS };",
    "",
  ].join("\n");
  const embedRes = await esbuild.build({
    stdin: {
      contents: embedSource,
      resolveDir: srcDir,
      loader: "js",
    },
    bundle: true,
    format: "iife",
    minify: true,
    write: false,
    metafile: true,
    platform: "browser",
    target: ["es2022"],
  });
  const embedInputs = Object.keys(embedRes.metafile?.inputs ?? {});
  const embedLeaked = embedInputs.filter((inp) => inp.replace(/\\/g, "/").includes("node_modules/"));
  if (embedLeaked.length > 0) {
    throw new Error(`Embed bundle ${WORKBENCH_EMBED_JS} leaked node_modules inputs:\n- ${embedLeaked.join("\n- ")}`);
  }
  const embedJs = embedRes.outputFiles[0].text.replace(/\r\n/g, "\n");
  const embedBytes = Buffer.byteLength(embedJs, "utf8");
  if (embedBytes > MAX_STATIC_BYTES) {
    throw new Error(`${WORKBENCH_EMBED_JS} size ${embedBytes} exceeds ${MAX_STATIC_BYTES}-byte static budget`);
  }
  const embedOutPath = path.join(outDir, WORKBENCH_EMBED_JS);
  if (check) {
    if (!fs.existsSync(embedOutPath)) {
      drift.push(`${WORKBENCH_EMBED_JS} (missing committed embed bundle)`);
    } else if (fs.readFileSync(embedOutPath, "utf8").replace(/\r\n/g, "\n") !== embedJs) {
      drift.push(`${WORKBENCH_EMBED_JS} (out of date with sources)`);
    }
  } else {
    fs.writeFileSync(embedOutPath, embedJs, "utf8");
  }
  built.push({ out: WORKBENCH_EMBED_JS, bytes: embedBytes, detail: "embed IIFE, 0 node_modules" });

  if (drift.length > 0) {
    throw new Error(`UI bundle check failed:\n- ${drift.join("\n- ")}\nRun \`node --run build:mcp-ui\` to rebuild.`);
  }

  return built;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const built = await buildAllUi({ check });
  for (const item of built) {
    const kb = (item.bytes / 1024).toFixed(1);
    process.stdout.write(`[build-ui] ${item.out}: ${item.bytes} bytes (${kb} KB, ${item.detail})\n`);
  }
  if (check) {
    process.stdout.write("[build-ui] check OK: all committed bundles match sources, metafile checks, and budgets.\n");
  }
}
