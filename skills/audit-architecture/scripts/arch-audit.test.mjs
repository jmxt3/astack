import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { runArchitectureAudit } from "../../../scripts/trust/index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.join(here, "arch-audit.mjs");

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

test("runArchitectureAudit detects boundary violations, banned patterns, shallow wrappers, and gardening targets", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-arch-audit-"));
  try {
    writeFile(
      path.join(tmp, ".agents", "boundaries.json"),
      JSON.stringify({
        schemaVersion: 1,
        zones: {
          coreInternal: { include: ["src/core/internal/**"] },
          app: { include: ["src/app/**"] },
        },
        importRules: [
          {
            id: "no-core-internal",
            from: "app",
            forbidImportFrom: ["coreInternal"],
            reason: "Import from src/core/index.js instead",
          },
        ],
        bannedPatterns: [
          {
            id: "no-use-effect",
            regex: "\\buseEffect\\(",
            fileGlobs: ["src/app/**"],
            reason: "Use framework data hooks",
          },
        ],
        shallowModuleThresholds: {
          maxExportsPerShallowFile: 3,
          minImplLinesPerExport: 4,
        },
      }),
    );

    writeFile(path.join(tmp, "src", "core", "internal", "secret.js"), "export const secret = 1;\n");
    writeFile(
      path.join(tmp, "src", "app", "bad.js"),
      [
        'import { secret } from "../core/internal/secret.js";',
        "useEffect(() => {});",
        "// @ts-ignore legacy shim",
        "export const a = (x) => f(x);",
        "export const b = (x) => g(x);",
        "export const c = (x) => h(x);",
      ].join("\n"),
    );

    const report = runArchitectureAudit({ cwd: tmp });
    assert.equal(report.ok, false);
    assert.equal(report.boundaryViolations.length, 1);
    assert.equal(report.bannedHits.length, 1);
    assert.equal(report.shallowModules.length, 1);
    assert.equal(report.gardeningHits.length, 1);

    const strictRun = spawnSync(process.execPath, [cliPath, "--cwd", tmp, "--strict", "--json"], {
      encoding: "utf8",
    });
    assert.equal(strictRun.status, 1);
    const parsed = JSON.parse(strictRun.stdout);
    assert.equal(parsed.summary.boundaryViolations, 1);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("arch-audit CLI exits 0 on clean repo with --strict", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-arch-clean-"));
  try {
    writeFile(
      path.join(tmp, ".agents", "boundaries.json"),
      JSON.stringify({ schemaVersion: 1, zones: {}, importRules: [] }),
    );
    writeFile(
      path.join(tmp, "src", "domain.js"),
      "export function compute(x) {\n  const a = x + 1;\n  const b = a * 2;\n  const c = b - 3;\n  return c;\n}\n",
    );
    const res = spawnSync(process.execPath, [cliPath, "--cwd", tmp, "--strict", "--json"], {
      encoding: "utf8",
    });
    assert.equal(res.status, 0, res.stderr);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.ok, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("arch-audit --format html writes standalone HTML with embedded JSON and noscript fallback and keeps --strict exit code", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-arch-html-"));
  try {
    writeFile(
      path.join(tmp, ".agents", "boundaries.json"),
      JSON.stringify({
        schemaVersion: 1,
        zones: { coreInternal: { include: ["src/core/internal/**"] }, app: { include: ["src/app/**"] } },
        importRules: [{ id: "no-int", from: "app", forbidImportFrom: ["coreInternal"], reason: "use index" }],
      }),
    );
    writeFile(path.join(tmp, "src", "core", "internal", "secret.js"), "export const x = 1;\n");
    writeFile(path.join(tmp, "src", "app", "bad.js"), 'import { x } from "../core/internal/secret.js";\n');

    const htmlOut = path.join(tmp, "out", "audit.html");
    const res = spawnSync(process.execPath, [cliPath, "--cwd", tmp, "--strict", "--format", "html", "--out", htmlOut], {
      encoding: "utf8",
    });
    assert.equal(res.status, 1, "expected --strict exit 1 even when writing HTML");
    assert.equal(fs.existsSync(htmlOut), true);
    const html = fs.readFileSync(htmlOut, "utf8");
    assert.match(html, /<meta name="astack-view" content="arch-audit">/);
    assert.match(html, /<noscript><pre>[\s\S]*Architecture Audit \(VIOLATIONS FOUND\)/);
    assert.match(html, /<script type="application\/json" id="astack-data">/);
    assert.doesNotMatch(html, /<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("single-pass topology computes AStack zones cleanly, flags violated edges in fixtures, and logs median runtime", () => {
  const repoRoot = path.resolve(here, "../../..");
  const timings = [];
  let repoReport = null;
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    repoReport = runArchitectureAudit({ cwd: repoRoot });
    timings.push(performance.now() - t0);
  }
  timings.sort((a, b) => a - b);
  const medianMs = Math.round(timings[1]);
  console.log(`[arch-audit] AStack repo single-pass median runtime: ${medianMs} ms (${repoReport.summary.filesScanned} files)`);

  assert.equal(repoReport.ok, true);
  const zoneIds = repoReport.topology.zones.map((z) => z.id);
  assert.deepEqual(zoneIds, ["trustPublic", "trustInternal", "consumers"]);
  assert.equal(repoReport.topology.edges.some((e) => e.violated), false);
  assert.ok(repoReport.topology.edges.some((e) => e.from === "consumers" && e.to === "trustPublic"));

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-topo-viol-"));
  try {
    writeFile(
      path.join(tmp, ".agents", "boundaries.json"),
      JSON.stringify({
        schemaVersion: 1,
        zones: {
          trustInternal: { include: ["scripts/trust/internal/**"] },
          consumers: { include: ["scripts/**", "skills/**"], exclude: ["scripts/trust/**"] },
        },
        importRules: [
          {
            id: "no-trust-internals",
            from: "consumers",
            forbidImportFrom: ["trustInternal"],
            reason: "Import index.mjs instead",
          },
        ],
      }),
    );
    writeFile(path.join(tmp, "scripts", "trust", "internal", "secret.js"), "export const s = 1;\n");
    const badImport = ["..", "scripts", "trust", "internal", "secret.js"].join("/");
    writeFile(path.join(tmp, "skills", "bad.js"), `import { s } from "${badImport}";\n`);

    const badReport = runArchitectureAudit({ cwd: tmp });
    const badEdge = badReport.topology.edges.find((e) => e.from === "consumers" && e.to === "trustInternal");
    assert.ok(badEdge, "expected violated edge from consumers to trustInternal");
    assert.equal(badEdge.violated, true);
    assert.equal(badEdge.ruleId, "no-trust-internals");
    assert.equal(badEdge.samples[0].file, "skills/bad.js");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
