import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  GENESIS_HASH,
  appendOutcome,
  applyTrustSettingsAction,
  classifyObservedOutcome,
  computeBrierScore,
  evaluateRepoTrust,
  isProtectedTrustStorePath,
  listEnrolledRepos,
  readConversationMode,
  readOutcomeLedger,
  readRepoMeta,
  readTrustSettings,
  resolveConversationModePath,
  resolvePluginDataDir,
  resolveTrustStoreDir,
  resolveWorkspaceScope,
  verifyLedgerChain,
  writeConversationModeAtomic,
  writeRepoMetaAtomic,
} from "../trust/index.mjs";
import { createTimelineServer, startTimelineSidecar } from "../../sidecars/astack_timeline/main.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(here, "../..");
const trustCliPath = path.join(rootDir, "scripts", "trust", "cli.mjs");
const sidecarManifestPath = path.join(rootDir, "sidecars", "astack_timeline", "sidecar.json");

function makeEnrolledRepo(prefix = "astack-enrolled-") {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  execFileSync("git", ["init", "-b", "main"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "Tester"], { cwd: dir, stdio: "ignore" });
  fs.mkdirSync(path.join(dir, ".agents"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, ".agents", "risk-policy.json"),
    JSON.stringify({
      schemaVersion: 1,
      autonomy: {
        defaultCeiling: 2,
        ceilings: { docs: 3, tests: 3, ui: 3, skills: 3, tooling: 3, core: 3, governance: 2 },
      },
    }),
    "utf8",
  );
  fs.writeFileSync(path.join(dir, "README.md"), "# Demo\n", "utf8");
  execFileSync("git", ["add", "."], { cwd: dir, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init enrolled"], { cwd: dir, stdio: "ignore" });
  return dir;
}

test("appendOutcome enforces enrolled_repo and 40-hex SHA, builds verifiable hash chain, and freezes on tampering", () => {
  const nonGit = fs.mkdtempSync(path.join(os.tmpdir(), "astack-out-nogit-"));
  const unreg = fs.mkdtempSync(path.join(os.tmpdir(), "astack-out-unreg-"));
  const repo = makeEnrolledRepo();
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-out-data-"));
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd: unreg, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: unreg, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "Tester"], { cwd: unreg, stdio: "ignore" });
    fs.writeFileSync(path.join(unreg, "a.js"), "1\n", "utf8");
    execFileSync("git", ["add", "a.js"], { cwd: unreg, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: unreg, stdio: "ignore" });

    const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();

    assert.throws(
      () => appendOutcome({ workspaceDir: nonGit, category: "docs", outcome: "clean", headSha: sha, dataDir }),
      /enrolled git repositories/i,
    );
    assert.throws(
      () => appendOutcome({ workspaceDir: unreg, category: "docs", outcome: "clean", headSha: sha, dataDir }),
      /enrolled git repositories/i,
    );
    assert.throws(
      () => appendOutcome({ workspaceDir: repo, category: "docs", outcome: "clean", headSha: "not-a-sha", dataDir }),
      /40-hex/i,
    );

    const scope = resolveWorkspaceScope(repo);
    assert.equal(scope.kind, "enrolled_repo");

    const r1 = appendOutcome({
      workspaceDir: repo,
      category: "ui",
      outcome: "clean",
      headSha: sha,
      predictedR: 0.12,
      prNumber: 24,
      now: "2026-11-22T10:00:00Z",
      dataDir,
    });
    const r2 = appendOutcome({
      workspaceDir: repo,
      category: "ui",
      outcome: "approved_with_edits",
      headSha: sha,
      predictedR: 0.3,
      prNumber: 25,
      now: "2026-11-22T11:00:00Z",
      dataDir,
    });
    assert.equal(r2.entry.prevHash, r1.entryHash);

    const readOk = readOutcomeLedger(scope.repoId, { dataDir });
    assert.equal(readOk.chainValid, true);
    assert.equal(readOk.entries.length, 2);
    assert.ok(computeBrierScore(readOk.entries) >= 0 && computeBrierScore(readOk.entries) < 0.1);
    assert.equal(isProtectedTrustStorePath(readOk.ledgerPath, { dataDir }), true);

    const rawLines = fs.readFileSync(readOk.ledgerPath, "utf8").trim().split("\n");
    const tampered = JSON.parse(rawLines[0]);
    tampered.outcome = "clean";
    tampered.predictedR = 0.99;
    rawLines[0] = JSON.stringify(tampered);
    fs.writeFileSync(readOk.ledgerPath, `${rawLines.join("\n")}\n`, "utf8");

    const broken = verifyLedgerChain(fs.readFileSync(readOk.ledgerPath, "utf8"));
    assert.equal(broken.chainValid, false);
    assert.equal(broken.brokenAtLine, 2);

    const frozenTrust = evaluateRepoTrust({ repoId: scope.repoId, dataDir });
    assert.equal(frozenTrust.frozen, true);
    assert.equal(frozenTrust.beastOn, false);
    assert.equal(frozenTrust.categories.ui.level, 0);

    assert.throws(
      () => appendOutcome({ workspaceDir: repo, category: "ui", outcome: "clean", headSha: sha, dataDir }),
      /Hash chain mismatch/i,
    );

    assert.equal(classifyObservedOutcome({ reverted: true }).outcome, "reverted");
    assert.equal(classifyObservedOutcome({ trunkBroken: true }).outcome, "trunk_broken");
    assert.equal(classifyObservedOutcome({ changesRequested: true }).outcome, "approved_with_edits");
    assert.equal(
      classifyObservedOutcome({ branchCommitShas: ["aaa", "bbb"], agentReceiptShas: ["aaa"] }).outcome,
      "approved_with_edits",
    );
    assert.equal(classifyObservedOutcome({}).outcome, "clean");
  } finally {
    fs.rmSync(nonGit, { recursive: true, force: true });
    fs.rmSync(unreg, { recursive: true, force: true });
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("scripts/trust/cli.mjs and Timeline POST /api/trust/settings manage settings atomically with token auth and observe-only sidecar.json", async () => {
  const manifest = JSON.parse(fs.readFileSync(sidecarManifestPath, "utf8"));
  assert.equal(manifest.agent_permissions?.allows_user_interactions, false);
  assert.equal(manifest.arguments, undefined);
  assert.equal(manifest.agent_permissions?.workspace_uris, undefined);
  assert.equal(manifest.agent_permissions?.access_grants, undefined);

  for (const flag of ["--help", "-h"]) {
    const h = spawnSync(process.execPath, [trustCliPath, flag], { encoding: "utf8" });
    assert.equal(h.status, 0);
    assert.match(h.stdout, /Usage: node scripts\/trust\/cli\.mjs/);
  }

  const repo = makeEnrolledRepo("astack-cli-tl-");
  const brainDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-trust-brain-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-trust-data-"));
  const convId = "55555555-6666-7777-8888-999999999999";
  const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
  const scope = resolveWorkspaceScope(repo);

  const cleanEnv = { ...process.env };
  delete cleanEnv.ANTIGRAVITY_CONVERSATION_ID;
  const runCli = (...args) =>
    spawnSync(process.execPath, [trustCliPath, ...args, "--cwd", repo, "--data-dir", dataDir, "--json"], {
      encoding: "utf8",
      env: cleanEnv,
    });

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: repo,
    dataDir,
    token: "trust-secret-token",
    port: 0,
  });

  try {
    const st0 = runCli("status");
    assert.equal(st0.status, 0, st0.stderr);
    const parsed0 = JSON.parse(st0.stdout);
    assert.equal(parsed0.scope.kind, "enrolled_repo");
    assert.equal(parsed0.trust.beastOn, false);
    assert.equal(parsed0.trust.promotionMode, "manual");

    for (let i = 0; i < 5; i++) {
      const rec = runCli("record-outcome", "docs", "clean", "--sha", headSha, "--risk", "0.05");
      assert.equal(rec.status, 0, rec.stderr);
    }

    const after5 = JSON.parse(runCli("status").stdout);
    assert.equal(after5.trust.categories.docs.level, 0, "Manual mode must not auto-promote without confirm");
    assert.equal(after5.trust.categories.docs.promoReady, true);
    assert.equal(after5.trust.categories.docs.eligibleNextLevel, 1);

    assert.equal(runCli("auto", "on").status, 1, "auto toggle without --conversation must fail");
    assert.equal(runCli("auto", "on", "--conversation", convId).status, 0);
    assert.equal(runCli("beast", "off", "--conversation", convId).status, 0);
    assert.equal(runCli("beast", "on", "--conversation", convId).status, 0);
    assert.equal(runCli("ceiling", "docs", "3").status, 0);
    assert.equal(runCli("ceiling", "governance", "3").status, 1, "governance ceiling must reject L3");

    const unauthPost = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ beastOn: false }),
    });
    assert.equal(unauthPost.status, 401);

    const noTokenSrv = await createTimelineServer({
      brainDir,
      workspaceDir: repo,
      dataDir,
      token: "",
      port: 0,
    });
    try {
      const emptyTokPost = await fetch(`${noTokenSrv.url}api/trust/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ beastOn: false }),
      });
      assert.equal(emptyTokPost.status, 401, "Empty token server must fail closed on POST /api/trust/settings");
    } finally {
      await noTokenSrv.close();
    }

    const headers = { "Content-Type": "application/json", "X-Sidecar-Token": "trust-secret-token" };
    const promoRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers,
      body: JSON.stringify({ promoteCategory: "docs" }),
    });
    assert.equal(promoRes.status, 200);
    const promoData = await promoRes.json();
    assert.equal(promoData.trust.categories.docs.level, 1);

    const autoRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers,
      body: JSON.stringify({ promotionMode: "auto" }),
    });
    assert.equal(autoRes.status, 200);
    assert.equal((await autoRes.json()).trust.promotionMode, "auto");

    const tlSnap = await (
      await fetch(`${srv.url}api/timeline?conversationId=${convId}`, {
        headers: { "X-Sidecar-Token": "trust-secret-token" },
      })
    ).json();
    assert.equal(tlSnap.trust.enrolled, true);
    assert.equal(tlSnap.trust.beastOn, true);
    assert.equal(tlSnap.trust.categories.find((c) => c.id === "docs").level, 1);

    const otherConvId = "66666666-7777-8888-9999-aaaaaaaaaaaa";
    const otherSnap = await (
      await fetch(`${srv.url}api/timeline?conversationId=${otherConvId}`, {
        headers: { "X-Sidecar-Token": "trust-secret-token" },
      })
    ).json();
    assert.equal(otherSnap.trust.beastOn, false, "Second conversation on same repo must remain Manual");

    const undoRes = runCli("undo");
    assert.equal(undoRes.status, 0, undoRes.stderr);
    const saved = readTrustSettings(scope.repoId, { dataDir }).settings;
    assert.equal(saved.promotionMode, "manual");

    const sdkRoutes = [];
    class MockResponse {
      constructor(body, opts = {}) {
        this.body = body;
        this.status = opts.status || 200;
        this.contentType = opts.contentType || "application/json";
      }
    }
    class MockSidecarApp {
      constructor() { this.config = { conversationId: convId }; }
      page() {}
      api(routePath, handler, method) { sdkRoutes.push({ routePath, handler, method }); }
      async run() {}
    }
    await startTimelineSidecar({
      brainDir,
      workspaceDir: repo,
      dataDir,
      sdk: { SidecarApp: MockSidecarApp, Response: MockResponse },
    });
    const settingsRoute = sdkRoutes.find((r) => r.routePath === "/api/trust/settings");
    assert.equal(settingsRoute?.method, "POST");
    const sdkResp = await settingsRoute.handler({ beastOn: false });
    assert.equal(sdkResp.status, 200);
    assert.equal(JSON.parse(sdkResp.body).trust.beastOn, false);
  } finally {
    await srv.close();
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(brainDir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("resolvePluginDataDir uses plugin_data default, derives from ANTIGRAVITY_EXECUTABLE_DATA_DIR, and protects both plugin_data and plugin-data", () => {
  const savedEnv = {
    ASTACK_PLUGIN_DATA: process.env.ASTACK_PLUGIN_DATA,
    ANTIGRAVITY_PLUGIN_DATA: process.env.ANTIGRAVITY_PLUGIN_DATA,
    PLUGIN_DATA: process.env.PLUGIN_DATA,
    ANTIGRAVITY_EXECUTABLE_DATA_DIR: process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR,
  };
  try {
    delete process.env.ASTACK_PLUGIN_DATA;
    delete process.env.ANTIGRAVITY_PLUGIN_DATA;
    delete process.env.PLUGIN_DATA;
    delete process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;

    assert.equal(
      resolvePluginDataDir(),
      path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "astack"),
    );

    const root = path.join(os.tmpdir(), "astack-sidecar-root");
    process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR = path.join(root, "sidecar_data", "astack", "astack_timeline", "data");
    assert.equal(resolvePluginDataDir(), path.join(root, "plugin_data", "astack"));

    process.env.ASTACK_PLUGIN_DATA = path.join(root, "explicit-env");
    assert.equal(resolvePluginDataDir(), path.join(root, "explicit-env"));
    assert.equal(resolvePluginDataDir({ dataDir: path.join(root, "explicit-opt") }), path.join(root, "explicit-opt"));

    process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR = path.join(root, "custom_dir", "astack_timeline", "data");
    delete process.env.ASTACK_PLUGIN_DATA;
    assert.equal(
      resolvePluginDataDir(),
      path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "astack"),
    );

    assert.equal(
      isProtectedTrustStorePath(path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "astack", "trust", "abc", "settings.json")),
      true,
    );
    assert.equal(
      isProtectedTrustStorePath(path.join(os.homedir(), ".gemini", "antigravity", "plugin-data", "astack", "trust", "abc", "settings.json")),
      true,
    );
    assert.equal(
      isProtectedTrustStorePath(path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "astack", "trust", "abc", "sessions", "conv-1.json")),
      true,
    );
  } finally {
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val === undefined) delete process.env[key];
      else process.env[key] = val;
    }
  }
});

test("per-conversation Auto mode is isolated per conversationId, ignores legacy settings.json beastOn, and fails closed when corrupt", () => {
  const repo = makeEnrolledRepo("astack-conv-mode-");
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-conv-mode-data-"));
  try {
    const scope = resolveWorkspaceScope(repo);
    assert.equal(scope.kind, "enrolled_repo");

    const storeDir = resolveTrustStoreDir(scope.repoId, { dataDir });
    fs.mkdirSync(storeDir, { recursive: true });
    fs.writeFileSync(
      path.join(storeDir, "settings.json"),
      JSON.stringify({ schemaVersion: 1, beastOn: true, promotionMode: "manual" }, null, 2),
      "utf8",
    );

    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-a", dataDir }).beastOn, false);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-b", dataDir }).beastOn, false);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, dataDir }).beastOn, false);

    assert.throws(
      () => applyTrustSettingsAction({ repoId: scope.repoId, action: { beastOn: true }, dataDir }),
      /conversationId is required/i,
    );
    assert.throws(
      () => applyTrustSettingsAction({ repoId: scope.repoId, conversationId: "   ", action: { beastOn: true }, dataDir }),
      /conversationId is required/i,
    );

    const toggledA = applyTrustSettingsAction({
      repoId: scope.repoId,
      conversationId: "conv-a",
      action: { beastOn: true },
      dataDir,
    });
    assert.equal(toggledA.trust.beastOn, true);
    assert.equal(isProtectedTrustStorePath(toggledA.modePath, { dataDir }), true);

    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-a", dataDir }).beastOn, true);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-b", dataDir }).beastOn, false);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, dataDir }).beastOn, false);

    const resolvedB = resolveConversationModePath(scope.repoId, "conv-b", { dataDir });
    fs.mkdirSync(resolvedB.sessionsDir, { recursive: true });
    fs.writeFileSync(resolvedB.modePath, "{corrupt json", "utf8");
    const corruptB = readConversationMode(scope.repoId, "conv-b", { dataDir });
    assert.ok(corruptB.parseError);
    assert.equal(corruptB.mode.beastOn, false);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-b", dataDir }).beastOn, false);

    const directWrite = writeConversationModeAtomic(scope.repoId, "conv-c", { beastOn: true }, { dataDir });
    assert.equal(directWrite.mode.beastOn, true);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-c", dataDir }).beastOn, true);
    assert.equal(evaluateRepoTrust({ repoId: scope.repoId, conversationId: "conv-b", dataDir }).beastOn, false);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("verifyLedgerChain rejects tampered terminal y score mismatches and evaluateRepoTrust freezes on tampering", () => {
  const repo = makeEnrolledRepo("astack-y-tamper-");
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-y-tamper-data-"));
  try {
    const scope = resolveWorkspaceScope(repo);
    assert.equal(scope.kind, "enrolled_repo");
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();

    const badEntries = [
      { outcome: "reverted", y: 1 },
      { outcome: "clean", y: 100 },
      { outcome: "clean", y: "1" },
      { outcome: "clean" },
    ];
    for (const bad of badEntries) {
      const entry = {
        schemaVersion: 1,
        ts: "2026-11-22T12:00:00Z",
        repoId: scope.repoId,
        category: "core",
        headSha: sha,
        prNumber: 99,
        predictedR: 0,
        source: "manual",
        note: "",
        sampledAudit: false,
        auditCompleted: null,
        prevHash: GENESIS_HASH,
        ...bad,
      };
      const res = verifyLedgerChain(`${JSON.stringify(entry)}\n`);
      assert.equal(res.chainValid, false);
      assert.equal(res.brokenAtLine, 1);
      assert.match(res.reason, /Outcome score mismatch/i);
    }

    const r1 = appendOutcome({
      workspaceDir: repo,
      category: "core",
      outcome: "reverted",
      headSha: sha,
      predictedR: 0.1,
      prNumber: 101,
      now: "2026-11-22T12:05:00Z",
      dataDir,
    });
    const rawLine = JSON.parse(fs.readFileSync(r1.ledgerPath, "utf8").trim());
    rawLine.y = 1;
    fs.writeFileSync(r1.ledgerPath, `${JSON.stringify(rawLine)}\n`, "utf8");

    const frozen = evaluateRepoTrust({ repoId: scope.repoId, dataDir });
    assert.equal(frozen.chainValid, false);
    assert.equal(frozen.frozen, true);
    assert.equal(frozen.beastOn, false);
    assert.equal(frozen.categories.core.level, 0);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("listEnrolledRepos is pure read-only, tolerates corrupt meta/stray dirs/symlinks, and survives deleted worktrees via commonDir", () => {
  const repo = makeEnrolledRepo("astack-list-wt-");
  const wt = fs.mkdtempSync(path.join(os.tmpdir(), "astack-list-wt-branch-"));
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-list-data-"));
  fs.rmSync(wt, { recursive: true, force: true });
  try {
    execFileSync("git", ["worktree", "add", "-b", "feat/wt-meta", wt], { cwd: repo, stdio: "ignore" });
    const wtSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: wt, encoding: "utf8" }).trim();
    const scope = resolveWorkspaceScope(wt);
    assert.equal(scope.kind, "enrolled_repo");

    appendOutcome({
      workspaceDir: wt,
      category: "ui",
      outcome: "clean",
      headSha: wtSha,
      predictedR: 0.1,
      prNumber: 7,
      now: "2026-12-01T10:00:00Z",
      dataDir,
    });
    const metaAfterAppend = readRepoMeta(scope.repoId, { dataDir });
    assert.equal(metaAfterAppend.present, true);
    assert.ok(metaAfterAppend.meta.commonDir);
    assert.ok(metaAfterAppend.meta.recentRoots.some((r) => path.resolve(r) === path.resolve(wt)));

    // Remove the ephemeral worktree while commonDir in main repo still exists
    execFileSync("git", ["worktree", "remove", "--force", wt], { cwd: repo, stdio: "ignore" });

    // Plant a stray non-repo directory, a corrupt meta.json repo dir, and a best-effort symlink
    const trustRoot = path.join(dataDir, "trust");
    fs.mkdirSync(path.join(trustRoot, "not-a-valid-repo-id"), { recursive: true });
    const corruptRepoDir = path.join(trustRoot, "deadbeefcafebabe");
    fs.mkdirSync(corruptRepoDir, { recursive: true });
    fs.writeFileSync(path.join(corruptRepoDir, "meta.json"), "{corrupt json", "utf8");
    try {
      fs.symlinkSync(corruptRepoDir, path.join(trustRoot, "abcdef1234567890"), "dir");
    } catch {
      // Symlink creation may require elevation on Windows; continue safely
    }

    const beforeDirMtime = fs.statSync(trustRoot).mtimeMs;
    const beforeRepoMtime = fs.statSync(path.join(trustRoot, scope.repoId)).mtimeMs;

    const list = listEnrolledRepos({ dataDir });

    const afterDirMtime = fs.statSync(trustRoot).mtimeMs;
    const afterRepoMtime = fs.statSync(path.join(trustRoot, scope.repoId)).mtimeMs;
    assert.equal(afterDirMtime, beforeDirMtime, "listEnrolledRepos must not mutate trust root");
    assert.equal(afterRepoMtime, beforeRepoMtime, "listEnrolledRepos must not mutate repo dir");

    const foundMain = list.find((r) => r.repoId === scope.repoId);
    assert.ok(foundMain, "enrolled repo discovered via listEnrolledRepos");
    assert.equal(foundMain.commonDirExists, true);
    assert.equal(foundMain.rootMissing, false, "survives worktree deletion when commonDir still exists");
    assert.equal(foundMain.outcomeCount, 1);
    assert.equal(foundMain.chainValid, true);

    const foundCorrupt = list.find((r) => r.repoId === "deadbeefcafebabe");
    assert.ok(foundCorrupt, "corrupt meta.json repo still returned safely without throwing");
    assert.ok(foundCorrupt.metaError);
    assert.equal(list.some((r) => r.repoId === "not-a-valid-repo-id"), false);
    assert.equal(list.some((r) => r.repoId === "abcdef1234567890"), false);

    // Non-existent dataDir returns empty array with zero writes
    const emptyDataDir = path.join(os.tmpdir(), `astack-empty-${Date.now()}`);
    assert.deepEqual(listEnrolledRepos({ dataDir: emptyDataDir }), []);
    assert.equal(fs.existsSync(emptyDataDir), false);
  } finally {
    fs.rmSync(wt, { recursive: true, force: true });
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("withTrustStoreLock retries transient EPERM/EBUSY/EACCES on Windows and fails immediately on POSIX", () => {
  const dir = makeEnrolledRepo("astack-lock-retry-");
  const scope = resolveWorkspaceScope(dir, { baseRef: "main" });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-lock-retry-pd-"));
  const origOpenSync = fs.openSync;
  const injectedCodes = ["EPERM", "EBUSY", "EACCES"];
  let lockAttempts = 0;

  fs.openSync = function patchedOpenSync(targetPath, flags, mode) {
    if (String(targetPath).endsWith("settings.lock") && flags === "wx" && lockAttempts < injectedCodes.length) {
      const err = new Error(`mock transient ${injectedCodes[lockAttempts]}`);
      err.code = injectedCodes[lockAttempts];
      lockAttempts += 1;
      throw err;
    }
    return origOpenSync.call(fs, targetPath, flags, mode);
  };

  try {
    if (process.platform === "win32") {
      applyTrustSettingsAction({
        repoId: scope.repoId,
        action: { setCeiling: { category: "docs", ceiling: 3 } },
        dataDir,
      });
      assert.equal(lockAttempts, injectedCodes.length);
      assert.equal(readTrustSettings(scope.repoId, { dataDir }).settings.ceilings.docs, 3);
    } else {
      assert.throws(
        () =>
          applyTrustSettingsAction({
            repoId: scope.repoId,
            action: { setCeiling: { category: "docs", ceiling: 3 } },
            dataDir,
          }),
        (err) => err?.code === "EPERM",
      );
      assert.equal(lockAttempts, 1);
    }
  } finally {
    fs.openSync = origOpenSync;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});
