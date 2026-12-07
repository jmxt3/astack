import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { MAX_PACK_BYTES, MAX_PACK_FILES, buildCloudSkillPack } from "../build-cloud-skill.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const builderCli = path.resolve(here, "../build-cloud-skill.mjs");

function walkPack(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.name === "node_modules") throw new Error(`Forbidden node_modules found inside pack: ${p}`);
    if (e.isDirectory()) walkPack(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

test("build-cloud-skill.mjs emits <=100 files, <=2 MiB, zero node_modules, and runnable zero-dep HTML CLIs", () => {
  const tmpPack = fs.mkdtempSync(path.join(os.tmpdir(), "astack-cloud-pack-"));
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-cloud-repo-"));
  const tmpPackLink = path.join(os.tmpdir(), `astack-cloud-pack-link-${path.basename(tmpPack)}`);
  const tmpRootLink = path.join(os.tmpdir(), `astack-root-link-${path.basename(tmpPack)}`);
  const tmpPackFromLink = path.join(os.tmpdir(), `astack-cloud-pack-from-link-${path.basename(tmpPack)}`);
  const linkType = process.platform === "win32" ? "junction" : "dir";
  try {
    const repoRoot = path.resolve(path.dirname(builderCli), "..");
    fs.symlinkSync(repoRoot, tmpRootLink, linkType);
    const linkedBuild = spawnSync(
      process.execPath,
      [path.join(tmpRootLink, "scripts", "build-cloud-skill.mjs"), "--out", tmpPackFromLink],
      { encoding: "utf8" },
    );
    assert.equal(linkedBuild.status, 0, linkedBuild.stderr);
    assert.match(linkedBuild.stdout, /\[build-cloud-skill\]/);
    assert.ok(fs.existsSync(path.join(tmpPackFromLink, "SKILL.md")));

    const cliRes = spawnSync(process.execPath, [builderCli, "--out", tmpPack], { encoding: "utf8" });
    assert.equal(cliRes.status, 0, cliRes.stderr);

    const summary = buildCloudSkillPack({ outDir: tmpPack });
    assert.ok(summary.fileCount <= MAX_PACK_FILES, `Expected <= ${MAX_PACK_FILES} files, got ${summary.fileCount}`);
    assert.ok(summary.totalBytes <= MAX_PACK_BYTES, `Expected <= ${MAX_PACK_BYTES} bytes, got ${summary.totalBytes}`);

    const files = walkPack(tmpPack);
    assert.equal(files.length, summary.fileCount);
    const skillMd = fs.readFileSync(path.join(tmpPack, "SKILL.md"), "utf8");
    assert.match(skillMd, /unverified in Remote Agents/);

    fs.symlinkSync(tmpPack, tmpPackLink, linkType);

    // Initialize clean temp git repo outside workspace so zero workspace node_modules exist nearby
    execFileSync("git", ["init", "-b", "main"], { cwd: tmpRepo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: tmpRepo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "Tester"], { cwd: tmpRepo, stdio: "ignore" });
    fs.writeFileSync(path.join(tmpRepo, "index.js"), "export const v = 1;\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: tmpRepo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: tmpRepo, stdio: "ignore" });

    const dossierHtmlOut = path.join(tmpRepo, "out", "dossier.html");
    const prRun = spawnSync(
      process.execPath,
      [path.join(tmpPackLink, "skills", "pre-pr", "scripts", "pr-dossier.mjs"), "--cwd", tmpRepo, "--format", "html", "--out", dossierHtmlOut],
      { cwd: tmpRepo, encoding: "utf8" },
    );
    assert.equal(prRun.status, 0, prRun.stderr);
    const dossierHtml = fs.readFileSync(dossierHtmlOut, "utf8");
    assert.match(dossierHtml, /<meta name="astack-view" content="pr-dossier">/);
    assert.match(dossierHtml, /<noscript><pre>/);

    const auditHtmlOut = path.join(tmpRepo, "out", "audit.html");
    const auditRun = spawnSync(
      process.execPath,
      [path.join(tmpPackLink, "skills", "audit-architecture", "scripts", "arch-audit.mjs"), "--cwd", tmpRepo, "--format", "html", "--out", auditHtmlOut],
      { cwd: tmpRepo, encoding: "utf8" },
    );
    assert.equal(auditRun.status, 0, auditRun.stderr);
    const auditHtml = fs.readFileSync(auditHtmlOut, "utf8");
    assert.match(auditHtml, /<meta name="astack-view" content="arch-audit">/);
    assert.match(auditHtml, /<noscript><pre>/);

    const probeRun = spawnSync(
      process.execPath,
      [path.join(tmpPackLink, "scripts", "cloud", "probe-remote.mjs")],
      { cwd: tmpRepo, encoding: "utf8" },
    );
    assert.equal(probeRun.status, 0, probeRun.stderr);
    assert.ok(probeRun.stdout.trim().length > 0, "Expected probe-remote.mjs to print JSON report");
    const probeReport = JSON.parse(probeRun.stdout);
    assert.equal(typeof probeReport, "object");
  } finally {
    fs.rmSync(tmpPackLink, { recursive: true, force: true });
    fs.rmSync(tmpRootLink, { recursive: true, force: true });
    fs.rmSync(tmpPackFromLink, { recursive: true, force: true });
    fs.rmSync(tmpPack, { recursive: true, force: true });
    fs.rmSync(tmpRepo, { recursive: true, force: true });
  }
});
