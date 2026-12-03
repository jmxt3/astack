import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateAStack } from "../validate-astack.mjs";
import { applyTrustSettingsAction, resolveWorkspaceScope } from "../trust/index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, "../..");
const serverPath = path.join(rootDir, "scripts", "mcp", "server.mjs");

function startMcpClient(extraEnv = {}, dataDir = null) {
  const args = [serverPath];
  if (dataDir) args.push("--data-dir", dataDir);
  const child = spawn(process.execPath, args, {
    cwd: rootDir,
    env: { ...process.env, ...extraEnv },
    stdio: ["pipe", "pipe", "pipe"],
  });

  let stdoutBuf = "";
  let stderrBuf = "";
  const pending = new Map();
  let nextId = 1;

  child.stderr.on("data", (d) => {
    stderrBuf += d.toString("utf8");
  });

  child.stdout.on("data", (d) => {
    stdoutBuf += d.toString("utf8");
    let nl;
    while ((nl = stdoutBuf.indexOf("\n")) !== -1) {
      const line = stdoutBuf.slice(0, nl).trim();
      stdoutBuf = stdoutBuf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      const entry = pending.get(msg.id);
      if (entry) {
        pending.delete(msg.id);
        entry.resolve(msg);
      }
    }
  });

  function request(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Timeout waiting for MCP response to ${method}`));
      }, 10000);
      pending.set(id, {
        resolve: (msg) => {
          clearTimeout(timer);
          resolve(msg);
        },
      });
      child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
    });
  }

  function notify(method, params = {}) {
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method, params })}\n`);
  }

  async function close() {
    child.stdin.end();
    await new Promise((resolve) => child.once("exit", resolve));
  }

  return { request, notify, close, getStderr: () => stderrBuf };
}

test("server.mjs supports --help and -h cleanly", () => {
  for (const flag of ["--help", "-h"]) {
    const res = spawnSync(process.execPath, [serverPath, flag], { encoding: "utf8" });
    assert.equal(res.status, 0);
    assert.doesNotMatch(res.stderr, /MODULE_TYPELESS_PACKAGE_JSON/);
    assert.match(res.stdout, /Usage: node scripts\/mcp\/server\.mjs/);
  }
});

