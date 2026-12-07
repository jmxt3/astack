#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { buildAuditPayload } from "../../../scripts/trust/index.mjs";
import { renderStaticHtml } from "../../../scripts/mcp/render-static.mjs";

const USAGE = `Usage: node skills/audit-architecture/scripts/arch-audit.mjs [options]

Options:
  --cwd <dir>       Repository root to audit (defaults to current working directory)
  --strict          Exit 1 when boundary or banned-pattern violations are found
  --json            Emit machine-readable JSON output
  --format <mode>   Output format: text (default), json, or html
  --out <path>      Write HTML output to file instead of stdout
  -h, --help        Show this help text and exit 0`;

function main() {
  const { values } = parseArgs({
    options: {
      cwd: { type: "string" },
      strict: { type: "boolean", default: false },
      json: { type: "boolean", default: false },
      format: { type: "string", default: "text" },
      out: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }

  const workspaceDir = values.cwd ?? process.cwd();
  const format = values.json ? "json" : values.format;
  if (format !== "text" && format !== "json" && format !== "html") {
    throw new Error(`Invalid --format "${format}": expected text, json, or html`);
  }

  const { report, markdown, payload } = buildAuditPayload({ cwd: workspaceDir, includeUris: true });

  if (format === "html") {
    const html = renderStaticHtml({
      viewId: "arch-audit",
      payload,
      markdownFallback: markdown,
      title: "AStack Architecture Audit",
    });
    if (values.out) {
      const outPath = path.resolve(workspaceDir, values.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, html, "utf8");
      process.stdout.write(`Wrote static architecture audit HTML to ${outPath}\n`);
    } else {
      process.stdout.write(html);
    }
  } else if (format === "json") {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const s = report.summary;
    process.stdout.write(
      `[arch-audit] files=${s.filesScanned} boundaries=${s.boundaryViolations} banned=${s.bannedHits} shallow=${s.shallowModules} gardening=${s.gardeningHits}\n`,
    );
    for (const v of report.boundaryViolations) process.stdout.write(`BOUNDARY ${v.detail}\n`);
    for (const b of report.bannedHits) process.stdout.write(`BANNED ${b.detail}\n`);
    for (const m of report.shallowModules) process.stdout.write(`SHALLOW ${m.file}: ${m.reason}\n`);
    for (const g of report.gardeningHits) process.stdout.write(`GARDEN [${g.id}] ${g.file}:${g.line} ${g.snippet}\n`);
  }

  if (values.strict && !report.ok) {
    process.exit(1);
  }
}

function isDirectCliRun(metaUrl) {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(metaUrl));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(metaUrl);
  }
}

if (isDirectCliRun(import.meta.url)) {
  main();
}
