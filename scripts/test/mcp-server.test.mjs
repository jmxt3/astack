import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { validateAStack } from "../validate-astack.mjs";
import {
  applyTrustSettingsAction,
  buildDossierPayload,
  createProofBundle,
  readOutcomeLedger,
  readSettingsAudit,
  resolveWorkspaceScope,
  verifyProofBundleDigest,
} from "../trust/index.mjs";
import { TOOL_DEFINITIONS, dispatchToolCall } from "../mcp/tools.mjs";
import { detectRecurringNotes } from "../mcp/control-tower-insights.mjs";
import { startDevHost } from "../mcp/dev-host.mjs";
import { verifySnapshotIntegrity } from "../mcp/src/views/proof-viewer.js";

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
    const manifestVersion = JSON.parse(fs.readFileSync(path.join(rootDir, "plugin.json"), "utf8")).version;
    assert.equal(init.result.serverInfo.name, "astack-trust");
    assert.equal(init.result.serverInfo.version, manifestVersion);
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
      "open_proof_viewer",
      "open_astack_control_tower",
      "get_control_tower_state",
      "open_astack_workbench",
      "get_workbench_state",
      "save_tla_draft",
      "load_tla_draft",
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
      "ui://astack/control-tower.html",
      "ui://astack/doctor.html",
      "ui://astack/intent.html",
      "ui://astack/pr-dossier.html",
      "ui://astack/proof-viewer.html",
      "ui://astack/tla-viewer.html",
      "ui://astack/trust.html",
      "ui://astack/workbench.html",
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
        assert.match(content.text, /<meta name="astack-view" content="arch-audit">/);
        assert.match(content.text, /Architecture audit failed\./);
        assert.match(content.text, /gardeningHits/);
      }
      if (uri === "ui://astack/pr-dossier.html") {
        assert.match(content.text, /<meta name="astack-view" content="pr-dossier">/);
        assert.match(content.text, /Could not compile PR dossier\./);
        assert.match(content.text, /pd-card/);
        assert.match(content.text, /How we know/);
        assert.match(content.text, /What next/);
        assert.match(content.text, /tabular-nums/);
        assert.match(content.text, /dz-draw/);
        assert.match(content.text, /Found by all three reviewers/);
      }
      if (uri === "ui://astack/tla-viewer.html") {
        assert.match(content.text, /<meta name="astack-view" content="tla-viewer">/);
      }
      if (uri === "ui://astack/proof-viewer.html") {
        assert.match(content.text, /<meta name="astack-view" content="proof-viewer">/);
      }
      if (uri === "ui://astack/control-tower.html") {
        assert.match(content.text, /<meta name="astack-view" content="control-tower">/);
      }
      if (uri === "ui://astack/workbench.html") {
        assert.match(content.text, /<meta name="astack-view" content="workbench">/);
        assert.match(content.text, /Quick Commands/);
        assert.match(content.text, /com\.google\.antigravity\/message/);
        assert.ok(Buffer.byteLength(content.text, "utf8") < 1024 * 1024, "workbench bundle must stay < 1 MiB");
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

    const stderrLines = client.getStderr().trim().split(/\r?\n/).filter(Boolean);
    assert.equal(stderrLines.length, 1);
    assert.match(stderrLines[0], /^\[astack-mcp\] negotiated capabilities=.*uiSupported=true$/);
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
    assert.match(autoRes.result.content[0].text, /autoMode=on/);
    assert.match(manualRes.result.content[0].text, /autoMode=off/);
  } finally {
    await client.close();
    fs.rmSync(tmpRepo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("MCP tools/list and resources/list match per-tool golden fixtures under scripts/test/fixtures/mcp-catalog", async () => {
  const fixtureDir = path.join(rootDir, "scripts", "test", "fixtures", "mcp-catalog");
  const client = startMcpClient({});
  try {
    await client.request("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
    });
    client.notify("notifications/initialized");

    const listTools = await client.request("tools/list");
    const listResources = await client.request("resources/list");

    const toolFiles = fs.readdirSync(fixtureDir).filter((f) => f.endsWith(".json") && !f.startsWith("_")).sort();
    const expectedTools = new Map(
      toolFiles.map((f) => [f.replace(/\.json$/, ""), JSON.parse(fs.readFileSync(path.join(fixtureDir, f), "utf8"))]),
    );
    const liveNames = listTools.result.tools.map((t) => t.name).sort();
    assert.deepEqual(liveNames, [...expectedTools.keys()]);
    for (const tool of listTools.result.tools) {
      assert.deepEqual(tool, expectedTools.get(tool.name), `Golden mismatch for tool ${tool.name}`);
    }

    const expectedResources = JSON.parse(fs.readFileSync(path.join(fixtureDir, "_resources.json"), "utf8"));
    assert.deepEqual(listResources.result.resources, expectedResources);
  } finally {
    await client.close();
  }
});

test("MCP server fails closed on UI-only tools for uninitialized and non-UI clients", async () => {
  const scratchRepo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-nonui-"));
  try {
    // 1. Pre-initialize client must fail closed
    const preInitClient = startMcpClient({});
    try {
      const listBefore = await preInitClient.request("tools/list");
      const namesBefore = listBefore.result.tools.map((t) => t.name);
      for (const hidden of [
        "get_dossier_detail",
        "scaffold_repo_policies",
        "open_tla_viewer",
        "open_proof_viewer",
        "get_control_tower_state",
        "get_workbench_state",
        "save_tla_draft",
        "load_tla_draft",
        "apply_trust_settings",
        "record_trust_outcome",
      ]) {
        assert.equal(namesBefore.includes(hidden), false, `Pre-init tools/list exposed ${hidden}`);
        const callRes = await preInitClient.request("tools/call", {
          name: hidden,
          arguments: { cwd: scratchRepo },
        });
        assert.equal(callRes.result.isError, true, `Pre-init tools/call should reject ${hidden}`);
        assert.match(callRes.result.content[0].text, /requires MCP Apps UI capability/);
      }
      assert.equal(fs.existsSync(path.join(scratchRepo, ".agents")), false);
    } finally {
      await preInitClient.close();
    }

    // 2. Non-UI client (capabilities: {}) must fail closed with zero disk writes
    const cliClient = startMcpClient({});
    try {
      await cliClient.request("initialize", { protocolVersion: "2025-03-26", capabilities: {} });
      cliClient.notify("notifications/initialized");

      const listTools = await cliClient.request("tools/list");
      const names = listTools.result.tools.map((t) => t.name);
      for (const hidden of [
        "get_dossier_detail",
        "scaffold_repo_policies",
        "open_tla_viewer",
        "open_proof_viewer",
        "get_control_tower_state",
        "get_workbench_state",
        "save_tla_draft",
        "load_tla_draft",
        "apply_trust_settings",
        "record_trust_outcome",
      ]) {
        assert.equal(names.includes(hidden), false, `Non-UI tools/list exposed ${hidden}`);
        const callRes = await cliClient.request("tools/call", {
          name: hidden,
          arguments: { cwd: scratchRepo },
        });
        assert.equal(callRes.result.isError, true, `Non-UI tools/call should reject ${hidden}`);
        assert.match(callRes.result.content[0].text, /requires MCP Apps UI capability/);
      }
      assert.equal(fs.existsSync(path.join(scratchRepo, ".agents")), false);
      assert.match(cliClient.getStderr(), /uiSupported=false/);
    } finally {
      await cliClient.close();
    }
  } finally {
    fs.rmSync(scratchRepo, { recursive: true, force: true });
  }
});

test("portable .astack-proof bundle passes SHA-256 verification and rejects 1-byte tampering", async () => {
  const { payload } = buildDossierPayload({ cwd: rootDir, writeEvidence: false });
  const bundle = createProofBundle(payload, { workspaceDir: rootDir, now: "2026-12-06T12:00:00Z" });
  assert.equal(verifyProofBundleDigest(bundle).valid, true);
  assert.equal((await verifySnapshotIntegrity(bundle)).valid, true);

  const tampered = structuredClone(bundle);
  tampered.data.viewModel.header.riskLabel = "TAMPERED";
  assert.equal(verifyProofBundleDigest(tampered).valid, false);
  const clientRes = await verifySnapshotIntegrity(tampered);
  assert.equal(clientRes.valid, false);
  assert.match(clientRes.reason, /Integrity mismatch/);

  const spoofedHead = structuredClone(bundle);
  spoofedHead.headSha = "f".repeat(40);
  const serverSpoof = verifyProofBundleDigest(spoofedHead);
  assert.equal(serverSpoof.valid, false);
  assert.match(serverSpoof.reason, /bundle\.headSha/);
  const clientSpoof = await verifySnapshotIntegrity(spoofedHead);
  assert.equal(clientSpoof.valid, false);
  assert.match(clientSpoof.reason, /bundle\.headSha/);
});

test("open_astack_control_tower handles {} empty and multi-repo stores with cold/warm caching", async () => {
  const emptyDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-ct-empty-"));
  const popDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-ct-pop-"));
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-ct-repo-"));
  try {
    const emptyClient = startMcpClient({}, emptyDataDir);
    try {
      await emptyClient.request("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
      });
      emptyClient.notify("notifications/initialized");
      const ctEmpty = await emptyClient.request("tools/call", {
        name: "open_astack_control_tower",
        arguments: {},
      });
      assert.equal(ctEmpty.result.isError, undefined);
      assert.deepEqual(ctEmpty.result.structuredContent.repos, []);
    } finally {
      await emptyClient.close();
    }

    execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "t"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".agents", "risk-policy.json"), JSON.stringify({ schemaVersion: 1 }), "utf8");
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "enroll"], { cwd: repo, stdio: "ignore" });

    const scope = resolveWorkspaceScope(repo);
    applyTrustSettingsAction({
      repoId: scope.repoId,
      workspaceDir: repo,
      action: { promotionMode: "manual" },
      dataDir: popDataDir,
    });

    const popClient = startMcpClient({}, popDataDir);
    try {
      await popClient.request("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
      });
      popClient.notify("notifications/initialized");

      const cold = await popClient.request("tools/call", { name: "get_control_tower_state", arguments: {} });
      assert.equal(cold.result.isError, undefined);
      assert.equal(cold.result.structuredContent.repos.length, 1);
      assert.equal(cold.result.structuredContent.cacheHit, false);

      const warm = await popClient.request("tools/call", { name: "get_control_tower_state", arguments: {} });
      assert.equal(warm.result.isError, undefined);
      assert.equal(warm.result.structuredContent.cacheHit, true);
      assert.match(popClient.getStderr(), /get_control_tower_state cache=warm/);
    } finally {
      await popClient.close();
    }
  } finally {
    fs.rmSync(emptyDataDir, { recursive: true, force: true });
    fs.rmSync(popDataDir, { recursive: true, force: true });
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test("open_astack_workbench invalidates cache on findings, intent, and settings mtime changes and contains zero setInterval", async () => {
  const workbenchSrc = fs.readFileSync(path.join(rootDir, "scripts", "mcp", "src", "views", "workbench.js"), "utf8");
  const commandsSrc = fs.readFileSync(path.join(rootDir, "scripts", "mcp", "src", "views", "commands.js"), "utf8");
  assert.doesNotMatch(workbenchSrc, /\bsetInterval\b/, "workbench.js must never poll with setInterval");
  assert.doesNotMatch(commandsSrc, /\bsetInterval\b/, "commands.js must never poll with setInterval");

  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-wb-repo-"));
  const artDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-wb-art-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-wb-data-"));
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "t"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".agents", "risk-policy.json"), JSON.stringify({ schemaVersion: 1 }), "utf8");
    fs.writeFileSync(path.join(repo, "app.js"), "export const a = 1;\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "ignore" });
    const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
    const scope = resolveWorkspaceScope(repo);

    const client = startMcpClient({}, dataDir);
    try {
      await client.request("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
      });
      client.notify("notifications/initialized");

      const rCold = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDir, stage: "3. Build & Guard", tab: "commands" },
      });
      assert.equal(rCold.result.isError, undefined);
      assert.equal(rCold.result.structuredContent.cacheHit, false);
      assert.equal(rCold.result.structuredContent.tab, "commands");
      assert.equal(rCold.result.structuredContent.commands.schemaVersion, 1);
      assert.equal(rCold.result.structuredContent.commands.activeStageId, "build");
      assert.equal(rCold.result.structuredContent.commands.stages.length, 6);
      const totalBytes = Buffer.byteLength(JSON.stringify(rCold.result), "utf8");
      assert.ok(totalBytes < 1024 * 1024, `Workbench CallToolResult exceeded 1 MiB: ${totalBytes}`);

      const rWarm = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDir, stage: "4. Clean & Harden" },
      });
      assert.equal(rWarm.result.structuredContent.cacheHit, true);
      assert.equal(rWarm.result.structuredContent.stage, "4. Clean & Harden");
      assert.equal(rWarm.result.structuredContent.commands.activeStageId, "build");

      const rReviewWarm = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDir, stage: "5. Live Proof & AI Review" },
      });
      assert.equal(rReviewWarm.result.structuredContent.cacheHit, true);
      assert.equal(rReviewWarm.result.structuredContent.commands.activeStageId, "review");

      // 1. Editing findings.json must invalidate even with unchanged HEAD
      const trustDir = path.join(artDir, "astack-trust");
      fs.mkdirSync(trustDir, { recursive: true });
      fs.writeFileSync(
        path.join(trustDir, "findings.json"),
        JSON.stringify({
          schemaVersion: 1,
          headSha,
          baseSha: headSha,
          round: 1,
          verdict: "PASS",
          summary: "Clean",
          findings: [],
          dropped: [],
          reviewMdCompliance: { checked: true, violations: [] },
        }),
        "utf8",
      );
      const rAfterFindings = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDir, stage: "5. Live Proof & AI Review" },
      });
      assert.equal(rAfterFindings.result.structuredContent.cacheHit, false);

      // 2. Writing an intent.*.json file must invalidate
      await client.request("tools/call", {
        name: "declare_intent",
        arguments: {
          cwd: repo,
          artifactDir: artDir,
          goal: "Test invalidation",
          affectedGlobs: ["app.js"],
          rollbackPlan: "git checkout -- app.js",
        },
      });
      const rAfterIntent = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDir },
      });
      assert.equal(rAfterIntent.result.structuredContent.cacheHit, false);

      // 3. Updating ${PLUGIN_DATA}/trust/<repoId>/settings.json must invalidate
      applyTrustSettingsAction({ repoId: scope.repoId, action: { promotionMode: "manual" }, dataDir });
      const rAfterSettings = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDir },
      });
      assert.equal(rAfterSettings.result.structuredContent.cacheHit, false);

      const catalogPath = path.join(rootDir, "sidecars", "astack_timeline", "command-catalog.json");
      const origStat = fs.statSync(catalogPath);
      try {
        fs.utimesSync(catalogPath, origStat.atime, new Date(origStat.mtimeMs + 2000));
        const rAfterCatalog = await client.request("tools/call", {
          name: "get_workbench_state",
          arguments: { cwd: repo, artifactDir: artDir },
        });
        assert.equal(rAfterCatalog.result.structuredContent.cacheHit, false);
      } finally {
        fs.utimesSync(catalogPath, origStat.atime, origStat.mtime);
      }
    } finally {
      await client.close();
    }
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(artDir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("save_tla_draft and load_tla_draft isolate same basename by sourceHash and clear cleanly on save", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tla-draft-"));
  const client = startMcpClient({}, dataDir);
  try {
    await client.request("initialize", {
      protocolVersion: "2025-03-26",
      capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
    });
    client.notify("notifications/initialized");

    const hashA = "a".repeat(64);
    const hashB = "b".repeat(64);

    const saveA = await client.request("tools/call", {
      name: "save_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashA, draftContent: "edited A" },
    });
    assert.equal(saveA.result.structuredContent.ok, true);

    const saveB = await client.request("tools/call", {
      name: "save_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashB, draftContent: "edited B" },
    });
    assert.equal(saveB.result.structuredContent.ok, true);

    const loadA = await client.request("tools/call", {
      name: "load_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashA },
    });
    const loadB = await client.request("tools/call", {
      name: "load_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashB },
    });
    assert.equal(loadA.result.structuredContent.found, true);
    assert.equal(loadA.result.structuredContent.draftContent, "edited A");
    assert.equal(loadB.result.structuredContent.found, true);
    assert.equal(loadB.result.structuredContent.draftContent, "edited B");

    const clearA = await client.request("tools/call", {
      name: "save_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashA, draftContent: null, clear: true },
    });
    assert.equal(clearA.result.structuredContent.cleared, true);

    const afterClearA = await client.request("tools/call", {
      name: "load_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashA },
    });
    assert.equal(afterClearA.result.structuredContent.found, false);
    const stillB = await client.request("tools/call", {
      name: "load_tla_draft",
      arguments: { fileName: "Spec.tla", sourceHash: hashB },
    });
    assert.equal(stillB.result.structuredContent.found, true);
  } finally {
    await client.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("MCP server enforces inputSchema additionalProperties, ignores args.dataDir overrides, and invalidates Workbench on dirty edits and artifactDir switches", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-sec2-repo-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-sec2-data-"));
  const forgedDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-sec2-forged-"));
  const artDirA = fs.mkdtempSync(path.join(os.tmpdir(), "astack-sec2-art-a-"));
  const artDirB = fs.mkdtempSync(path.join(os.tmpdir(), "astack-sec2-art-b-"));
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "t"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".agents", "risk-policy.json"), JSON.stringify({ schemaVersion: 1 }), "utf8");
    fs.writeFileSync(path.join(repo, "mod.js"), "export const v = 1;\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "ignore" });

    const scope = resolveWorkspaceScope(repo);
    applyTrustSettingsAction({ repoId: scope.repoId, action: { beastOn: true }, conversationId: "conv-sec", dataDir: forgedDataDir });
    const directRes = dispatchToolCall(
      "get_trust_status",
      { cwd: repo, conversationId: "conv-sec", dataDir: forgedDataDir },
      { dataDir, uiSupported: true },
    );
    assert.equal(directRes.structuredContent.trust.beastOn, false);

    const client = startMcpClient({}, dataDir);
    try {
      await client.request("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
      });
      client.notify("notifications/initialized");

      for (const badCall of [
        { name: "compile_pr_dossier", arguments: { cwd: repo, dataDir: forgedDataDir } },
        { name: "get_trust_status", arguments: { cwd: repo, dataDir: forgedDataDir } },
        { name: "save_tla_draft", arguments: { fileName: "Spec.tla", sourceHash: "a".repeat(64), draftContent: "x", dataDir: forgedDataDir } },
      ]) {
        const rejected = await client.request("tools/call", badCall);
        assert.equal(rejected.result.isError, true, `Expected rejection for undeclared dataDir on ${badCall.name}`);
        assert.match(rejected.result.content[0].text, /Unexpected argument/);
      }

      fs.writeFileSync(path.join(repo, "mod.js"), "export const v = 2;\n", "utf8");
      const wb1 = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDirA, conversationId: "conv-wb" },
      });
      assert.equal(wb1.result.structuredContent.cacheHit, false);
      assert.equal(wb1.result.structuredContent.artifactDir, artDirA);
      assert.equal(wb1.result.structuredContent.conversationId, "conv-wb");

      // Re-editing already-modified tracked file (git status --porcelain unchanged) must invalidate cache
      await new Promise((r) => setTimeout(r, 25));
      fs.writeFileSync(path.join(repo, "mod.js"), "export const v = 300;\n", "utf8");
      const wb2 = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDirA, conversationId: "conv-wb" },
      });
      assert.equal(wb2.result.structuredContent.cacheHit, false);

      // Switching between two empty artifactDir paths must return updated artifactDir (NIT-002)
      const wbB = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo, artifactDir: artDirB, conversationId: "conv-wb" },
      });
      assert.equal(wbB.result.structuredContent.cacheHit, false);
      assert.equal(wbB.result.structuredContent.artifactDir, artDirB);
    } finally {
      await client.close();
    }
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(forgedDataDir, { recursive: true, force: true });
    fs.rmSync(artDirA, { recursive: true, force: true });
    fs.rmSync(artDirB, { recursive: true, force: true });
  }
});

