#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { renderStaticHtml } from "./render-static.mjs";
import { VIEWS, getViewById } from "./views.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "../..");
const FIXTURES_DIR = path.join(ROOT_DIR, "scripts", "test", "fixtures", "views");
const UI_DIR = path.join(__dirname, "ui");

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function readFixture(viewId) {
  const safeId = path.basename(String(viewId || ""));
  const candidate = path.join(FIXTURES_DIR, `${safeId}.json`);
  if (fs.existsSync(candidate)) {
    return JSON.parse(fs.readFileSync(candidate, "utf8"));
  }
  return {};
}

export function startDevHost({ port = 4173, host = "127.0.0.1" } = {}) {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || "/", `http://${req.headers.host || host}`);
      const pathname = url.pathname;

      if (pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }

      if (pathname === "/" || pathname === "/dev-host.html") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(fs.readFileSync(path.join(__dirname, "dev-host.html"), "utf8"));
        return;
      }

      if (pathname === "/api/views") {
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ views: VIEWS }));
        return;
      }

      if (pathname.startsWith("/api/fixture/")) {
        const viewId = decodeURIComponent(pathname.slice("/api/fixture/".length));
        const fixture = readFixture(viewId);
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(fixture));
        return;
      }

      if (pathname === "/api/mock-tool" && req.method === "POST") {
        const raw = await readBody(req);
        const body = raw ? JSON.parse(raw) : {};
        const toolName = body.name;
        let result;
        if (toolName === "scaffold_repo_policies") {
          result = {
            content: [{ type: "text", text: "Scaffolded .agents/risk-policy.json" }],
            structuredContent: {
              ok: true,
              dryRun: false,
              created: [".agents/risk-policy.json", ".agents/boundaries.json"],
              skipped: ["REVIEW.md", "GLOSSARY.md"],
            },
          };
        } else if (toolName === "get_control_tower_state") {
          result = {
            content: [{ type: "text", text: "Refreshed Control Tower" }],
            structuredContent: readFixture("control-tower"),
          };
        } else if (toolName === "get_workbench_state") {
          result = {
            content: [{ type: "text", text: "Refreshed Workbench" }],
            structuredContent: readFixture("workbench"),
          };
        } else {
          result = {
            content: [{ type: "text", text: `Mocked ${toolName}` }],
            structuredContent: { ok: true, toolName, args: body.arguments || {} },
          };
        }
        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify(result));
        return;
      }

      if (pathname.startsWith("/view/")) {
        const viewId = decodeURIComponent(pathname.slice("/view/".length));
        const view = getViewById(viewId);
        if (!view) {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end(`Unknown view: ${viewId}`);
          return;
        }
        const sharedPath = path.join(UI_DIR, "astack-app.html");
        const html = fs.readFileSync(sharedPath, "utf8").replace('content="__ASTACK_VIEW__"', `content="${view.id}"`);
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      if (pathname.startsWith("/static/")) {
        const viewId = decodeURIComponent(pathname.slice("/static/".length));
        if (viewId !== "pr-dossier" && viewId !== "arch-audit") {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end(`Static export unsupported for view: ${viewId}`);
          return;
        }
        const payload = readFixture(viewId);
        const html = renderStaticHtml({
          viewId,
          payload,
          markdownFallback: `# Static ${viewId} Fallback\n\nOffline fixture snapshot.`,
          title: `AStack ${viewId} (Static Fixture)`,
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(html);
        return;
      }

      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end(err?.message || "Internal error");
    }
  });

  return new Promise((resolve) => {
    server.listen(port, host, () => {
      const addr = server.address();
      resolve({
        server,
        port: addr.port,
        url: `http://${host}:${addr.port}/`,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      port: { type: "string", default: "4173" },
    },
  });
  const started = await startDevHost({ port: Number.parseInt(values.port, 10) || 4173 });
  process.stdout.write(`[dev-host] listening at ${started.url}\n`);
}
