#!/usr/bin/env node
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  OUTCOME_SCORES,
  TRUST_CATEGORIES,
  evaluateCategoryState,
} from "../trust/index.mjs";
import { attachControlTowerInsights } from "./control-tower-insights.mjs";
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
  let mockControlTowerState = null;
  const mockLedgerByRepo = new Map();

  const recomputeMockRepo = (repo) => {
    const entries = mockLedgerByRepo.get(repo.repoId) || [];
    const nowMs = Date.now();
    const promotionMode = repo.evaluation?.promotionLockedByPolicy
      ? "manual"
      : repo.promotionMode === "auto"
        ? "auto"
        : "manual";
    const categories = {};
    const categoryList = [];
    for (const catId of TRUST_CATEGORIES) {
      const prev = repo.evaluation?.categories?.[catId];
      const ceiling = Number(repo.ceilings?.[catId] ?? prev?.ceiling ?? 2);
      const maxCeiling = catId === "governance" ? 2 : Number(prev?.maxCeiling ?? 3);
      const confirmedLevel = Number(repo.confirmedLevels?.[catId] ?? prev?.level ?? 0);
      const st = evaluateCategoryState({
        category: catId,
        entries,
        ceiling,
        maxCeiling,
        promotionMode,
        confirmedLevel,
        maxBrierScore: Number(repo.evaluation?.maxBrierScore ?? 0.12),
        chainValid: repo.ledgerChainValid !== false,
        includeHistory: true,
        nowMs,
      });
      if (promotionMode === "auto" && catId !== "governance") {
        repo.confirmedLevels[catId] = st.level;
      }
      categories[catId] = st;
      categoryList.push(st);
    }
    const baseEval = {
      ...(repo.evaluation || {}),
      promotionMode,
      totalOutcomes: entries.length,
      categories,
      categoryList,
    };
    repo.evaluation = attachControlTowerInsights(
      baseEval,
      entries,
      { confirmedLevels: repo.confirmedLevels },
      nowMs,
    );
    repo.outcomeCount = entries.length;
  };

  const ensureMockControlTower = () => {
    if (!mockControlTowerState) {
      mockControlTowerState = structuredClone(readFixture("control-tower"));
      if (typeof mockControlTowerState.trustGateEnabled !== "boolean") {
        mockControlTowerState.trustGateEnabled = false;
      }
      for (const repo of mockControlTowerState.repos || []) {
        const seeded = [];
        for (const catId of TRUST_CATEGORIES) {
          const hist = repo.evaluation?.categories?.[catId]?.history;
          if (Array.isArray(hist)) {
            for (const item of hist) {
              seeded.push({
                ts: item.ts,
                category: catId,
                outcome: item.outcome,
                y: Number(item.y ?? OUTCOME_SCORES[item.outcome] ?? 1),
                predictedR: 0.08,
                note: typeof item.note === "string" ? item.note.slice(0, 200) : "",
                prNumber: item.prNumber ?? null,
              });
            }
          }
        }
        mockLedgerByRepo.set(repo.repoId, seeded);
      }
    }
    return mockControlTowerState;
  };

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
        const fixture = viewId === "control-tower" ? ensureMockControlTower() : readFixture(viewId);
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
          const ct = ensureMockControlTower();
          result = {
            content: [{ type: "text", text: "Refreshed Control Tower" }],
            structuredContent: {
              ...ct,
              selectedRepoId: body.arguments?.repoId || ct.selectedRepoId,
              cacheHit: true,
              latencyMs: 1.2,
            },
          };
        } else if (toolName === "apply_trust_settings") {
          const ct = ensureMockControlTower();
          const args = body.arguments || {};
          const repo = ct.repos.find((r) => r.repoId === args.repoId) || ct.repos[0];
          if (!repo) {
            result = { isError: true, content: [{ type: "text", text: "Unknown repository" }] };
          } else {
            if (args.setCeiling?.category === "governance" && Number(args.setCeiling?.ceiling) > 2) {
              result = {
                isError: true,
                content: [{ type: "text", text: "governance ceiling cannot exceed L2" }],
              };
            } else {
              if (args.promotionMode === "manual" || args.promotionMode === "auto") {
                repo.promotionMode = args.promotionMode;
              }
              if (
                args.setCeiling &&
                typeof args.setCeiling === "object" &&
                TRUST_CATEGORIES.includes(args.setCeiling.category) &&
                Number.isInteger(args.setCeiling.ceiling)
              ) {
                const cat = args.setCeiling.category;
                const val = Math.max(1, Math.min(cat === "governance" ? 2 : 3, args.setCeiling.ceiling));
                repo.ceilings[cat] = val;
                if (repo.confirmedLevels[cat] > val) {
                  repo.confirmedLevels[cat] = val;
                }
              }
              if (typeof args.promoteCategory === "string" && TRUST_CATEGORIES.includes(args.promoteCategory)) {
                const cat = args.promoteCategory;
                const cur = repo.evaluation?.categories?.[cat];
                if (cur?.promoReady && cur.eligibleNextLevel !== null) {
                  repo.confirmedLevels[cat] = Math.min(cur.ceiling, cur.eligibleNextLevel);
                }
              }
              if (args.undoAutoPromo === true) {
                repo.promotionMode = "manual";
                if (repo.evaluation) repo.evaluation.lastAutoPromo = null;
              }
              recomputeMockRepo(repo);
              repo.settingsAuditPresent = true;
              repo.settingsAuditChainValid = true;
              repo.chainValid = Boolean(repo.ledgerChainValid && repo.settingsAuditChainValid);
              result = {
                content: [{ type: "text", text: `Updated settings for ${repo.name}` }],
                structuredContent: { ok: true, repoId: repo.repoId, source: "control_tower", controlTower: ct },
              };
            }
          }
        } else if (toolName === "record_trust_outcome") {
          const ct = ensureMockControlTower();
          const args = body.arguments || {};
          const repo = ct.repos.find((r) => r.repoId === args.repoId) || ct.repos[0];
          const catId = typeof args.category === "string" ? args.category : "";
          const outcome = typeof args.outcome === "string" ? args.outcome : "";
          if (!repo) {
            result = { isError: true, content: [{ type: "text", text: "Unknown repository" }] };
          } else if (!TRUST_CATEGORIES.includes(catId) || !Object.hasOwn(OUTCOME_SCORES, outcome)) {
            result = { isError: true, content: [{ type: "text", text: "Invalid category or outcome" }] };
          } else {
            const entries = mockLedgerByRepo.get(repo.repoId) || [];
            const note = typeof args.note === "string" ? args.note.trim().slice(0, 200) : "";
            entries.push({
              ts: new Date().toISOString(),
              category: catId,
              outcome,
              y: OUTCOME_SCORES[outcome],
              predictedR: 0,
              note,
              prNumber: null,
            });
            mockLedgerByRepo.set(repo.repoId, entries);
            recomputeMockRepo(repo);
            repo.ledgerChainValid = true;
            repo.chainValid = Boolean(repo.ledgerChainValid && repo.settingsAuditChainValid !== false);
            result = {
              content: [{ type: "text", text: `Recorded ${outcome} for ${catId}` }],
              structuredContent: {
                ok: true,
                repoId: repo.repoId,
                entry: { category: catId, outcome, source: "control_tower" },
                controlTower: ct,
              },
            };
          }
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