test("open_astack_workbench omits aux_pane entrypoint so Overview -> Plugins shows only AStack", () => {
  const wbTool = TOOL_DEFINITIONS.find((t) => t.name === "open_astack_workbench");
  assert.ok(wbTool, "open_astack_workbench must remain registered in TOOL_DEFINITIONS");
  assert.equal(wbTool._meta?.ui?.resourceUri, "ui://astack/workbench.html");
  assert.equal(wbTool._meta?.["com.google.antigravity/ui"], undefined);
});

test("declare_intent resolves ANTIGRAVITY_CONVERSATION_ID via resolveToolConversationId and rejects traversal IDs", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-intent-repo-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-intent-conv-"));
  const artDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-intent-art-"));
  execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "t"], { cwd: repo, stdio: "ignore" });
  fs.writeFileSync(path.join(repo, "README.md"), "# Test\n", "utf8");
  execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "ignore" });
  try {
    const client = startMcpClient({ ANTIGRAVITY_CONVERSATION_ID: "env-conv-123" }, dataDir);
    try {
      await client.request("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
        clientInfo: { name: "test-ui", version: "1.0.0" },
      });
      client.notify("notifications/initialized");
      const okRes = await client.request("tools/call", {
        name: "declare_intent",
        arguments: {
          cwd: repo,
          artifactDir: artDir,
          goal: "Test env conversationId fallback",
          affectedGlobs: ["README.md"],
          rollbackPlan: "git revert HEAD",
        },
      });
      assert.notEqual(okRes.result.isError, true);
      assert.equal(path.basename(okRes.result.structuredContent.targetPath), "intent.env-conv-123.json");

      const badRes = await client.request("tools/call", {
        name: "declare_intent",
        arguments: {
          cwd: repo,
          artifactDir: artDir,
          conversationId: "../escape",
          goal: "Reject traversal",
          affectedGlobs: ["README.md"],
          rollbackPlan: "git revert HEAD",
        },
      });
      assert.equal(badRes.result.isError, true);
    } finally {
      await client.close();
    }
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.rmSync(artDir, { recursive: true, force: true });
  }
});