test("MCP stdio server handles initialize, tools, resources, dossier/audit/doctor/trust/tla, and manifest recording", async () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-repo-"));
  const artifactDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-art-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-data-"));

  execFileSync("git", ["init", "-b", "main"], { cwd: tmpRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: tmpRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "t"], { cwd: tmpRepo, stdio: "ignore" });
  fs.writeFileSync(path.join(tmpRepo, "index.js"), "export const v = 1;\n", "utf8");
  execFileSync("git", ["add", "index.js"], { cwd: tmpRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init"], { cwd: tmpRepo, stdio: "ignore" });
  fs.writeFileSync(path.join(tmpRepo, "index.js"), "export const v = 2;\n", "utf8");

  const client = startMcpClient({}, dataDir);
  try {
    const init = await client.request("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
    });
    assert.equal(init.result.serverInfo.name, "astack-trust");
    assert.ok(init.result.capabilities.tools);
    assert.ok(init.result.capabilities.resources);
    client.notify("notifications/initialized");

    const pingRes = await client.request("ping");
    assert.deepEqual(pingRes.result, {});

    const listTools = await client.request("tools/list");
    const toolNames = listTools.result.tools.map((t) => t.name);
    for (const expected of [
      "compile_pr_dossier",
      "audit_architecture",
      "doctor_workspace",
      "get_trust_status",
      "record_proof_manifest",
      "record_review_report",
      "open_tla_viewer",
      "get_dossier_detail",
      "scaffold_repo_policies",
    ]) {
      assert.ok(toolNames.includes(expected), `Missing tool: ${expected}`);
    }
    const tlaTool = listTools.result.tools.find((t) => t.name === "open_tla_viewer");
    assert.deepEqual(tlaTool._meta["com.google.antigravity/ui"].entrypoints[0].extensions, [".tla"]);
    const dossierTool = listTools.result.tools.find((t) => t.name === "compile_pr_dossier");
    assert.equal(dossierTool._meta.ui.resourceUri, "ui://astack/pr-dossier.html");
    assert.equal(dossierTool._meta["com.google.antigravity/ui"], undefined);
    const auditTool = listTools.result.tools.find((t) => t.name === "audit_architecture");
    assert.equal(auditTool._meta.ui.resourceUri, "ui://astack/arch-audit.html");
    assert.equal(auditTool._meta["com.google.antigravity/ui"], undefined);

    const listResources = await client.request("resources/list");
    const uris = listResources.result.resources.map((r) => r.uri);
    assert.deepEqual(uris.sort(), [
      "ui://astack/arch-audit.html",
      "ui://astack/pr-dossier.html",
      "ui://astack/tla-viewer.html",
    ]);

    for (const uri of uris) {
      const res = await client.request("resources/read", { uri });
      const content = res.result.contents[0];
      assert.equal(content.mimeType, "text/html;profile=mcp-app");
      assert.ok(content.text.length > 5000 && Buffer.byteLength(content.text, "utf8") < 10 * 1024 * 1024);
      assert.match(content.text, /ui\/initialize/);
      assert.doesNotMatch(content.text, /<script[^>]+src=["']https?:/i);
      assert.doesNotMatch(content.text, /<link[^>]+href=["']https?:/i);
      if (uri === "ui://astack/arch-audit.html") {
        assert.match(content.text, /Architecture audit failed\./);
        assert.match(content.text, /gardeningHits/);
      }
      if (uri === "ui://astack/pr-dossier.html") {
        assert.match(content.text, /Could not compile PR dossier\./);
        assert.match(content.text, /Review First/);
        assert.match(content.text, /Checked & ruled out/);
        assert.match(content.text, /axis-grid/);
        assert.match(content.text, /tabular-nums/);
        assert.match(content.text, /Review Findings/);
        assert.match(content.text, /Blocking only/);
      }
    }

    const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: tmpRepo, encoding: "utf8" }).trim();
    const trustDir = path.join(artifactDir, "astack-trust");
    fs.mkdirSync(trustDir, { recursive: true });
    fs.writeFileSync(
      path.join(trustDir, "critique.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha,
        baseSha: headSha,
        position: "concerns",
        strongestObjection: "Adds duplicate parsing branch",
        assumptionsIntroduced: ["Callers pass normalized paths"],
        maintainabilityCost: "low",
        simplerAlternative: "Share existing helper",
        wouldStrangerUnderstand: true,
        smells: [],
      }),
      "utf8",
    );
    fs.writeFileSync(
      path.join(trustDir, "security-findings.json"),
      JSON.stringify({
        schemaVersion: 1,
        headSha,
        baseSha: headSha,
        round: 1,
        verdict: "PASS",
        summary: "No trust-boundary issues found",
        findings: [],
        dropped: [],
        reviewMdCompliance: { checked: true, violations: [] },
      }),
      "utf8",
    );

    const dossier = await client.request("tools/call", {
      name: "compile_pr_dossier",
      arguments: { cwd: tmpRepo, artifactDir },
    });
    assert.equal(dossier.result.isError, undefined);
    assert.equal(dossier.result.structuredContent.workspaceDir, tmpRepo);
    assert.ok(dossier.result.structuredContent.viewModel?.decision?.mode);
    assert.ok(Array.isArray(dossier.result.structuredContent.viewModel?.guardrails));
    assert.ok(dossier.result.structuredContent.viewModel?.reading);
    assert.ok(dossier.result.structuredContent.viewModel?.verifier);
    assert.equal(dossier.result.structuredContent.viewModel?.critic?.position, "concerns");
    assert.equal(dossier.result.structuredContent.viewModel?.security?.verdict, "PASS");
    assert.ok(dossier.result.structuredContent.viewModel?.proveTest);
    assert.ok(dossier.result.structuredContent.viewModel?.backPressure);
    assert.match(dossier.result.content[0].text, /Visual PR Review Dossier/);
    assert.match(dossier.result.content[0].text, /Adversarial Design Critic Report/);
    assert.match(dossier.result.content[0].text, /Independent Security Auditor Report/);

    const audit = await client.request("tools/call", {
      name: "audit_architecture",
      arguments: { cwd: tmpRepo },
    });
    assert.equal(audit.result.structuredContent.ok, true);

    const doctor = await client.request("tools/call", {
      name: "doctor_workspace",
      arguments: { cwd: tmpRepo },
    });
    assert.ok(Array.isArray(doctor.result.structuredContent.checks));

    const trust = await client.request("tools/call", {
      name: "get_trust_status",
      arguments: { cwd: tmpRepo, artifactDir },
    });
    assert.equal(trust.result.structuredContent.freshness, "missing_receipts");

    const tlaEmpty = await client.request("tools/call", {
      name: "open_tla_viewer",
      arguments: {},
    });
    assert.equal(tlaEmpty.result.structuredContent.file.name, "Specification.tla");

    const tlaOpen = await client.request("tools/call", {
      name: "open_tla_viewer",
      arguments: { file: { name: "Spec.tla", resourceUri: "antigravity-file://abc/Spec.tla" } },
    });
    assert.equal(tlaOpen.result.structuredContent.file.resourceUri, "antigravity-file://abc/Spec.tla");

    const manifest = {
      schemaVersion: 1,
      headSha: execFileSync("git", ["rev-parse", "HEAD"], { cwd: tmpRepo, encoding: "utf8" }).trim(),
      checks: [
        {
          id: "chk-core",
          name: "Core unit suite",
          surface: "cli",
          status: "PASS",
          commandOrAction: "node --test",
          observed: "All core assertions passed.",
        },
      ],
    };
    const recRes = await client.request("tools/call", {
      name: "record_proof_manifest",
      arguments: { cwd: tmpRepo, artifactDir, manifest },
    });
    assert.equal(recRes.result.isError, undefined);
    assert.equal(recRes.result.structuredContent.ok, true);
    assert.equal(fs.existsSync(path.join(artifactDir, "astack-trust", "proof-manifest.json")), true);

    const badManifestRes = await client.request("tools/call", {
      name: "record_proof_manifest",
      arguments: { cwd: tmpRepo, artifactDir, manifest: { schemaVersion: 1, checks: [{ id: "bad" }] } },
    });
    assert.equal(badManifestRes.result.isError, true);
    assert.match(badManifestRes.result.content[0].text, /Invalid proof-manifest\.json/);

    const nonRepoDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-nonrepo-"));
    try {
      const nonRepoRes = await client.request("tools/call", {
        name: "record_review_report",
        arguments: {
          cwd: nonRepoDir,
          artifactDir: nonRepoDir,
          kind: "critique",
          report: {
            schemaVersion: 1,
            headSha,
            baseSha: headSha,
            position: "no-objection",
            strongestObjection: "None",
            assumptionsIntroduced: [],
            maintainabilityCost: "low",
            simplerAlternative: "Keep as is",
            wouldStrangerUnderstand: true,
            smells: [],
          },
        },
      });
      assert.equal(nonRepoRes.result.isError, true);
      assert.match(nonRepoRes.result.content[0].text, /requires an active git repository/);
      assert.equal(fs.existsSync(path.join(nonRepoDir, "astack-trust")), false);
    } finally {
      fs.rmSync(nonRepoDir, { recursive: true, force: true });
    }

    const reportArtDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-reports-"));
    try {
      const badCritiqueRes = await client.request("tools/call", {
        name: "record_review_report",
        arguments: { cwd: tmpRepo, artifactDir: reportArtDir, kind: "critique", report: { schemaVersion: 1, position: "bad" } },
      });
      assert.equal(badCritiqueRes.result.isError, true);
      assert.match(badCritiqueRes.result.content[0].text, /Invalid critique\.json/);
      assert.equal(fs.existsSync(path.join(reportArtDir, "astack-trust", "critique.json")), false);

      const recFindings = await client.request("tools/call", {
        name: "record_review_report",
        arguments: {
          cwd: tmpRepo,
          artifactDir: reportArtDir,
          kind: "findings",
          report: {
            schemaVersion: 1,
            headSha,
            baseSha: headSha,
            round: 1,
            verdict: "FAIL",
            summary: "One verifier finding.",
            findings: [
              {
                id: "F-1",
                severity: "important",
                category: "correctness",
                file: "index.js",
                line: 1,
                claim: "Export mismatch.",
                evidence: "Line 1 changed.",
                suggestedFix: "Restore export.",
              },
            ],
            dropped: [],
            reviewMdCompliance: { checked: true, violations: [] },
          },
        },
      });
      assert.equal(recFindings.result.isError, undefined);
      assert.equal(recFindings.result.structuredContent.ok, true);
      assert.equal(fs.existsSync(path.join(reportArtDir, "astack-trust", "findings.json")), true);

      const recCritique = await client.request("tools/call", {
        name: "record_review_report",
        arguments: {
          cwd: tmpRepo,
          artifactDir: reportArtDir,
          kind: "critique",
          report: {
            schemaVersion: 1,
            headSha,
            baseSha: headSha,
            position: "oppose",
            strongestObjection: "Duplicated helper.",
            assumptionsIntroduced: ["Callers sync manually."],
            maintainabilityCost: "high",
            simplerAlternative: "Use shared helper.",
            wouldStrangerUnderstand: false,
            smells: [{ kind: "duplication", file: "index.js", line: 1, detail: "Duplicate block." }],
          },
        },
      });
      assert.equal(recCritique.result.isError, undefined);
      assert.equal(fs.existsSync(path.join(reportArtDir, "astack-trust", "critique.json")), true);

      const recSec = await client.request("tools/call", {
        name: "record_review_report",
        arguments: {
          cwd: tmpRepo,
          artifactDir: reportArtDir,
          kind: "security",
          report: {
            schemaVersion: 1,
            headSha,
            baseSha: headSha,
            round: 1,
            verdict: "PASS",
            summary: "0 security issues.",
            findings: [],
            dropped: [],
            reviewMdCompliance: { checked: true, violations: [] },
          },
        },
      });
      assert.equal(recSec.result.isError, undefined);
      assert.equal(fs.existsSync(path.join(reportArtDir, "astack-trust", "security-findings.json")), true);

      const multiDossier = await client.request("tools/call", {
        name: "get_dossier_detail",
        arguments: { cwd: tmpRepo, artifactDir: reportArtDir },
      });
      assert.equal(multiDossier.result.isError, undefined);
      assert.equal(multiDossier.result.structuredContent.viewModel.reviewSummary.attachedAxesCount, 3);
      assert.match(
        multiDossier.result.structuredContent.viewModel.critic.smells[0].uri,
        /^file:\/\/\/.*index\.js#L1$/,
      );
    } finally {
      fs.rmSync(reportArtDir, { recursive: true, force: true });
    }

    assert.equal(client.getStderr(), "");
  } finally {
    await client.close();
    fs.rmSync(tmpRepo, { recursive: true, force: true });
    fs.rmSync(artifactDir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("validateAStack rejects remote serverUrl or missing scripts in mcp_config.json", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-val-"));
  try {
    fs.writeFileSync(path.join(tmp, "plugin.json"), JSON.stringify({ name: "astack", author: { name: "João Machete" } }));
    fs.writeFileSync(path.join(tmp, "LICENSE"), "Lauren Tan\nJoão Machete\n");
    fs.writeFileSync(
      path.join(tmp, "mcp_config.json"),
      JSON.stringify({
        mcpServers: {
          remote: {
            command: "node",
            serverUrl: "https://example.com/mcp",
            args: ["${PLUGIN_ROOT}/scripts/mcp/missing.mjs"],
          },
        },
      }),
    );
    const report = validateAStack(tmp, { withAgy: false });
    const msgs = report.errors.map((e) => e.message).join("\n");
    assert.match(msgs, /must use local stdio command, never remote serverUrl\/url/);
    assert.match(msgs, /references missing plugin script: scripts\/mcp\/missing\.mjs/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("MCP get_trust_status isolates Auto Mode per conversationId on the same enrolled repo", async () => {
  const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-conv-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-conv-data-"));
  execFileSync("git", ["init", "-b", "main"], { cwd: tmpRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: tmpRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "t"], { cwd: tmpRepo, stdio: "ignore" });
  fs.mkdirSync(path.join(tmpRepo, ".agents"), { recursive: true });
  fs.writeFileSync(
    path.join(tmpRepo, ".agents", "risk-policy.json"),
    JSON.stringify({ schemaVersion: 1, autonomy: { defaultCeiling: 2 } }),
    "utf8",
  );
  execFileSync("git", ["add", "."], { cwd: tmpRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "enroll"], { cwd: tmpRepo, stdio: "ignore" });

  const scope = resolveWorkspaceScope(tmpRepo);
  applyTrustSettingsAction({
    repoId: scope.repoId,
    conversationId: "conv-auto",
    action: { beastOn: true },
    dataDir,
  });

  const client = startMcpClient({}, dataDir);
  try {
    await client.request("initialize", { protocolVersion: "2025-03-26", capabilities: {} });
    client.notify("notifications/initialized");

    const autoRes = await client.request("tools/call", {
      name: "get_trust_status",
      arguments: { cwd: tmpRepo, conversationId: "conv-auto" },
    });
    const manualRes = await client.request("tools/call", {
      name: "get_trust_status",
      arguments: { cwd: tmpRepo, conversationId: "conv-manual" },
    });

    assert.equal(autoRes.result.structuredContent.trust.beastOn, true);
    assert.equal(manualRes.result.structuredContent.trust.beastOn, false);
    assert.match(autoRes.result.content[0].text, /beast=on/);
    assert.match(manualRes.result.content[0].text, /beast=off/);
  } finally {
    await client.close();
    fs.rmSync(tmpRepo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
