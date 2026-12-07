#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

export const MAX_PACK_FILES = 100;
export const MAX_PACK_BYTES = 2 * 1024 * 1024;

const SKILL_MD = [
  "---",
  "name: astack-cloud-kit",
  "description: Portable zero-dependency AStack PR dossier, architecture audit, and Remote Agents probe bundle for cloud chats.",
  "---",
  "",
  "# AStack Cloud Repo Kit",
  "",
  "> **Status: unverified in Remote Agents.** Run `node scripts/cloud/probe-remote.mjs` inside your Remote Agents session and record the result in `docs/ideas/remote-agents-findings.md` before relying on hook automation. Note: Antigravity Remote Agents supports personal Google AI Pro and Google AI Ultra accounts only.",
  "",
  "## Included Offline Capabilities (Zero `node_modules`)",
  "",
  "1. **Static PR Review Dossier (`--format html` + `--export-proof`):**",
  "   ```bash",
  "   node skills/pre-pr/scripts/pr-dossier.mjs --cwd . --format html --out /tmp/pr-dossier.html --export-proof /tmp/snapshot.astack-proof",
  "   ```",
  "2. **Static Architecture & Topology Audit (`--format html`):**",
  "   ```bash",
  "   node skills/audit-architecture/scripts/arch-audit.mjs --cwd . --strict --format html --out /tmp/arch-audit.html",
  "   ```",
  "3. **Remote Agents Runtime Probe (Zero Secret Leakage):**",
  "   ```bash",
  "   node scripts/cloud/probe-remote.mjs",
  "   ```",
  "",
].join("\n");

function collectFilesToCopy() {
  const relFiles = [
    "scripts/trust/canonical-json.mjs",
    "scripts/trust/index.mjs",
    "scripts/mcp/render-static.mjs",
    "scripts/mcp/ui/static-pr-dossier.html",
    "scripts/mcp/ui/static-arch-audit.html",
    "scripts/cloud/probe-remote.mjs",
    "skills/pre-pr/scripts/pr-dossier.mjs",
    "skills/audit-architecture/scripts/arch-audit.mjs",
  ];

  const internalDir = path.join(ROOT_DIR, "scripts", "trust", "internal");
  for (const entry of fs.readdirSync(internalDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isFile() && /\.(?:mjs|js)$/.test(entry.name)) {
      relFiles.push(`scripts/trust/internal/${entry.name}`);
    }
  }
  return relFiles;
}

export function buildCloudSkillPack({ outDir }) {
  if (!outDir || typeof outDir !== "string") {
    throw new Error("--out <dir> is required");
  }
  const destRoot = path.resolve(outDir);
  if (fs.existsSync(destRoot)) {
    fs.rmSync(destRoot, { recursive: true, force: true });
  }
  fs.mkdirSync(destRoot, { recursive: true });

  const relFiles = collectFilesToCopy();
  let fileCount = 0;
  let totalBytes = 0;

  const skillPath = path.join(destRoot, "SKILL.md");
  fs.writeFileSync(skillPath, SKILL_MD, "utf8");
  fileCount += 1;
  totalBytes += Buffer.byteLength(SKILL_MD, "utf8");

  for (const rel of relFiles) {
    if (rel.includes("node_modules")) {
      throw new Error(`Refusing node_modules file in cloud pack: ${rel}`);
    }
    const srcPath = path.join(ROOT_DIR, rel);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing required source file for cloud pack: ${rel}`);
    }
    const destPath = path.join(destRoot, rel);
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    const data = fs.readFileSync(srcPath);
    fs.writeFileSync(destPath, data);
    fileCount += 1;
    totalBytes += data.byteLength;
  }

  if (fileCount > MAX_PACK_FILES) {
    throw new Error(`Cloud skill pack exceeded ${MAX_PACK_FILES}-file cap (${fileCount} files)`);
  }
  if (totalBytes > MAX_PACK_BYTES) {
    throw new Error(`Cloud skill pack exceeded ${MAX_PACK_BYTES}-byte (2 MiB) cap (${totalBytes} bytes)`);
  }

  return {
    outDir: destRoot,
    fileCount,
    totalBytes,
  };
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
  const { values } = parseArgs({
    options: {
      out: { type: "string", default: path.join(ROOT_DIR, "dist", "astack-cloud-kit") },
    },
  });
  const summary = buildCloudSkillPack({ outDir: values.out });
  const kb = (summary.totalBytes / 1024).toFixed(1);
  process.stdout.write(`[build-cloud-skill] ${summary.outDir}: ${summary.fileCount} files, ${summary.totalBytes} bytes (${kb} KB)\n`);
}