test("sidecar main.mjs and workbench-state.mjs remain decoupled from scripts/mcp/tools.mjs, and repair-audit CLI prints usage", () => {
  const checkedFiles = [
    path.join(rootDir, "sidecars", "astack_timeline", "main.mjs"),
    path.join(rootDir, "scripts", "mcp", "workbench-state.mjs"),
  ];
  for (const filePath of checkedFiles) {
    const src = fs.readFileSync(filePath, "utf8");
    const importMatches = [...src.matchAll(/from\s+["']([^"']+)["']/g)].map((m) => m[1]);
    for (const spec of importMatches) {
      assert.equal(
        /(?:^|\/)tools\.mjs$/.test(spec),
        false,
        `${path.relative(rootDir, filePath)} must not import tools.mjs (found ${spec})`,
      );
    }
  }

  const cliHelp = execFileSync(process.execPath, [path.join(rootDir, "scripts", "trust", "cli.mjs"), "repair-audit", "--help"], {
    cwd: rootDir,
    encoding: "utf8",
  });
  assert.match(cliHelp, /repair-audit/);
});

test("app-only Control Tower mutation tools fail closed without activeRoot/policy, enforce nested validation and cache invalidation, and expose trustGateEnabled", async () => {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-ct-write-repo-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-mcp-ct-write-data-"));
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "t"], { cwd: repo, stdio: "ignore" });
    fs.mkdirSync(path.join(repo, ".agents"), { recursive: true });
    fs.writeFileSync(
      path.join(repo, ".agents", "risk-policy.json"),
      JSON.stringify({ schemaVersion: 1, autonomy: { defaultCeiling: 2, ceilings: { governance: 2 } } }),
      "utf8",
    );
    fs.writeFileSync(path.join(repo, "app.js"), "export const x = 1;\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "ignore" });

    const scope = resolveWorkspaceScope(repo);
    assert.equal(scope.kind, "enrolled_repo");
    applyTrustSettingsAction({
      repoId: scope.repoId,
      action: { promotionMode: "manual" },
      workspaceDir: repo,
      meta: { baseRef: "main" },
      dataDir,
    });

    const client = startMcpClient({}, dataDir);
    try {
      await client.request("initialize", {
        protocolVersion: "2025-03-26",
        capabilities: { extensions: { "io.modelcontextprotocol/ui": {} } },
      });
      client.notify("notifications/initialized");

      const state1 = await client.request("tools/call", {
        name: "get_control_tower_state",
        arguments: { repoId: scope.repoId },
      });
      assert.equal(typeof state1.result.structuredContent.trustGateEnabled, "boolean");
      assert.equal(state1.result.structuredContent.trustGateEnabled, false);
      assert.equal(typeof state1.result.structuredContent.hooksPath, "string");
      assert.match(state1.result.structuredContent.hooksPath, /hooks\.json$/);
      assert.equal(typeof state1.result.structuredContent.hooksUri, "string");
      assert.match(state1.result.structuredContent.hooksUri, /^file:\/\//);

      // Warm caches
      await client.request("tools/call", { name: "get_control_tower_state", arguments: { repoId: scope.repoId } });
      await client.request("tools/call", { name: "get_workbench_state", arguments: { cwd: repo } });

      // Nested setCeiling validation + governance L2 cap
      const badGov = await client.request("tools/call", {
        name: "apply_trust_settings",
        arguments: { repoId: scope.repoId, setCeiling: { category: "governance", ceiling: 3 } },
      });
      assert.equal(badGov.result.isError, true);
      assert.match(badGov.result.content[0].text, /governance ceiling cannot exceed L2/);

      const badNested = await client.request("tools/call", {
        name: "apply_trust_settings",
        arguments: { repoId: scope.repoId, setCeiling: { category: "tooling", ceiling: 2, extra: true } },
      });
      assert.equal(badNested.result.isError, true);

      // Caller cannot supply source override
      const badSource = await client.request("tools/call", {
        name: "apply_trust_settings",
        arguments: { repoId: scope.repoId, promotionMode: "auto", source: "spoof" },
      });
      assert.equal(badSource.result.isError, true);

      // Valid mutation forces source="control_tower" and invalidates both caches
      const applyOk = await client.request("tools/call", {
        name: "apply_trust_settings",
        arguments: { repoId: scope.repoId, promotionMode: "auto", setCeiling: { category: "tooling", ceiling: 3 } },
      });
      assert.notEqual(applyOk.result.isError, true);
      assert.equal(applyOk.result.structuredContent.source, "control_tower");

      const wbAfterApply = await client.request("tools/call", {
        name: "get_workbench_state",
        arguments: { cwd: repo },
      });
      assert.equal(wbAfterApply.result.structuredContent.cacheHit, false);

      const recOk = await client.request("tools/call", {
        name: "record_trust_outcome",
        arguments: { repoId: scope.repoId, category: "docs", outcome: "clean", note: "UI test" },
      });
      assert.notEqual(recOk.result.isError, true);
      assert.equal(recOk.result.structuredContent.entry.source, "control_tower");
      const ctRepoAfter = recOk.result.structuredContent.controlTower.repos.find((r) => r.repoId === scope.repoId);
      assert.equal(ctRepoAfter.evaluation.categories.docs.history.length, 1);
      assert.equal(ctRepoAfter.evaluation.categories.docs.history[0].note, "UI test");
      assert.equal(Array.isArray(ctRepoAfter.evaluation.recurringPatterns), true);
      assert.equal(typeof ctRepoAfter.evaluation.categories.docs.gradePreviews?.clean?.score, "number");
      assert.equal(typeof ctRepoAfter.evaluation.categories.docs.gradePreviews?.reverted?.level, "number");

      const audit = readSettingsAudit(scope.repoId, { dataDir });
      assert.equal(audit.chainValid, true);
      assert.ok(audit.entries.some((e) => e.action === "set_ceiling" && e.source === "control_tower"));
      const ledger = readOutcomeLedger(scope.repoId, { dataDir });
      assert.equal(ledger.chainValid, true);
      assert.equal(ledger.entries.at(-1).source, "control_tower");

      // Missing activeRoot / policy fails closed
      fs.rmSync(path.join(repo, ".agents", "risk-policy.json"));
      execFileSync("git", ["add", "-A"], { cwd: repo, stdio: "ignore" });
      execFileSync("git", ["commit", "-m", "drop policy"], { cwd: repo, stdio: "ignore" });
      const missingPolicyRes = await client.request("tools/call", {
        name: "apply_trust_settings",
        arguments: { repoId: scope.repoId, promotionMode: "manual" },
      });
      assert.equal(missingPolicyRes.result.isError, true);
      assert.match(missingPolicyRes.result.content[0].text, /policy absent|Failed to load/i);
    } finally {
      await client.close();
    }
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("detectRecurringNotes ignores clean entries, bounds scan window, and dev-host rejects __proto__/toString mock inputs", async () => {
  const staleOld = Array.from({ length: 205 }, (_, idx) => ({
    category: "tooling",
    y: 0.5,
    note: idx < 2 ? "ancient stale motif" : `alpha${idx} beta${idx}`,
  }));
  const recent = [
    ...staleOld,
    { category: "tests", y: 0, note: "Weakened assertion in hook test" },
    { category: "core", y: 0.5, note: "Weakened assertions in core parser" },
    { category: "docs", y: 1, note: "Weakened assertions mention in clean doc" },
  ];
  const patterns = detectRecurringNotes(recent);
  assert.ok(patterns.length >= 1);
  assert.match(patterns[0].phrase, /weakened assertion/i);
  assert.equal(patterns[0].count, 2);
  assert.deepEqual(patterns[0].categories, ["tests", "core"]);
  assert.equal(patterns.some((p) => /ancient stale/i.test(p.phrase)), false);

  const started = await startDevHost({ port: 0, host: "127.0.0.1" });
  try {
    const protoRes = await fetch(`${started.url}api/mock-tool`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "record_trust_outcome",
        arguments: { repoId: "a1b2c3d4e5f60001", category: "__proto__", outcome: "clean" },
      }),
    }).then((r) => r.json());
    assert.equal(protoRes.isError, true);
    assert.equal(({}).score, undefined);

    const toStrRes = await fetch(`${started.url}api/mock-tool`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "record_trust_outcome",
        arguments: { repoId: "a1b2c3d4e5f60001", category: "docs", outcome: "toString" },
      }),
    }).then((r) => r.json());
    assert.equal(toStrRes.isError, true);
  } finally {
    await started.close();
  }
});
