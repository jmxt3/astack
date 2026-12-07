import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import { createTimelineServer, startTimelineSidecar } from "./main.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAIN_PATH = path.join(__dirname, "main.mjs");

function writeText(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

test("main.mjs --help and -h exit 0 with Usage text and zero module warnings", () => {
  for (const flag of ["--help", "-h"]) {
    const res = spawnSync(process.execPath, [MAIN_PATH, flag], { encoding: "utf8" });
    assert.equal(res.status, 0, `${flag} failed: ${res.stderr}`);
    assert.doesNotMatch(res.stderr, /MODULE_TYPELESS_PACKAGE_JSON/);
    assert.match(res.stdout, /usage:/i);
  }
});

test("createTimelineServer serves static assets, ETag caching, traversal rejection, token auth, and live updates", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-srv-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "11111111-2222-3333-4444-555555555555";
  const headSha = "0123456789abcdef0123456789abcdef01234567";

  writeText(path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(path.join(workspaceDir, ".git", "HEAD"), `${headSha}\n`);
  writeText(path.join(brainDir, convId, "implementation_plan.md"), "# Plan\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    `${JSON.stringify({
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      created_at: "2026-11-20T12:00:00Z",
      content: "<USER_REQUEST>/plan build feature</USER_REQUEST>",
    })}\n`,
  );

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir,
    token: "secret-token",
    port: 0,
  });

  try {
    const htmlRes = await fetch(`${srv.url}`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get("content-type") ?? "", /text\/html/);
    const htmlText = await htmlRes.text();
    assert.match(htmlText, /AStack Timeline/);
    assert.match(htmlText, /data-testid="cmd-popover"/);
    assert.match(htmlText, /data-testid="timeline-footer"/);
    assert.match(htmlText, /data-testid="timeline-setup"/);
    assert.match(htmlText, /data-testid="timeline-setup-drawer"/);
    assert.match(htmlText, /id="living-rail"/);
    assert.match(htmlText, /class="timeline-wrap"/);
    assert.match(htmlText, /data-testid="rail-announcer"/);
    assert.match(htmlText, /data-testid="focus-strip"/);
    assert.match(htmlText, /data-testid="focus-artifacts"/);
    assert.match(htmlText, /data-testid="btw-form"/);
    assert.match(htmlText, /data-testid="delegate-view"/);
    assert.match(htmlText, /data-testid="dossier-view"/);
    assert.match(htmlText, /data-testid="audit-view"/);
    assert.match(htmlText, /data-testid="artifact-view"/);
    assert.doesNotMatch(htmlText, /id="next-bar"|data-testid="timeline-next"|data-testid="timeline-scene"|id="scene-section"/);

    const logoRes = await fetch(`${srv.url}logo.svg`);
    assert.equal(logoRes.status, 200);
    assert.match(logoRes.headers.get("content-type") ?? "", /image\/svg\+xml/);
    const logoText = await logoRes.text();
    assert.match(logoText, /astack app icon \(dark\)/);

    const cssRes = await fetch(`${srv.url}styles.css`);
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.headers.get("content-type") ?? "", /text\/css/);
    const cssText = await cssRes.text();
    assert.match(cssText, /--tl-done:/);
    assert.match(cssText, /\.setup-card\b/);
    assert.match(cssText, /\.living-rail\b/);
    assert.match(cssText, /\.stage-stats\b/);
    assert.match(cssText, /\.chip-active-dot\b/);
    assert.doesNotMatch(cssText, /\.scene-next\b|\.scene-section\b/);

    const jsRes = await fetch(`${srv.url}app.js`);
    assert.equal(jsRes.status, 200);
    assert.match(jsRes.headers.get("content-type") ?? "", /javascript/);
    const jsText = await jsRes.text();
    assert.match(jsText, /chip-active-dot/);
    assert.match(jsText, /showStatusPopover/);
    assert.match(jsText, /open-dossier-view/);
    assert.match(jsText, /open-audit-view/);
    assert.match(jsText, /is-internal/);
    assert.match(jsText, /not a slash command/);
    assert.doesNotMatch(jsText, /getElementById\("next-bar"\)/);

    const railRes = await fetch(`${srv.url}living-rail.js`);
    assert.equal(railRes.status, 200);
    assert.match(railRes.headers.get("content-type") ?? "", /javascript/);
    assert.match(await railRes.text(), /window\.createLivingRail/);

    const threeRes = await fetch(`${srv.url}vendor/three.min.js`);
    assert.equal(threeRes.status, 404);

    const sceneRes = await fetch(`${srv.url}scene-3d.js`);
    assert.equal(sceneRes.status, 404);

    const catalogRes = await fetch(`${srv.url}catalog.js`);
    assert.equal(catalogRes.status, 200);
    assert.match(catalogRes.headers.get("content-type") ?? "", /javascript/);
    const catalogText = await catalogRes.text();
    assert.match(catalogText, /window\.ASTACK_CATALOG\s*=/);
    assert.match(catalogText, /watch-pr\.mjs/);
    assert.match(catalogText, /pr-dossier\.mjs/);
    assert.match(catalogText, /\/astack-mode babysit/);
    assert.match(catalogText, /\/astack-mode release-and-postmortem/);
    assert.doesNotMatch(catalogText, /Not wired yet/);

    const preloadRes = await fetch(`${srv.url}preload.js`);
    assert.equal(preloadRes.status, 200);
    const preloadText = await preloadRes.text();
    assert.match(preloadText, /window\.sidecar/);
    assert.match(preloadText, /getWorkspaceUris/);

    const unauth = await fetch(`${srv.url}api/timeline?conversationId=${convId}`);
    assert.equal(unauth.status, 401);

    const headers = { "x-sidecar-token": "secret-token" };
    const badConv = await fetch(`${srv.url}api/timeline?conversationId=../escape`, { headers });
    assert.equal(badConv.status, 400);

    const badMethod = await fetch(`${srv.url}api/timeline?conversationId=${convId}`, {
      method: "POST",
      headers,
    });
    assert.equal(badMethod.status, 405);

    const firstRes = await fetch(`${srv.url}api/timeline?conversationId=${convId}`, { headers });
    assert.equal(firstRes.status, 200);
    const first = await firstRes.json();
    assert.equal(first.stages.length, 4);
    assert.equal(first.setup.status, "ready");
    assert.ok(first.activity && typeof first.activity.agentsWorkingCount === "number");
    assert.ok(Array.isArray(first.setup.autoSubCommands) && first.setup.autoSubCommands.length > 0);
    assert.ok(Array.isArray(first.setup.moreCommands) && first.setup.moreCommands.length > 0);
    for (const st of first.stages) {
      assert.ok(typeof st.collapsedSummary === "string" && st.collapsedSummary.length > 0);
      assert.ok(Array.isArray(st.artifacts));
      assert.ok(Array.isArray(st.autoSubCommands) && st.autoSubCommands.length > 0);
      assert.ok(Array.isArray(st.moreCommands) && st.moreCommands.length > 0);
    }
    const secAudit = first.stages[2].moreCommands.find((c) => c.command === "/security-audit");
    assert.equal(secAudit?.copyText, "/security-audit");
    assert.equal(first.stages[0].status, "waiting_gate");
    assert.equal(first.nextAction.command, "Proceed");
    assert.ok(first.etag);

    const cachedRes = await fetch(`${srv.url}api/timeline?conversationId=${convId}&etag=${first.etag}`, { headers });
    assert.equal(cachedRes.status, 200);
    const cached = await cachedRes.json();
    assert.equal(cached.unchanged, true);
    assert.equal(cached.etag, first.etag);

    fs.appendFileSync(
      path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
      `${JSON.stringify({
        step_index: 1,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        created_at: "2026-11-20T12:01:00Z",
        content: "approved",
      })}\n`,
      "utf8",
    );

    const nextRes = await fetch(`${srv.url}api/timeline?conversationId=${convId}&etag=${first.etag}`, { headers });
    assert.equal(nextRes.status, 200);
    const updated = await nextRes.json();
    assert.notEqual(updated.etag, first.etag);
    assert.equal(updated.stages[0].status, "done");
    assert.equal(updated.stages[1].status, "next");
    assert.equal(updated.nextAction.command, "/astack-mode");

    writeText(path.join(brainDir, convId, "diagram.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>");

    const unauthArt = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=implementation_plan.md`);
    assert.equal(unauthArt.status, 401);

    const mdArtRes = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=implementation_plan.md`, { headers });
    assert.equal(mdArtRes.status, 200);
    const mdArt = await mdArtRes.json();
    assert.equal(mdArt.name, "implementation_plan.md");
    assert.equal(mdArt.kind, "markdown");
    assert.equal(mdArt.content, "# Plan\n");

    const rawMdRes = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=implementation_plan.md&raw=1`, { headers });
    assert.equal(rawMdRes.status, 200);
    assert.match(rawMdRes.headers.get("content-type") ?? "", /text\/markdown/);
    assert.equal(rawMdRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(await rawMdRes.text(), "# Plan\n");

    const rawSvgRes = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=diagram.svg&raw=1`, { headers });
    assert.equal(rawSvgRes.status, 200);
    assert.match(rawSvgRes.headers.get("content-type") ?? "", /image\/svg\+xml/);
    assert.equal(rawSvgRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(rawSvgRes.headers.get("content-security-policy"), "sandbox");

    const badConvArt = await fetch(`${srv.url}api/artifact?conversationId=not-a-uuid&name=implementation_plan.md`, { headers });
    assert.equal(badConvArt.status, 400);

    const traversalArt = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=..%2Ffoo.md`, { headers });
    assert.equal(traversalArt.status, 400);

    const disallowedExtArt = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=transcript.jsonl`, { headers });
    assert.equal(disallowedExtArt.status, 403);

    const missingArt = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=nonexistent.md`, { headers });
    assert.equal(missingArt.status, 404);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer resolves workspaceUri on idle conversations, rejects invalid paths, and preserves explicitWorkspace precedence", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-ws-"));
  const brainDir = path.join(root, "brain");
  const configuredRepo = path.join(root, "configured");
  const unconfiguredRepo = path.join(root, "unconfigured");
  const notADirFile = path.join(root, "file.txt");

  writeText(path.join(configuredRepo, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  fs.mkdirSync(unconfiguredRepo, { recursive: true });
  fs.mkdirSync(brainDir, { recursive: true });
  writeText(notADirFile, "not a dir\n");

  const prevConvEnv = process.env.ANTIGRAVITY_CONVERSATION_ID;
  const prevWsEnv = process.env.ANTIGRAVITY_WORKSPACE_DIR;
  delete process.env.ANTIGRAVITY_CONVERSATION_ID;
  delete process.env.ANTIGRAVITY_WORKSPACE_DIR;

  const dynamicSrv = await createTimelineServer({ brainDir, conversationId: "", port: 0 });
  const pinnedSrv = await createTimelineServer({ brainDir, conversationId: "", workspaceDir: configuredRepo, port: 0 });

  try {
    const cfgUri = encodeURIComponent(pathToFileURL(configuredRepo).href);
    const uncfgUri = encodeURIComponent(pathToFileURL(unconfiguredRepo).href);
    const fileUri = encodeURIComponent(pathToFileURL(notADirFile).href);

    const cfgSnap = await (await fetch(`${dynamicSrv.url}api/timeline?workspaceUri=${cfgUri}`)).json();
    assert.equal(cfgSnap.hasConversation, false);
    assert.equal(cfgSnap.setup.status, "ready");
    assert.equal(cfgSnap.stages[0].status, "next");
    assert.equal(cfgSnap.nextAction.command, "/plan");

    const uncfgSnap = await (await fetch(`${dynamicSrv.url}api/timeline?workspaceUri=${uncfgUri}`)).json();
    assert.equal(uncfgSnap.setup.status, "needs_setup");
    assert.equal(uncfgSnap.nextAction.stageId, "setup");
    assert.equal(uncfgSnap.nextAction.command, "/setup-astack");

    const badUriSnap = await (await fetch(`${dynamicSrv.url}api/timeline?workspaceUri=${fileUri}`)).json();
    assert.equal(badUriSnap.setup.status, "unknown");
    assert.equal(badUriSnap.nextAction.command, "/plan");

    const relPathSnap = await (await fetch(`${dynamicSrv.url}api/timeline?workspaceUri=relative/path`)).json();
    assert.equal(relPathSnap.setup.status, "unknown");
    assert.equal(relPathSnap.nextAction.command, "/plan");

    for (const remoteTarget of ["file://evil.invalid/share", "\\\\evil.invalid\\share", "//evil.invalid/share"]) {
      const remoteSnap = await (
        await fetch(`${dynamicSrv.url}api/timeline?workspaceUri=${encodeURIComponent(remoteTarget)}`)
      ).json();
      assert.equal(remoteSnap.setup.status, "unknown");
      assert.equal(remoteSnap.workspace, null);
    }

    const pinnedSnap = await (await fetch(`${pinnedSrv.url}api/timeline?workspaceUri=${uncfgUri}`)).json();
    assert.equal(pinnedSnap.workspace, path.resolve(configuredRepo));
    assert.equal(pinnedSnap.setup.status, "ready");
  } finally {
    if (prevConvEnv !== undefined) process.env.ANTIGRAVITY_CONVERSATION_ID = prevConvEnv;
    if (prevWsEnv !== undefined) process.env.ANTIGRAVITY_WORKSPACE_DIR = prevWsEnv;
    await dynamicSrv.close();
    await pinnedSrv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function rawTcpHttpRequest(port, rawRequest) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(port, "127.0.0.1", () => sock.write(rawRequest));
    let raw = "";
    sock.setEncoding("utf8");
    sock.on("data", (chunk) => {
      raw += chunk;
    });
    sock.on("end", () => resolve(raw));
    sock.on("error", reject);
  });
}

function requestHostStatus(port, reqPath, hostHeader) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        path: reqPath,
        method: "GET",
        headers: { Host: hostHeader },
      },
      (res) => resolve(res.statusCode),
    );
    req.on("error", reject);
    req.end();
  });
}

test("createTimelineServer blocks DNS rebinding Host headers, malformed request targets, and sidecar_sdk routes use POST", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-sec-"));
  const brainDir = path.join(root, "brain");
  const convId = "11111111-2222-3333-4444-555555555555";
  writeText(path.join(brainDir, convId, "implementation_plan.md"), "# Plan\nSafe\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    `${JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "<USER_REQUEST>/plan ok</USER_REQUEST>" })}\n`,
  );

  const srv = await createTimelineServer({ brainDir, token: "sec-tok", port: 0 });
  try {
    const port = srv.port;
    const postTl = await fetch(`${srv.url}api/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Sidecar-Token": "sec-tok" },
      body: JSON.stringify({ conversationId: convId }),
    });
    assert.equal(postTl.status, 405, "Standalone server remains strictly read-only GET/HEAD");

    assert.equal(await requestHostStatus(port, "/", `rebind.attacker.example:${port}`), 403);
    assert.equal(await requestHostStatus(port, "/preload.js", `127.0.0.1:${port + 1}`), 403);

    const malformedResp = await rawTcpHttpRequest(
      port,
      `GET http://a:b/ HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nConnection: close\r\n\r\n`,
    );
    assert.match(malformedResp, /^HTTP\/1\.1 400 Bad Request/);

    const aliveAfter = await fetch(`${srv.url}api/timeline?conversationId=${convId}`, {
      headers: { "X-Sidecar-Token": "sec-tok" },
    });
    assert.equal(aliveAfter.status, 200);

    const routes = [];
    class MockResponse {
      constructor(body, opts = {}) {
        this.body = body;
        this.contentType = opts.contentType || "text/plain";
        this.status = opts.status || 200;
        this.headers = opts.headers;
      }
    }
    class MockSidecarApp {
      constructor() {
        this.config = { conversationId: convId };
      }
      page() {}
      api(routePath, handler, method) {
        routes.push({ routePath, handler, method });
      }
      async run() {}
    }

    const started = await startTimelineSidecar({
      brainDir,
      sdk: { SidecarApp: MockSidecarApp, Response: MockResponse },
    });
    assert.equal(started.mode, "sidecar_sdk");

    const tlRoute = routes.find((r) => r.routePath === "/api/timeline");
    const artRoute = routes.find((r) => r.routePath === "/api/artifact");
    assert.equal(tlRoute?.method, "POST");
    assert.equal(artRoute?.method, "POST");

    const tlResp = await tlRoute.handler({});
    assert.equal(tlResp.status, 200);
    assert.equal(JSON.parse(tlResp.body).conversationId, convId);

    const artResp = await artRoute.handler({ name: "implementation_plan.md" });
    assert.equal(artResp.status, 200);
    assert.equal(JSON.parse(artResp.body).kind, "markdown");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("CLI --standalone generates an ephemeral token when ANTIGRAVITY_SIDECAR_UI_TOKEN is unset", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-cli-"));
  const brainDir = path.join(root, "brain");
  const convId = "conv-cli-check";
  writeText(path.join(brainDir, convId, "implementation_plan.md"), "# Plan\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    `${JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "<USER_REQUEST>/plan ok</USER_REQUEST>" })}\n`,
  );

  const env = { ...process.env };
  delete env.ANTIGRAVITY_SIDECAR_UI_TOKEN;
  const child = spawn(process.execPath, [MAIN_PATH, "--port", "0", "--standalone", "--allow-fixture-ids", "--brain-dir", brainDir], {
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    const urlStr = await new Promise((resolve, reject) => {
      let buf = "";
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for startup banner: ${buf}`)), 5000);
      child.stdout.on("data", (chunk) => {
        buf += chunk.toString("utf8");
        const m = buf.match(/listening at (http:\/\/127\.0\.0\.1:\d+\/\?token=[0-9a-f]+)/i);
        if (m) {
          clearTimeout(timer);
          resolve(m[1]);
        }
      });
      child.stderr.on("data", (chunk) => {
        buf += chunk.toString("utf8");
      });
      child.once("exit", (code) => {
        clearTimeout(timer);
        reject(new Error(`Exited early with ${code}: ${buf}`));
      });
    });

    const parsed = new URL(urlStr);
    const token = parsed.searchParams.get("token");
    assert.ok(token && token.length >= 32);

    const noTok = await fetch(`${parsed.origin}/api/timeline?conversationId=${convId}`);
    assert.equal(noTok.status, 401);

    const withHeader = await fetch(`${parsed.origin}/api/timeline?conversationId=${convId}`, {
      headers: { "X-Sidecar-Token": token },
    });
    assert.equal(withHeader.status, 200);
  } finally {
    child.kill();
    await new Promise((resolve) => child.once("exit", resolve));
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer reports nextAction.inProgress when /plan is active before implementation_plan.md", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-active-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "22222222-3333-4444-5555-666666666666";

  writeText(path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    `${JSON.stringify({
      step_index: 0,
      source: "USER_EXPLICIT",
      type: "USER_INPUT",
      created_at: "2026-11-20T12:00:00Z",
      content: "<USER_REQUEST>/plan /astack-mode design auth</USER_REQUEST>",
    })}\n`,
  );

  const srv = await createTimelineServer({ brainDir, workspaceDir, port: 0 });
  try {
    const res = await fetch(`${srv.url}api/timeline?conversationId=${convId}`);
    assert.equal(res.status, 200);
    const snap = await res.json();
    assert.equal(snap.doneCount, 0);
    assert.equal(snap.stages[0].status, "active");
    assert.equal(snap.stages[0].commands.find((c) => c.command === "/plan")?.state, "active");
    assert.equal(snap.stages[1].status, "pending");
    assert.equal(snap.nextAction.stageId, "plan");
    assert.equal(snap.nextAction.inProgress, true);

    const [appRes, cssRes] = await Promise.all([
      fetch(`${srv.url}app.js`),
      fetch(`${srv.url}styles.css`),
    ]);
    assert.equal(appRes.status, 200);
    assert.equal(cssRes.status, 200);
    const [appJs, cssText] = await Promise.all([appRes.text(), cssRes.text()]);
    assert.doesNotMatch(appJs, /snap\.branch !== snap\.workspaceName/);
    assert.match(appJs, /timeline-risk-badge/);
    assert.match(appJs, /timeline-freshness/);
    assert.doesNotMatch(appJs, /build-stale-callout/);
    assert.doesNotMatch(appJs, /Needs re-verify/);
    assert.match(appJs, /Critical risk/);
    assert.doesNotMatch(appJs, /focus-drawer-agents/);
    assert.match(appJs, /stage-subagents-/);
    assert.match(appJs, /focus-drawer-prs/);
    assert.match(appJs, /focus-drawer-tasks/);
    assert.match(cssText, /\.living-rail\s*\{[^}]*top:\s*-32px/);
    assert.doesNotMatch(cssText, /\.subcmd-pill\.stale-action/);
    assert.match(cssText, /\.pr-badge\.merged/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer caches async PR status enrichment and returns open/merged PR KPI counts", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-prs-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "33333333-4444-5555-6666-777777777777";

  writeText(path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(path.join(brainDir, convId, "implementation_plan.md"), "# Plan\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    [
      JSON.stringify({
        step_index: 0,
        type: "PLANNER_RESPONSE",
        created_at: "2026-11-21T11:00:00Z",
        tool_calls: [{ name: "run_command", args: { CommandLine: 'gh pr create --title "PR A" --body "ok"' } }],
      }),
      JSON.stringify({
        step_index: 1,
        type: "GENERIC",
        created_at: "2026-11-21T11:00:02Z",
        content: "https://github.com/acme/demo/pull/21\nhttps://github.com/acme/demo/pull/22\n",
      }),
    ].join("\n") + "\n",
  );

  let fetchCalls = 0;
  const srv = await createTimelineServer({
    brainDir,
    workspaceDir,
    port: 0,
    enableGhLookup: true,
    prStatusFetcher: async () => {
      fetchCalls += 1;
      return new Map([
        [21, { number: 21, title: "First PR", state: "merged", url: "https://github.com/acme/demo/pull/21" }],
        [22, { number: 22, title: "Second PR", state: "open", url: "https://github.com/acme/demo/pull/22" }],
      ]);
    },
  });

  try {
    const first = await (await fetch(`${srv.url}api/timeline?conversationId=${convId}`)).json();
    assert.equal(first.activity.artifactCount, 1);
    assert.equal(first.activity.prs.totalCount, 2);
    assert.equal(first.activity.prs.openCount, 1);
    assert.equal(first.activity.prs.mergedCount, 1);
    assert.equal(first.activity.prs.items[0].number, 22);
    assert.equal(first.activity.prs.items[0].state, "open");
    assert.equal(first.activity.prs.items[1].number, 21);
    assert.equal(first.activity.prs.items[1].state, "merged");
    assert.equal(fetchCalls, 1);

    const second = await (await fetch(`${srv.url}api/timeline?conversationId=${convId}`)).json();
    assert.equal(second.activity.prs.totalCount, 2);
    assert.equal(fetchCalls, 1, "PR status cache must avoid repeated gh calls inside TTL");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer serves selectable task logs safely and exposes vertical scrollable drawers without truncation", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-tasklog-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "44444444-5555-6666-7777-888888888888";

  writeText(path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(path.join(brainDir, convId, ".system_generated", "tasks", "task-42.log"), "TAP version 13\nok 1 - suite passed\n");

  const srv = await createTimelineServer({ brainDir, workspaceDir, port: 0 });
  try {
    const okRes = await fetch(`${srv.url}api/artifact?conversationId=${convId}&taskLog=task-42.log`);
    assert.equal(okRes.status, 200);
    const payload = await okRes.json();
    assert.equal(payload.kind, "text");
    assert.match(payload.content, /ok 1 - suite passed/);

    const badRes = await fetch(`${srv.url}api/artifact?conversationId=${convId}&taskLog=../secret.txt`);
    assert.equal(badRes.status, 400);

    const missingRes = await fetch(`${srv.url}api/artifact?conversationId=${convId}&taskLog=task-999.log`);
    assert.equal(missingRes.status, 404);

    const [appJs, cssText, livingRailJs] = await Promise.all([
      (await fetch(`${srv.url}app.js`)).text(),
      (await fetch(`${srv.url}styles.css`)).text(),
      (await fetch(`${srv.url}living-rail.js`)).text(),
    ]);
    assert.match(appJs, /focus-drawer-artifacts/);
    assert.match(appJs, /openTaskLog\(/);
    assert.match(appJs, /PR Iteration/);
    assert.match(appJs, /"Earlier"/);
    assert.match(appJs, /"Optional"/);
    assert.doesNotMatch(appJs, /bgItems\.slice\(-8\)/);
    assert.match(cssText, /\.focus-drawer-list[\s\S]*overflow-y:\s*auto/);
    assert.match(cssText, /\.progress\.is-mode\b/);
    assert.match(cssText, /\.status-text\.skipped\s*\{\s*color:\s*var\(--tl-fg-faint\)/);
    assert.match(cssText, /\.subcmd-pill\.is-internal\b/);
    assert.match(cssText, /\.subcmd-tag\b/);
    assert.match(livingRailJs, /globalCompositeOperation\s*=\s*K\.blend/);
    assert.match(livingRailJs, /createLivingRail/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("POST /api/trust/settings enforces auth, method, size limits, enrollment, and updates Beast/Promotion/Ceiling/Promote/Undo in standalone and sidecar_sdk modes", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-trust-"));
  const brainDir = path.join(root, "brain");
  const dataDir = path.join(root, "plugin-data");
  const enrolledRepo = path.join(root, "enrolled");
  const nonRepo = path.join(root, "non-repo");
  const convId = "55555555-6666-7777-8888-999999999999";

  fs.mkdirSync(enrolledRepo, { recursive: true });
  fs.mkdirSync(nonRepo, { recursive: true });
  execFileSync("git", ["init", "-b", "main"], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "T"], { cwd: enrolledRepo, stdio: "ignore" });
  writeText(path.join(enrolledRepo, ".agents", "risk-policy.json"), JSON.stringify({
    schemaVersion: 1,
    autonomy: { defaultCeiling: 2, ceilings: { ui: 3, docs: 3, governance: 2 } },
  }, null, 2));
  execFileSync("git", ["add", "."], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "enroll"], { cwd: enrolledRepo, stdio: "ignore" });
  const headSha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: enrolledRepo, encoding: "utf8" }).trim();
  writeText(path.join(brainDir, convId, "implementation_plan.md"), "# Plan\n");

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: enrolledRepo,
    conversationId: convId,
    token: "trust-tok",
    dataDir,
    port: 0,
  });
  const nonRepoSrv = await createTimelineServer({
    brainDir,
    workspaceDir: nonRepo,
    conversationId: convId,
    token: "trust-tok",
    dataDir,
    port: 0,
  });

  try {
    const authHeaders = { "Content-Type": "application/json", "X-Sidecar-Token": "trust-tok" };
    assert.equal((await fetch(`${srv.url}api/trust/settings`, { method: "POST", body: "{}" })).status, 401);
    assert.equal(
      (await fetch(`${srv.url}api/trust/settings`, {
        method: "POST",
        headers: { ...authHeaders, Origin: "https://evil.example" },
        body: JSON.stringify({ beastOn: true }),
      })).status,
      403,
    );
    assert.equal(
      (await fetch(`${srv.url}api/trust/settings`, {
        method: "POST",
        headers: { ...authHeaders, "Sec-Fetch-Site": "cross-site" },
        body: JSON.stringify({ beastOn: true }),
      })).status,
      403,
    );
    assert.equal(
      (await fetch(`${srv.url}api/trust/settings`, {
        method: "POST",
        headers: { "Content-Type": "text/plain", "X-Sidecar-Token": "trust-tok" },
        body: JSON.stringify({ beastOn: true }),
      })).status,
      415,
    );
    assert.equal(
      (await fetch(`${srv.url}api/trust/settings`, {
        method: "POST",
        headers: { ...authHeaders, Origin: `http://127.0.0.1:${srv.port}` },
        body: JSON.stringify({ beastOn: false, conversationId: convId }),
      })).status,
      200,
    );
    assert.equal((await fetch(`${srv.url}api/trust/settings`, { method: "GET", headers: authHeaders })).status, 405);
    assert.equal(
      (await fetch(`${srv.url}api/trust/settings`, { method: "POST", headers: authHeaders, body: "x".repeat(20_000) })).status,
      413,
    );
    assert.equal(
      (await fetch(`${nonRepoSrv.url}api/trust/settings`, { method: "POST", headers: authHeaders, body: JSON.stringify({ beastOn: true }) })).status,
      400,
    );

    const nonRepoSnap = await (await fetch(`${nonRepoSrv.url}api/timeline?conversationId=${convId}`, { headers: authHeaders })).json();
    assert.equal(nonRepoSnap.trust.scopeKind, "non_repo");
    assert.equal(nonRepoSnap.trust.enrolled, false);

    const beastRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ beastOn: true, conversationId: convId }),
    });
    assert.equal(beastRes.status, 200);
    assert.equal((await beastRes.json()).trust.beastOn, true);

    for (let i = 0; i < 5; i++) {
      const outRes = await fetch(`${srv.url}api/trust/settings`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          recordOutcome: { category: "ui", outcome: "clean", headSha, predictedR: 0.1 },
          conversationId: convId,
        }),
      });
      assert.equal(outRes.status, 200);
    }

    const beforePromoSnap = await (await fetch(`${srv.url}api/timeline?conversationId=${convId}`, { headers: authHeaders })).json();
    assert.equal(beforePromoSnap.trust.enrolled, true);
    assert.equal(beforePromoSnap.trust.promoBanner?.kind, "manual");
    assert.equal(beforePromoSnap.trust.promoBanner?.toLvl, 1);

    const autoRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ promotionMode: "auto", conversationId: convId }),
    });
    assert.equal(autoRes.status, 200);
    assert.equal((await autoRes.json()).trust.categories.ui.level, 1);

    const undoRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ undoAutoPromo: true, conversationId: convId }),
    });
    assert.equal(undoRes.status, 200);
    const undoBody = await undoRes.json();
    assert.equal(undoBody.trust.promotionMode, "manual");
    assert.equal(undoBody.trust.categories.ui.level, 0);

    const promoRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ promoteCategory: "ui", conversationId: convId }),
    });
    assert.equal(promoRes.status, 200);
    assert.equal((await promoRes.json()).trust.categories.ui.level, 1);

    const routes = [];
    class MockResponse {
      constructor(body, opts = {}) {
        this.body = body;
        this.status = opts.status || 200;
        this.contentType = opts.contentType || "text/plain";
      }
    }
    class MockSidecarApp {
      constructor() { this.config = { conversationId: convId }; }
      page() {}
      api(routePath, handler, method) { routes.push({ routePath, handler, method }); }
      async run() {}
    }
    await startTimelineSidecar({
      brainDir,
      workspaceDir: enrolledRepo,
      dataDir,
      sdk: { SidecarApp: MockSidecarApp, Response: MockResponse },
    });
    const settingsRoute = routes.find((r) => r.routePath === "/api/trust/settings");
    assert.equal(settingsRoute?.method, "POST");
    const sdkResp = await settingsRoute.handler({ setCeiling: { category: "ui", ceiling: 3 } });
    assert.equal(sdkResp.status, 200);
    assert.equal(JSON.parse(sdkResp.body).trust.categories.ui.ceiling, 3);
  } finally {
    await srv.close();
    await nonRepoSrv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer serves app.js without duplicate native title tooltips on popover-backed labels", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-tooltip-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });

  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appRes = await fetch(`${srv.url}app.js`);
    assert.equal(appRes.status, 200);
    const appJs = await appRes.text();

    assert.match(appJs, /attachStatusPopover\(seg,/);
    assert.match(appJs, /showStatusPopover\(progressElInit,/);
    assert.match(appJs, /attachStatusPopover\(node,\s*part\.popTitle,/);

    assert.doesNotMatch(appJs, /\bseg\.title\s*=/);
    assert.doesNotMatch(appJs, /\bprogressEl\.title\s*=/);
    assert.doesNotMatch(appJs, /\bnode\.title\s*=\s*part\.popDesc\b/);
    assert.doesNotMatch(appJs, /\.title\s*=[^\n;]*;?\s*\n\s*attach(?:Status|Command)Popover\(/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("GET /api/dossier and /api/arch-audit stay read-only, enforce auth and validation, and serve sidecar_sdk POST routes", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-dossier-"));
  const brainDir = path.join(root, "brain");
  const gitRepo = path.join(root, "git-repo");
  const nonRepo = path.join(root, "non-repo");
  const convId = "66666666-7777-8888-9999-aaaaaaaaaaaa";

  fs.mkdirSync(gitRepo, { recursive: true });
  fs.mkdirSync(nonRepo, { recursive: true });
  fs.mkdirSync(path.join(brainDir, convId), { recursive: true });
  execFileSync("git", ["init", "-b", "main"], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "T"], { cwd: gitRepo, stdio: "ignore" });
  writeText(path.join(gitRepo, "src", "index.js"), "export const a = 1;\n");
  execFileSync("git", ["add", "."], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init"], { cwd: gitRepo, stdio: "ignore" });
  writeText(path.join(gitRepo, "src", "index.js"), "export const a = 2;\n");

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: gitRepo,
    conversationId: convId,
    token: "dos-tok",
    port: 0,
  });
  const nonRepoSrv = await createTimelineServer({
    brainDir,
    workspaceDir: nonRepo,
    conversationId: convId,
    token: "dos-tok",
    port: 0,
  });

  try {
    const headers = { "X-Sidecar-Token": "dos-tok" };

    assert.equal((await fetch(`${srv.url}api/dossier?conversationId=${convId}`)).status, 401);
    assert.equal((await fetch(`${srv.url}api/arch-audit?conversationId=${convId}`)).status, 401);
    assert.equal((await fetch(`${srv.url}api/dossier`, { method: "POST", headers })).status, 405);
    assert.equal((await fetch(`${srv.url}api/arch-audit`, { method: "POST", headers })).status, 405);
    assert.equal((await fetch(`${srv.url}api/dossier?conversationId=../bad`, { headers })).status, 400);
    assert.equal((await fetch(`${srv.url}api/arch-audit?conversationId=../bad`, { headers })).status, 400);

    const nonRepoDossier = await (await fetch(`${nonRepoSrv.url}api/dossier?conversationId=${convId}`, { headers })).json();
    assert.equal(nonRepoDossier.ok, false);
    assert.equal(nonRepoDossier.reason, "non_repo");
    assert.deepEqual(fs.readdirSync(nonRepo), []);

    const dossierRes = await fetch(`${srv.url}api/dossier?conversationId=${convId}`, { headers });
    assert.equal(dossierRes.status, 200);
    const dossierBody = await dossierRes.json();
    assert.equal(dossierBody.ok, true);
    assert.ok(Array.isArray(dossierBody.evidence.clusters) && dossierBody.evidence.clusters.length > 0);
    assert.match(dossierBody.evidence.clusters[0].fileLinks[0].uri, /^file:\/\//);
    assert.ok(dossierBody.viewModel?.decision?.mode);
    assert.ok(Array.isArray(dossierBody.viewModel?.guardrails));
    assert.ok(dossierBody.viewModel?.reading);
    assert.ok(dossierBody.viewModel?.verifier);
    assert.equal(fs.existsSync(path.join(brainDir, convId, "astack-trust", "evidence.json")), false);

    const sidecarAppJs = await (await fetch(`${srv.url}app.js`)).text();
    assert.match(sidecarAppJs, /dossier-decision-banner/);
    assert.match(sidecarAppJs, /Review First/);
    assert.match(sidecarAppJs, /Checked & ruled out/);
    assert.doesNotMatch(sidecarAppJs, /pct > 10/);

    const auditRes = await fetch(`${srv.url}api/arch-audit?conversationId=${convId}`, { headers });
    assert.equal(auditRes.status, 200);
    const auditBody = await auditRes.json();
    assert.equal(auditBody.ok, true);
    assert.ok(auditBody.report.summary.filesScanned >= 1);

    const routes = [];
    class MockResponse {
      constructor(body, opts = {}) {
        this.body = body;
        this.status = opts.status || 200;
        this.contentType = opts.contentType || "text/plain";
      }
    }
    class MockSidecarApp {
      constructor() { this.config = { conversationId: convId }; }
      page() {}
      api(routePath, handler, method) { routes.push({ routePath, handler, method }); }
      async run() {}
    }
    await startTimelineSidecar({
      brainDir,
      workspaceDir: gitRepo,
      sdk: { SidecarApp: MockSidecarApp, Response: MockResponse },
    });
    const dossierRoute = routes.find((r) => r.routePath === "/api/dossier");
    const auditRoute = routes.find((r) => r.routePath === "/api/arch-audit");
    assert.equal(dossierRoute?.method, "POST");
    assert.equal(auditRoute?.method, "POST");
    assert.equal(JSON.parse((await dossierRoute.handler({})).body).ok, true);
    assert.equal(JSON.parse((await auditRoute.handler({})).body).ok, true);
  } finally {
    await srv.close();
    await nonRepoSrv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("serves status banner, interactive Trust: Off drawer, calm Risk Card UI, and stationary amber yourturn rail", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-ux-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const [html, appJs, railJs, cssText] = await Promise.all([
      (await fetch(`${srv.url}`)).text(),
      (await fetch(`${srv.url}app.js`)).text(),
      (await fetch(`${srv.url}living-rail.js`)).text(),
      (await fetch(`${srv.url}styles.css`)).text(),
    ]);
    assert.match(html, /data-testid="timeline-status-banner"/);
    assert.doesNotMatch(html, /id="next-bar"|data-testid="timeline-next"/);
    assert.match(appJs, /renderStatusBanner\(/);
    assert.match(appJs, /snap\.trust\?\.riskPresentation/);
    assert.match(appJs, /const offBtn = el\("button", "meta-btn is-neutral", "Trust: Off"\)/);
    assert.match(appJs, /Auto Mode is enabled per repository/);
    assert.match(appJs, /#2563eb/);
    assert.match(appJs, /#7dd3fc/);
    assert.match(cssText, /#5aa2ff/);
    assert.match(cssText, /#38bdf8/);
    assert.doesNotMatch(cssText, /#ff8a00|#ffd84a/);
    assert.match(appJs, /a\.status === "failed"/);
    assert.match(railJs, /if \(next\.state === "yourturn"\) return "yourturn"/);
    assert.match(railJs, /else if \(kind === "yourturn"\)/);
    assert.match(cssText, /\.status-banner\.is-yourturn/);
    assert.match(cssText, /\.risk-card\.is-done/);
    assert.match(cssText, /\.meta-risk\.is-resolved/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function createAppJsTestHarness({
  appJs,
  catalogJs = null,
  conversationId = "11111111-2222-3333-4444-555555555555",
  hidden = false,
  workspaceUris = ["file:///repo"],
  fetchImpl,
  createLivingRail = null,
  sidecarUi = null,
  extraGlobals = {},
}) {
  let now = 0;
  let nextTimerId = 1;
  const timers = new Map();
  let docHidden = hidden;

  const scheduleTimer = (fn, ms, repeat = false) => {
    const id = nextTimerId++;
    const delay = Math.max(0, Number(ms) || 0);
    timers.set(id, { id, fn, due: now + delay, interval: repeat ? delay : null });
    return id;
  };
  const cancelTimer = (id) => {
    timers.delete(id);
  };
  const flushMicrotasks = async () => {
    for (let i = 0; i < 6; i++) {
      await Promise.resolve();
    }
  };
  const advanceBy = async (ms) => {
    await flushMicrotasks();
    const target = now + ms;
    while (true) {
      let next = null;
      for (const t of timers.values()) {
        if (t.due <= target && (!next || t.due < next.due || (t.due === next.due && t.id < next.id))) {
          next = t;
        }
      }
      if (!next) break;
      now = next.due;
      if (next.interval !== null) {
        next.due = now + next.interval;
      } else {
        timers.delete(next.id);
      }
      next.fn();
      await flushMicrotasks();
    }
    now = target;
    await flushMicrotasks();
  };

  class FakeElement {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase();
      this.id = "";
      this.className = "";
      this._text = "";
      this.children = [];
      this.parentElement = null;
      this.dataset = {};
      this.attrs = new Map();
      this.listeners = new Map();
      this.style = { setProperty() {} };
      this.scrollHeight = 160;
      this.value = "";
      this.tabIndex = -1;
      const self = this;
      this.classList = {
        _tokens() {
          return new Set(String(self.className || "").split(/\s+/).filter(Boolean));
        },
        add(...names) {
          const s = this._tokens();
          for (const n of names) if (n) s.add(n);
          self.className = [...s].join(" ");
        },
        remove(...names) {
          const s = this._tokens();
          for (const n of names) s.delete(n);
          self.className = [...s].join(" ");
        },
        toggle(name, force) {
          const s = this._tokens();
          const on = force === undefined ? !s.has(name) : Boolean(force);
          if (on) s.add(name);
          else s.delete(name);
          self.className = [...s].join(" ");
          return on;
        },
        contains(name) {
          return this._tokens().has(name);
        },
      };
    }
    get textContent() {
      if (this.children.length === 0) return this._text;
      return this._text + this.children.map((c) => c.textContent).join("");
    }
    get childNodes() {
      return this.children;
    }
    set textContent(v) {
      this._text = String(v ?? "");
      this.children = [];
    }
    setAttribute(k, v) {
      if (k === "id") this.id = String(v);
      this.attrs.set(k, String(v));
    }
    getAttribute(k) {
      return this.attrs.has(k) ? this.attrs.get(k) : null;
    }
    removeAttribute(k) {
      this.attrs.delete(k);
    }
    appendChild(node) {
      if (node) {
        node.parentElement = this;
        this.children.push(node);
      }
      return node;
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    replaceChildren(...nodes) {
      this._text = "";
      this.children = [];
      for (const n of nodes) this.appendChild(n);
    }
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, []);
      this.listeners.get(type).push(fn);
    }
    click() {
      for (const fn of this.listeners.get("click") || []) {
        fn({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this });
      }
    }
    focus() {}
    remove() {}
    contains(target) {
      if (!target) return false;
      if (target === this) return true;
      return this.children.some((ch) => typeof ch.contains === "function" && ch.contains(target));
    }
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 120, bottom: 24, width: 120, height: 24 };
    }
    querySelectorAll(sel) {
      const out = [];
      const walk = (node) => {
        for (const ch of node.children || []) {
          if (sel === "[data-rail-node]" && ch.dataset?.railNode) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    findByTestId(testId) {
      if (this.dataset?.testid === testId) return this;
      for (const ch of this.children || []) {
        const hit = ch.findByTestId?.(testId);
        if (hit) return hit;
      }
      return null;
    }
  }

  const ids = [
    "timeline-view", "beast-glow-slot", "beast-toast-slot",
    "panel-mode-switcher", "mode-btn-build", "mode-btn-review",
    "progress", "live", "live-label", "meta-row", "setup-drawer", "beast-drawer",
    "promo-wrap", "promo-card", "setup-wrap", "setup-card", "focus-strip", "focus-artifacts",
    "status-banner-wrap", "status-banner", "timeline-wrap", "living-rail", "timeline", "prior-cycles-wrap", "rail-announcer",
    "colleague-review-panel",
    "btw-form", "askbar-icon", "astk-btw", "btw-submit", "panel-footer",
    "trust-view", "dossier-view", "audit-view", "delegate-view", "artifact-view", "cmd-popover", "toast",
  ];
  const byId = new Map(ids.map((id) => {
    const el = new FakeElement("div");
    el.id = id;
    return [id, el];
  }));
  byId.get("living-rail").parentElement = new FakeElement("div");
  const docEl = new FakeElement("html");
  const docListeners = new Map();
  const winListeners = new Map();

  const document = {
    documentElement: docEl,
    body: new FakeElement("body"),
    activeElement: null,
    get hidden() {
      return docHidden;
    },
    getElementById: (id) => byId.get(id) || null,
    querySelectorAll: () => [],
    createElement: (tag) => new FakeElement(tag),
    createElementNS: (_ns, tag) => new FakeElement(tag),
    createTextNode: (text) => {
      const n = new FakeElement("#text");
      n.textContent = text;
      return n;
    },
    contains: () => true,
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
  };

  const sandbox = {
    URLSearchParams,
    AbortController,
    MutationObserver: class { observe() {} disconnect() {} },
    navigator: { platform: "Win32", userAgent: "node" },
    location: { search: "", hash: "" },
    getComputedStyle: () => ({ backgroundColor: "rgb(11, 11, 12)" }),
    document,
    ASTACK_CATALOG: {
      delegateGuide: {},
      colleagueReviewGuide: {
        primary: {
          title: "Smart PR Review",
          subtitle: "Auto-routes from PR facts.",
          badge: "Auto-routed",
          icon: "single-falcon",
          command: "/review-pr",
          prompt: "/review-pr Review this PR",
          presets: [
            { id: "current", label: "Current PR", prompt: "/review-pr Current PR" },
            { id: "queue", label: "My review queue", prompt: "/review-pr Triage queue" },
            { id: "stack", label: "PR stack", prompt: "/review-pr Stack" },
          ],
        },
        autoRoutes: [
          {
            id: "single",
            title: "Single PR",
            summary: "Auto-selects checks",
            icon: "single-falcon",
            steps: [
              { command: "/interrogate", label: "Hunt real bugs", when: "Always", icon: "interrogate-beetle" },
              { command: "/teach", label: "Map architecture", when: "Auto if large diff", icon: "teach-owl" },
              { command: "/blast-radius", label: "Downstream safety", when: "Auto if shared contract", icon: "blast-volcano" },
              { command: "/security-audit", label: "Boundary audit", when: "Auto if auth", icon: "security-scorpion" },
            ],
          },
          {
            id: "queue",
            title: "Independent PR Queue",
            summary: "Scales by PR count",
            icon: "queue-fish",
            steps: [
              { command: "/fanout", label: "Subagent batch", when: "Auto (2-9 PRs)", icon: "fanout-octopus" },
              { command: "/run-workflow", label: "Python pipeline", when: "Auto (10+ PRs)", icon: "workflow-abacus" },
              { command: "/interrogate", label: "Deep bug check", when: "Auto on ISSUES", icon: "interrogate-beetle" },
            ],
          },
          {
            id: "stack",
            title: "Stacked PRs",
            summary: "Detects chains",
            icon: "stack-cairn",
            steps: [{ command: "/swarm", label: "Swarm + @verifier", when: "Auto on chained PRs", icon: "swarm-bee" }],
          },
        ],
        manualChecks: [
          { title: "Understand first", condition: "Large diff", icon: "teach-owl", command: "/teach", prompt: "/teach PR" },
          { title: "Hunt real bugs", condition: "Skeptical repro", icon: "interrogate-beetle", command: "/interrogate", prompt: "/interrogate PR" },
          { title: "Check downstream impact", condition: "Shared helper", icon: "blast-volcano", command: "/blast-radius", prompt: "/blast-radius PR" },
          { title: "Security check", condition: "Auth paths", icon: "security-scorpion", command: "/security-audit", prompt: "/security-audit PR" },
        ],
      },
      commandDocs: {},
    },
    setTimeout: (fn, ms) => scheduleTimer(fn, ms, false),
    clearTimeout: cancelTimer,
    setInterval: (fn, ms) => scheduleTimer(fn, ms, true),
    clearInterval: cancelTimer,
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    sidecar: {
      conversationId,
      getWorkspaceUris: async () => workspaceUris,
      onWorkspaceChange: () => () => {},
      fetch: fetchImpl,
      ...(sidecarUi ? { ui: sidecarUi } : {}),
    },
  };
  if (createLivingRail) sandbox.createLivingRail = createLivingRail;
  Object.assign(sandbox, extraGlobals);
  sandbox.window = sandbox;

  if (catalogJs) {
    vm.runInNewContext(catalogJs, sandbox, { filename: "catalog.js" });
  }
  vm.runInNewContext(appJs, sandbox, { filename: "app.js" });
  return {
    byId,
    advanceBy,
    flushMicrotasks,
    setHidden(next) {
      docHidden = Boolean(next);
      for (const fn of docListeners.get("visibilitychange") || []) fn();
    },
  };
}

function makeFakeSnapshot(etag = "etag-1") {
  return {
    conversationId: "11111111-2222-3333-4444-555555555555",
    hasConversation: true,
    workspace: "/repo",
    workspaceName: "repo",
    branch: "main",
    setup: { status: "ready", commands: [], autoSubCommands: [], moreCommands: [] },
    trust: { scopeKind: "enrolled_repo", enrolled: true, beastOn: false, categories: [] },
    workflowMode: "standard",
    workflowLabel: null,
    panelDefaultMode: "build",
    colleagueReview: { detected: false, activeIntent: null, detectedCommands: [], running: false, targetPrs: [] },
    doneCount: 1,
    totalCount: 4,
    liveState: "ok",
    liveLabel: "Live",
    nextAction: { stageId: "build", command: "/astack-mode", inProgress: false },
    stages: [
      { id: "plan", number: 1, label: "Plan", status: "done", railState: "done", summary: "Plan done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      { id: "build", number: 2, label: "Build & Prove", status: "next", railState: "suggested", summary: "Build", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      { id: "review", number: 3, label: "Pre-PR Check", status: "pending", railState: "pending", summary: "Pre-PR Check", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
    ],
    activity: { liveStageIds: [], liveAgentsByStage: {}, subagents: [], schedules: [], automations: [], backgroundJobs: { count: 0, runningCount: 0, items: [] }, prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] } },
    etag,
  };
}

test("app.js avoids slow-poll livelock, loads initial snapshot while hidden, and renders Retry fallback on errors", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-ui-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();

    let slowCalls = 0;
    let slowAborts = 0;
    let resolveSlow = null;
    const slowHarness = createAppJsTestHarness({
      appJs,
      fetchImpl: (_url, opts) => {
        slowCalls += 1;
        opts?.signal?.addEventListener("abort", () => {
          slowAborts += 1;
        });
        return new Promise((resolve) => {
          resolveSlow = () =>
            resolve({
              ok: true,
              status: 200,
              json: async () => makeFakeSnapshot("etag-slow"),
            });
        });
      },
    });
    await slowHarness.advanceBy(100);
    assert.equal(slowCalls, 1);
    await slowHarness.advanceBy(4000);
    assert.equal(slowCalls, 1, "Must not queue overlapping polls while first request is still in flight");
    assert.equal(slowAborts, 0, "Slow 4s response below POLL_TIMEOUT_MS must not be aborted");
    resolveSlow();
    await slowHarness.flushMicrotasks();
    assert.equal(slowHarness.byId.get("timeline").children.length, 4);
    assert.equal(slowHarness.byId.get("live-label").textContent, "Live");

    let hiddenCalls = 0;
    const hiddenHarness = createAppJsTestHarness({
      appJs,
      hidden: true,
      fetchImpl: async () => {
        hiddenCalls += 1;
        return {
          ok: true,
          status: 200,
          json: async () => makeFakeSnapshot("etag-hidden"),
        };
      },
    });
    await hiddenHarness.advanceBy(100);
    assert.equal(hiddenCalls, 1, "Initial snapshot must load even when document.hidden is true");
    assert.equal(hiddenHarness.byId.get("timeline").children.length, 4);
    await hiddenHarness.advanceBy(5000);
    assert.equal(hiddenCalls, 1, "Subsequent polls wait while document remains hidden");

    let failMode = true;
    const errHarness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => {
        if (failMode) {
          return {
            ok: false,
            status: 500,
            json: async () => ({ error: "boom" }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => makeFakeSnapshot("etag-recovered"),
        };
      },
    });
    await errHarness.advanceBy(100);
    assert.equal(errHarness.byId.get("live-label").textContent, "Error");
    const fallbackEl = errHarness.byId.get("timeline").findByTestId("timeline-fallback");
    const retryBtn = errHarness.byId.get("timeline").findByTestId("timeline-retry");
    assert.ok(fallbackEl, "Fallback card must appear instead of blank timeline");
    assert.ok(retryBtn, "Retry button must be present");

    failMode = false;
    retryBtn.click();
    await errHarness.flushMicrotasks();
    assert.equal(errHarness.byId.get("timeline").children.length, 4);
    assert.equal(errHarness.byId.get("live-label").textContent, "Live");
    assert.equal(errHarness.byId.get("timeline").findByTestId("timeline-fallback"), null);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer coalesces concurrent polls, bounds slow agentapi lookups, and negatively caches failures", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-coalesce-"));
  const brainDir = path.join(root, "brain");
  const wsDir = path.join(root, "repo");
  const convId = "77777777-8888-4999-8aaa-bbbbbbbbbbbb";
  writeText(path.join(wsDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    `${JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "<USER_REQUEST>/plan ok</USER_REQUEST>" })}\n`,
  );

  let wsFetcherCalls = 0;
  let releaseWsFetcher = null;
  const slowSrv = await createTimelineServer({
    brainDir,
    port: 0,
    workspaceWaitBudgetMs: 30,
    workspaceFetcher: () => {
      wsFetcherCalls += 1;
      return new Promise((resolve) => {
        releaseWsFetcher = () => resolve(wsDir);
      });
    },
  });

  let emptyFetcherCalls = 0;
  const negSrv = await createTimelineServer({
    brainDir,
    port: 0,
    workspaceNegativeTtlMs: 5000,
    workspaceFetcher: async () => {
      emptyFetcherCalls += 1;
      return "";
    },
  });

  try {
    const wsUri = encodeURIComponent(pathToFileURL(wsDir).href);
    const t0 = Date.now();
    const first = await (await fetch(`${slowSrv.url}api/timeline?conversationId=${convId}&workspaceUri=${wsUri}`)).json();
    const elapsedMs = Date.now() - t0;
    assert.equal(first.setup.status, "ready");
    assert.equal(first.workspace, path.resolve(wsDir));
    assert.ok(elapsedMs < 1500, `Expected bounded wait via workspaceUri fallback, got ${elapsedMs}ms`);
    assert.equal(wsFetcherCalls, 1);

    releaseWsFetcher();
    await new Promise((r) => setTimeout(r, 15));

    const [p1, p2] = await Promise.all([
      fetch(`${slowSrv.url}api/timeline?conversationId=${convId}&workspaceUri=${wsUri}`).then((r) => r.json()),
      fetch(`${slowSrv.url}api/timeline?conversationId=${convId}&workspaceUri=${wsUri}&etag=${first.etag}`).then((r) => r.json()),
    ]);
    assert.equal(p1.etag, first.etag);
    assert.equal(p2.unchanged, true);
    assert.equal(p2.etag, first.etag);
    assert.equal(wsFetcherCalls, 1, "Cached workspace result should avoid further agentapi calls");

    await fetch(`${negSrv.url}api/timeline?conversationId=${convId}&workspaceUri=${wsUri}`);
    await fetch(`${negSrv.url}api/timeline?conversationId=${convId}&workspaceUri=${wsUri}`);
    assert.equal(emptyFetcherCalls, 1, "Empty agentapi result must be negatively cached across consecutive polls");
  } finally {
    await slowSrv.close();
    await negSrv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("POST /api/trust/settings invalidates in-flight /api/timeline coalescing so post-toggle reads never return stale beastOn=false", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-inflight-trust-"));
  const brainDir = path.join(root, "brain");
  const dataDir = path.join(root, "plugin_data");
  const enrolledRepo = path.join(root, "enrolled");
  const convId = "88888888-9999-4aaa-8bbb-cccccccccccc";
  fs.mkdirSync(enrolledRepo, { recursive: true });
  execFileSync("git", ["init", "-b", "main"], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "T"], { cwd: enrolledRepo, stdio: "ignore" });
  writeText(
    path.join(enrolledRepo, ".agents", "risk-policy.json"),
    JSON.stringify({ schemaVersion: 1, autonomy: { defaultCeiling: 2, ceilings: { ui: 3 } } }, null, 2),
  );
  execFileSync("git", ["add", "."], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "enroll"], { cwd: enrolledRepo, stdio: "ignore" });
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    [
      JSON.stringify({
        step_index: 0,
        type: "PLANNER_RESPONSE",
        created_at: "2026-11-21T11:00:00Z",
        tool_calls: [{ name: "run_command", args: { CommandLine: 'gh pr create --title "PR 12" --body "ok"' } }],
      }),
      JSON.stringify({
        step_index: 1,
        type: "GENERIC",
        created_at: "2026-11-21T11:00:02Z",
        content: "https://github.com/acme/demo/pull/12\n",
      }),
    ].join("\n") + "\n",
  );

  let releasePrMeta = null;
  let prFetchCount = 0;
  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: enrolledRepo,
    conversationId: convId,
    token: "inflight-tok",
    dataDir,
    port: 0,
    enableGhLookup: true,
    prStatusResolver: () => {
      prFetchCount += 1;
      if (prFetchCount === 1) {
        return new Promise((resolve) => {
          releasePrMeta = () => resolve(null);
        });
      }
      return Promise.resolve(new Map([[12, { number: 12, title: "PR 12", state: "open", url: null }]]));
    },
  });

  try {
    const headers = { "Content-Type": "application/json", "X-Sidecar-Token": "inflight-tok" };
    const slowPollPromise = fetch(`${srv.url}api/timeline?conversationId=${convId}`, { headers }).then((r) => r.json());
    const deadline = Date.now() + 3000;
    while (!releasePrMeta && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.ok(releasePrMeta, "Expected first timeline poll to block on prStatusResolver");

    const postRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers,
      body: JSON.stringify({ beastOn: true, conversationId: convId }),
    });
    assert.equal(postRes.status, 200);
    assert.equal((await postRes.json()).trust.beastOn, true);

    const postToggleSnapPromise = fetch(`${srv.url}api/timeline?conversationId=${convId}`, { headers }).then((r) => r.json());
    await new Promise((r) => setTimeout(r, 30));
    releasePrMeta();

    const [slowSnap, postToggleSnap] = await Promise.all([slowPollPromise, postToggleSnapPromise]);
    assert.equal(slowSnap.trust.beastOn, false);
    assert.equal(postToggleSnap.trust.beastOn, true, "Post-toggle timeline poll must not coalesce onto pre-mutation in-flight request");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function findButtonByText(rootNode, text) {
  if (!rootNode) return null;
  if (rootNode.tagName === "BUTTON" && rootNode.textContent === text) return rootNode;
  for (const ch of rootNode.children || []) {
    const hit = findButtonByText(ch, text);
    if (hit) return hit;
  }
  return null;
}

test("app.js Beast toggle recovers polling after failed POST during in-flight poll and toggles Beast drawer", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-beast-ui-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();

    let serverBeastOn = false;
    let resolveInFlightPoll = null;
    let timelineCalls = 0;
    let failNextPost = false;

    const makeSnap = (beastOn, etag) => ({
      ...makeFakeSnapshot(etag),
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        activeCategory: "ui",
        beastOn,
        promotionMode: "manual",
        promotionLockedByPolicy: false,
        chainValid: true,
        frozen: false,
        totalOutcomes: 0,
        activeCatState: { id: "ui", level: 0, ceiling: 2, maxCeiling: 3, score: 0, brier: 0 },
        categories: [{ id: "ui", level: 0, ceiling: 2, maxCeiling: 3, score: 0, brier: 0, clean: 0, edited: 0, reverted: 0 }],
      },
    });

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: (url, opts) => {
        if (url === "/api/timeline") {
          timelineCalls += 1;
          if (timelineCalls === 2) {
            return new Promise((resolve) => {
              resolveInFlightPoll = () =>
                resolve({ ok: true, status: 200, json: async () => makeSnap(serverBeastOn, `etag-${serverBeastOn}`) });
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => makeSnap(serverBeastOn, `etag-${serverBeastOn}-${timelineCalls}`),
          });
        }
        if (url === "/api/trust/settings") {
          const body = JSON.parse(opts.body || "{}");
          if (failNextPost) {
            failNextPost = false;
            return Promise.resolve({ ok: false, status: 500, json: async () => ({ error: "boom" }) });
          }
          serverBeastOn = Boolean(body.beastOn);
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ ok: true, trust: makeSnap(serverBeastOn, "p").trust }),
          });
        }
        throw new Error(`Unexpected endpoint: ${url}`);
      },
    });

    await harness.advanceBy(100);
    const beastBtn0 = harness.byId.get("meta-row").findByTestId("timeline-beast-toggle");
    assert.equal(beastBtn0?.textContent, "Auto");
    assert.equal(beastBtn0?.getAttribute("aria-pressed"), "false");
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0);

    await harness.advanceBy(1800);
    assert.equal(timelineCalls, 2, "Second poll must be in flight");
    failNextPost = true;
    beastBtn0.click();
    await harness.flushMicrotasks();
    assert.equal(harness.byId.get("toast").textContent, "boom");

    resolveInFlightPoll?.();
    await harness.advanceBy(2000);
    assert.ok(timelineCalls >= 3, `Polling must recover after failed POST while poll was in flight (got ${timelineCalls} calls)`);

    harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").click();
    await harness.flushMicrotasks();
    const beastBtnOn = harness.byId.get("meta-row").findByTestId("timeline-beast-toggle");
    assert.equal(beastBtnOn?.textContent, "Auto · L0");
    assert.equal(beastBtnOn?.classList.contains("is-beast"), true);
    assert.equal(beastBtnOn?.getAttribute("aria-pressed"), "true");
    beastBtnOn.click();
    assert.ok(harness.byId.get("beast-drawer").textContent.includes("Auto-promote"), "Clicking active Auto pill must open Auto drawer with Auto-promote label");
    assert.ok(findButtonByText(harness.byId.get("beast-drawer"), "Off"), "Auto drawer must render Off/On controls");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js ignores stale out-of-order /api/trust/settings responses from rapid consecutive clicks", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-beast-ooo-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let serverBeastOn = false;
    const pendingResolvers = [];
    const makeTrust = (beastOn) => ({
      scopeKind: "enrolled_repo",
      enrolled: true,
      activeCategory: "ui",
      beastOn,
      promotionMode: "manual",
      promotionLockedByPolicy: false,
      chainValid: true,
      frozen: false,
      totalOutcomes: 0,
      activeCatState: { id: "ui", level: 0, ceiling: 2, maxCeiling: 3, score: 0, brier: 0 },
      categories: [{ id: "ui", level: 0, ceiling: 2, maxCeiling: 3, score: 0, brier: 0, clean: 0, edited: 0, reverted: 0 }],
    });

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: (url, opts) => {
        if (url === "/api/timeline") {
          const trust = makeTrust(serverBeastOn);
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => ({ ...makeFakeSnapshot(`etag-${serverBeastOn}`), trust }),
          });
        }
        if (url === "/api/trust/settings") {
          const body = JSON.parse(opts.body || "{}");
          return new Promise((resolve) => {
            pendingResolvers.push({
              beastOn: Boolean(body.beastOn),
              resolve: () => {
                serverBeastOn = Boolean(body.beastOn);
                resolve({
                  ok: true,
                  status: 200,
                  json: async () => ({ ok: true, trust: makeTrust(serverBeastOn) }),
                });
              },
            });
          });
        }
        throw new Error(`Unexpected endpoint: ${url}`);
      },
    });

    await harness.advanceBy(100);
    harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").click();
    harness.byId.get("meta-row").findByTestId("timeline-mode-manual").click();
    assert.equal(pendingResolvers.length, 2);

    pendingResolvers[1].resolve();
    await harness.flushMicrotasks();
    assert.equal(harness.byId.get("meta-row").findByTestId("timeline-beast-toggle")?.textContent, "Auto");

    pendingResolvers[0].resolve();
    await harness.flushMicrotasks();
    assert.equal(
      harness.byId.get("meta-row").findByTestId("timeline-beast-toggle")?.textContent,
      "Auto",
      "Stale earlier On response must not overwrite newer Manual click",
    );
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js mounts Beast B Corner Glow, one-shot ignition + toast, Autopilot card, and removes them in Manual", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-beast-glow-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let serverBeastOn = true;
    let level = 0;
    let maxCeiling = 2;
    let residual = "medium";

    const makeRunningSnap = (etag) => ({
      ...makeFakeSnapshot(etag),
      stages: [
        { id: "plan", number: 1, label: "Plan", status: "active", railState: "running", summary: "Plan", collapsedSummary: "Drafting implementation plan.", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "pending", railState: "queued", summary: "Build", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "pending", railState: "suggested", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
      activity: {
        liveStageIds: ["plan"],
        liveAgentsByStage: { plan: 1 },
        agentsWorkingCount: 1,
        agentsTotalCount: 1,
        subagents: [],
        schedules: [],
        automations: [],
        backgroundJobs: { count: 0, runningCount: 0, items: [] },
        prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] },
      },
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        activeCategory: "ui",
        beastOn: serverBeastOn,
        promotionMode: "manual",
        promotionLockedByPolicy: false,
        chainValid: true,
        frozen: false,
        totalOutcomes: 0,
        riskAssessment: { residual, score: 0.12 },
        activeCatState: { id: "ui", level, ceiling: maxCeiling, maxCeiling, score: 0.9, brier: 0.05 },
        categories: [{ id: "ui", level, ceiling: maxCeiling, maxCeiling, score: 0.9, brier: 0.05, clean: 0, edited: 0, reverted: 0 }],
      },
    });

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: (url, opts) => {
        if (url === "/api/timeline") {
          return Promise.resolve({ ok: true, status: 200, json: async () => makeRunningSnap(`etag-${serverBeastOn}-${level}-${maxCeiling}`) });
        }
        if (url === "/api/trust/settings") {
          const body = JSON.parse(opts.body || "{}");
          serverBeastOn = Boolean(body.beastOn);
          return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, trust: makeRunningSnap("p").trust }) });
        }
        throw new Error(`Unexpected endpoint: ${url}`);
      },
    });

    // Reloading while already in Beast must NOT replay ignition or toast
    await harness.advanceBy(100);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), true);
    const glow0 = harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame");
    assert.ok(glow0, "Initial Beast load must mount glow frame");
    assert.equal(glow0.classList.contains("is-igniting"), false, "Reloading in Beast must stay resting without ignition");
    const collectByClass = (rootNode, cls) => {
      const hits = [];
      const walk = (n) => {
        if (n?.classList?.contains(cls)) hits.push(n);
        for (const ch of n?.children || []) walk(ch);
      };
      walk(rootNode);
      return hits;
    };
    const haloNodes = collectByClass(glow0, "beast-sweep-halo");
    const coreNodes = collectByClass(glow0, "beast-sweep-core");
    assert.equal(haloNodes.length, 1, "Glow frame must mount one continuous halo sweep layer");
    assert.equal(coreNodes.length, 1, "Glow frame must mount one continuous core sweep layer");
    assert.equal(collectByClass(haloNodes[0], "beast-sweep-mask").length, 1, "Halo sweep must mask before blur");
    assert.equal(collectByClass(haloNodes[0], "beast-sweep-rotor").length, 1);
    assert.equal(collectByClass(coreNodes[0], "beast-sweep-rotor").length, 1);
    for (const legacyCls of ["beast-sx", "beast-sy", "beast-s-top", "beast-s-right", "beast-s-bottom", "beast-s-left"]) {
      assert.equal(collectByClass(glow0, legacyCls).length, 0, `Legacy edge strip ${legacyCls} must be removed`);
    }
    const stylesCss = await (await fetch(`${srv.url}styles.css`)).text();
    assert.match(stylesCss, /@keyframes astk-beast-orbit\s*\{\s*from\s*\{\s*transform:\s*rotate\(0deg\);\s*\}\s*to\s*\{\s*transform:\s*rotate\(360deg\);\s*\}\s*\}/);
    assert.match(stylesCss, /-webkit-mask-composite:\s*xor;/);
    assert.match(stylesCss, /mask-composite:\s*exclude;/);
    assert.match(stylesCss, /\.panel-view\.is-paused[\s\S]*?\.beast-sweep-rotor/);
    assert.match(stylesCss, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.beast-sweep-rotor/);
    for (const legacyKeyframes of ["astk-sweep-r", "astk-sweep-l", "astk-sweep-d", "astk-sweep-u"]) {
      assert.equal(stylesCss.includes(legacyKeyframes), false, `Legacy keyframes ${legacyKeyframes} must be removed`);
    }
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0, "Reloading in Beast must not show activation toast");
    assert.equal(harness.byId.get("timeline-view").findByTestId("beast-header-bar"), null, "Top BEAST MODE header bar must stay removed");
    assert.ok(harness.byId.get("status-banner").textContent.includes("Autopilot"), "Running Beast must show Autopilot card");
    assert.equal(harness.byId.get("astk-btw").placeholder, "Nudge the agents without stopping them");

    // Open Beast drawer before turning Beast off to verify F-02 cleanup
    harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").click();
    assert.equal(harness.byId.get("beast-drawer").classList.contains("hidden"), false);
    assert.equal(harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").getAttribute("aria-expanded"), "true");

    // Manual toggle returns to Manual, closes Beast drawer, restores banner testid, and removes Beast-only DOM nodes
    harness.byId.get("meta-row").findByTestId("timeline-mode-manual").click();
    await harness.flushMicrotasks();
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), false);
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0);
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0);
    assert.equal(harness.byId.get("beast-drawer").classList.contains("hidden"), true, "Turning Beast off must close #beast-drawer");
    assert.equal(
      harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").getAttribute("aria-expanded"),
      null,
      "Inactive Beast toggle must omit aria-expanded",
    );
    assert.equal(harness.byId.get("status-banner").dataset.testid, "timeline-status-banner");
    assert.equal(harness.byId.get("astk-btw").placeholder, "Ask a side question without interrupting the agents");
    assert.ok(harness.byId.get("status-banner").textContent.includes("You start each step"));

    // Transition Off -> On plays 1.6s ignition flare and 6.6s activation toast
    harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").click();
    await harness.flushMicrotasks();
    const glow1 = harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame");
    assert.equal(glow1.classList.contains("is-igniting"), true, "Switching Off->On must trigger ignition flare");
    assert.ok(harness.byId.get("beast-toast-slot").findByTestId("beast-activation-toast"), "Switching Off->On must show activation toast");
    assert.match(harness.byId.get("beast-toast-slot").textContent, /Auto mode is on/);

    await harness.advanceBy(1650);
    assert.equal(glow1.classList.contains("is-igniting"), false, "Ignition flare class must clear after 1.6s");
    await harness.advanceBy(5100);
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0, "Activation toast must unmount after 6.6s");

    // Visibility pause toggles is-paused without replaying ignition or toast
    harness.setHidden(true);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-paused"), true);
    harness.setHidden(false);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-paused"), false);
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0);

    // Trust-level chips and governance cap
    level = 3;
    maxCeiling = 3;
    residual = "low";
    await harness.advanceBy(2000);
    assert.ok(harness.byId.get("status-banner").textContent.includes("Sampled merge"));
    assert.ok(harness.byId.get("timeline").textContent.includes("Auto · low risk"));

    maxCeiling = 2; // governance cap
    await harness.advanceBy(2000);
    assert.ok(harness.byId.get("timeline").textContent.includes("Needs you · merge"));
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js hides Beast Mode flames, corner halo, and pilot nodes when idle and re-lights on running work", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-beast-idle-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let scenario = "idle_done";
    let serverBeastOn = true;
    const railEvents = { beastModes: [], nodeBatches: [] };
    const createLivingRailSpy = () => ({
      resize() {},
      setNodes(nodes) {
        railEvents.nodeBatches.push(nodes.map((n) => n.railState ?? n.state));
      },
      setBeastMode(on) {
        railEvents.beastModes.push(Boolean(on));
      },
      triggerIgnition() {},
      setVisible() {},
      refreshTheme() {},
      destroy() {},
    });

    let soundCount = 0;
    const notifications = [];
    class MockAudioContext {
      constructor() {
        this.currentTime = 0;
        this.destination = {};
        soundCount += 1;
      }
      createOscillator() {
        return { type: "", frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
      }
      createGain() {
        return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      }
      close() {}
    }
    class MockNotification {
      static permission = "granted";
      constructor(title, opts) {
        this.title = title;
        this.opts = opts;
        notifications.push({ title, ...opts });
      }
      close() {}
    }

    const buildScenarioSnap = (etag) => {
      const base = {
        ...makeFakeSnapshot(etag),
        trust: {
          scopeKind: "enrolled_repo",
          enrolled: true,
          activeCategory: "ui",
          beastOn: serverBeastOn,
          promotionMode: "manual",
          promotionLockedByPolicy: false,
          chainValid: true,
          frozen: false,
          totalOutcomes: 2,
          riskAssessment: { residual: "low", score: 0.06 },
          activeCatState: { id: "ui", level: 0, ceiling: 2, maxCeiling: 2, score: 0.9, brier: 0.05 },
          categories: [{ id: "ui", level: 0, ceiling: 2, maxCeiling: 2, score: 0.9, brier: 0.05, clean: 2, edited: 0, reverted: 0 }],
        },
      };
      if (scenario === "idle_pending") {
        return {
          ...base,
          stages: [
            { id: "plan", number: 1, label: "Investigate & Plan", status: "waiting_gate", railState: "yourturn", summary: "Plan ready", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "build", number: 2, label: "Build & Prove", status: "pending", railState: "pending", summary: "Build", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "review", number: 3, label: "Pre-PR Check", status: "pending", railState: "pending", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
          ],
          activity: {
            liveStageIds: [],
            liveAgentsByStage: {},
            agentsWorkingCount: 0,
            agentsTotalCount: 0,
            runningTasksCount: 0,
            subagents: [],
            schedules: [],
            automations: [],
            backgroundJobs: { count: 0, runningCount: 0, items: [] },
            prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] },
          },
        };
      }
      if (scenario === "bg_job") {
        return {
          ...base,
          nextAction: null,
          stages: [
            { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "build", number: 2, label: "Build & Prove", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "review", number: 3, label: "Pre-PR Check", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "ship", number: 4, label: "Ship", status: "done", railState: "done", summary: "PR merged", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
          ],
          activity: {
            liveStageIds: [],
            liveAgentsByStage: {},
            agentsWorkingCount: 0,
            agentsTotalCount: 0,
            runningTasksCount: 1,
            subagents: [],
            schedules: [],
            automations: [],
            backgroundJobs: { count: 1, runningCount: 1, items: [{ taskId: "watch-ci", status: "running" }] },
            prs: { totalCount: 1, openCount: 0, mergedCount: 1, closedCount: 0, items: [] },
          },
        };
      }
      if (scenario === "running_stage") {
        return {
          ...base,
          stages: [
            { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "build", number: 2, label: "Build & Prove", status: "active", railState: "running", summary: "Editing files", collapsedSummary: "Editing files", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "review", number: 3, label: "Pre-PR Check", status: "pending", railState: "queued", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
            { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
          ],
          activity: {
            liveStageIds: ["build"],
            liveAgentsByStage: { build: 1 },
            agentsWorkingCount: 1,
            agentsTotalCount: 1,
            runningTasksCount: 0,
            subagents: [],
            schedules: [],
            automations: [],
            backgroundJobs: { count: 0, runningCount: 0, items: [] },
            prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] },
          },
        };
      }
      return {
        ...base,
        nextAction: null,
        doneCount: 4,
        stages: [
          { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
          { id: "build", number: 2, label: "Build & Prove", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
          { id: "review", number: 3, label: "Pre-PR Check", status: "done", railState: "done", summary: "Done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
          { id: "ship", number: 4, label: "Ship", status: "done", railState: "done", summary: "PR #42 merged", collapsedSummary: "PR #42 merged.", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        ],
        activity: {
          liveStageIds: [],
          liveAgentsByStage: {},
          agentsWorkingCount: 0,
          agentsTotalCount: 1,
          runningTasksCount: 0,
          subagents: [],
          schedules: [],
          automations: [],
          backgroundJobs: { count: 0, runningCount: 0, items: [] },
          prs: { totalCount: 1, openCount: 0, mergedCount: 1, closedCount: 0, items: [] },
        },
      };
    };

    const harness = createAppJsTestHarness({
      appJs,
      createLivingRail: createLivingRailSpy,
      extraGlobals: {
        AudioContext: MockAudioContext,
        Notification: MockNotification,
      },
      fetchImpl: (url, opts) => {
        if (url === "/api/timeline") {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: async () => buildScenarioSnap(`etag-${scenario}-${serverBeastOn}`),
          });
        }
        if (url === "/api/trust/settings") {
          const body = JSON.parse(opts.body || "{}");
          serverBeastOn = Boolean(body.beastOn);
          return Promise.resolve({ ok: true, status: 200, json: async () => ({ ok: true, trust: buildScenarioSnap("p").trust }) });
        }
        throw new Error(`Unexpected endpoint: ${url}`);
      },
    });

    await harness.advanceBy(100);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), false);
    assert.equal(harness.byId.get("timeline-view").dataset.beast, "idle");
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "none");
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0);
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0);
    assert.equal(soundCount, 0);
    assert.equal(notifications.length, 0);
    const beastToggleIdle = harness.byId.get("meta-row").findByTestId("timeline-beast-toggle");
    assert.equal(beastToggleIdle?.classList.contains("is-beast"), true);
    assert.equal(beastToggleIdle?.textContent, "Auto · L0");
    assert.equal(beastToggleIdle?.children?.[0]?.classList.contains("beast-lick"), false, "Idle Auto toggle flame must not flicker");
    assert.equal(harness.byId.get("astk-btw").placeholder, "Ask a side question without interrupting the agents");

    // 2. Toggling Manual -> Auto while idle does NOT mount glow or activation toast
    harness.byId.get("meta-row").findByTestId("timeline-mode-manual").click();
    await harness.flushMicrotasks();
    assert.equal(serverBeastOn, false);
    harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").click();
    await harness.flushMicrotasks();
    assert.equal(serverBeastOn, true);
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0);
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0);
    assert.match(harness.byId.get("toast").textContent, /Auto mode on/i);

    scenario = "bg_job";
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), true);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "running");
    assert.ok(harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame"), "Background job must keep halo mounted");
    scenario = "idle_done";
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), false);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast-done"), true);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "done");
    const greenFrame = harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame");
    assert.ok(greenFrame, "Completing workflow must mount green completion halo");
    assert.equal(greenFrame.classList.contains("is-complete"), true);
    assert.equal(greenFrame.classList.contains("is-fading"), true);
    assert.equal(soundCount, 1);
    assert.equal(notifications.length, 1);
    assert.match(notifications[0].title, /✅/);
    await harness.advanceBy(4600);
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0, "Green completion halo must auto-fade and unmount");
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "none");
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast-done"), false);

    scenario = "running_stage";
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), true);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "running");
    assert.ok(harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame"));
    assert.equal(
      harness.byId.get("meta-row").findByTestId("timeline-beast-toggle")?.children?.[0]?.classList.contains("beast-lick"),
      true,
      "Active running stage must animate Beast toggle flame",
    );
    scenario = "idle_done";
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "done");
    assert.equal(harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame")?.classList.contains("is-complete"), true);
    assert.equal(harness.byId.get("meta-row").findByTestId("timeline-beast-toggle")?.children?.[0]?.classList.contains("beast-lick"), false);
    scenario = "running_stage";
    await harness.advanceBy(2000);
    const resumedFrame = harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame");
    assert.ok(resumedFrame, "Returning to running work must restore blue halo");
    assert.equal(resumedFrame.classList.contains("is-complete"), false);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "running");
    assert.equal(harness.byId.get("beast-toast-slot").children.length, 0, "Returning to running work must not replay activation toast");

    // 5. Idle pending stages emit zero pilot/lock canvas nodes and keep setBeastMode(false) while keeping static Auto pills
    railEvents.beastModes.length = 0;
    railEvents.nodeBatches.length = 0;
    scenario = "idle_pending";
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "none");
    assert.equal(railEvents.beastModes.at(-1), false);
    const lastBatch = railEvents.nodeBatches.at(-1) || [];
    assert.equal(lastBatch.includes("pilot"), false, `Expected zero pilot flames while idle, got ${JSON.stringify(lastBatch)}`);
    assert.equal(lastBatch.includes("lock"), false, `Expected zero lock canvas nodes while idle, got ${JSON.stringify(lastBatch)}`);
    assert.ok(harness.byId.get("timeline").textContent.includes("Auto"), "Idle pending stage must still show static Auto pill");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("living-rail.js draws Beast Mode flames, pilot flames, and lock nodes and sleeps when idle", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-rail-beast-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const railJs = await (await fetch(`${srv.url}living-rail.js`)).text();
    let rafCalls = 0;
    const grad = { addColorStop() {} };
    const fakeCtx = {
      fillStyle: "#000000",
      strokeStyle: "#000000",
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      globalCompositeOperation: "source-over",
      setTransform() {},
      clearRect() {},
      save() {},
      restore() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      bezierCurveTo() {},
      arc() {},
      fill() {},
      stroke() {},
      strokeRect() {},
      setLineDash() {},
      createRadialGradient: () => grad,
      createLinearGradient: () => grad,
    };
    const fakeCanvas = { style: {}, width: 40, height: 200, getContext: () => fakeCtx };
    let queuedCb = null;
    const sandbox = {
      document: { documentElement: { dataset: { theme: "dark" } } },
      getComputedStyle: () => ({ getPropertyValue: () => "" }),
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      requestAnimationFrame: (cb) => {
        rafCalls += 1;
        queuedCb = cb;
        return rafCalls;
      },
      cancelAnimationFrame() {},
      performance: { now: () => 1000 },
      devicePixelRatio: 1,
    };
    sandbox.window = sandbox;
    vm.runInNewContext(railJs, sandbox, { filename: "living-rail.js" });

    const rail = sandbox.createLivingRail(fakeCanvas, { reducedMotion: false });
    rail.resize(260);
    rail.setBeastMode(true);
    rail.triggerIgnition();
    rail.setNodes([
      { state: "done", agents: 0, y: 30 },
      { state: "running", agents: 2, y: 100 },
      { state: "pilot", agents: 0, pilotScale: 0.54, pilotAlpha: 1, y: 170 },
      { state: "lock", agents: 0, y: 240 },
    ]);
    assert.ok(queuedCb, "Live running stage must schedule RAF");
    const countBeforeFrame = rafCalls;
    queuedCb(1016);
    assert.equal(rafCalls, countBeforeFrame + 1, "Live running stage must reschedule RAF");

    // Idle state (only pilot + lock, zero running/yourturn) must draw once and stop RAF
    rail.setNodes([
      { state: "done", agents: 0, y: 30 },
      { state: "pilot", agents: 0, pilotScale: 0.54, pilotAlpha: 1, y: 100 },
      { state: "lock", agents: 0, y: 170 },
    ]);
    const idleCount = rafCalls;
    queuedCb(1032);
    assert.equal(rafCalls, idleCount, "Idle Beast rail with no running stage must sleep with zero extra RAF");

    // Reduced-motion Beast rail must render one static frame and stop scheduling RAF loops
    const reducedRail = sandbox.createLivingRail(fakeCanvas, { reducedMotion: true });
    reducedRail.resize(260);
    reducedRail.setBeastMode(true);
    reducedRail.setNodes([
      { state: "done", agents: 0, y: 30 },
      { state: "running", agents: 2, y: 100 },
    ]);
    const rmCount = rafCalls;
    queuedCb(1048);
    assert.equal(rafCalls, rmCount, "Reduced-motion Beast rail must stop RAF looping after static frame");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("sidecar serves colleagueReviewGuide and toggles between Build (Pre-PR Check) and Review PR modes", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-modes-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const catalogRes = await (await fetch(`${srv.url}catalog.js`)).text();
    assert.match(catalogRes, /colleagueReviewGuide/);
    assert.match(catalogRes, /Pre-PR Check/);
    assert.match(catalogRes, /"\/review-pr"/);

    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let currentSnap = makeFakeSnapshot("etag-build-mode");
    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    await harness.advanceBy(100);
    assert.equal(harness.byId.get("mode-btn-build").getAttribute("aria-pressed"), "true");
    assert.equal(harness.byId.get("mode-btn-review").getAttribute("aria-pressed"), "false");
    assert.equal(harness.byId.get("timeline-wrap").classList.contains("hidden"), false);
    assert.equal(harness.byId.get("colleague-review-panel").classList.contains("hidden"), true);
    assert.equal(harness.byId.get("timeline").findByTestId("timeline-step-review").children.length > 0, true);

    harness.byId.get("mode-btn-review").click();
    assert.equal(harness.byId.get("mode-btn-review").getAttribute("aria-pressed"), "true");
    assert.equal(harness.byId.get("timeline-wrap").classList.contains("hidden"), true);
    const crPanel = harness.byId.get("colleague-review-panel");
    assert.equal(crPanel.classList.contains("hidden"), false);
    assert.ok(crPanel.findByTestId("cr-primary-card"));
    assert.ok(crPanel.findByTestId("cr-preset-current"));
    assert.ok(crPanel.findByTestId("cr-preset-queue"));
    assert.ok(crPanel.findByTestId("cr-preset-stack"));
    assert.ok(crPanel.findByTestId("cr-route-single"));
    assert.ok(crPanel.findByTestId("cr-route-queue"));
    assert.ok(crPanel.findByTestId("cr-route-stack"));
    assert.ok(crPanel.findByTestId("cr-manual-toggle"));
    assert.equal(crPanel.findByTestId("cr-manual-list"), null);

    crPanel.findByTestId("cr-manual-toggle").click();
    assert.ok(crPanel.findByTestId("cr-manual-list"));

    currentSnap = {
      ...makeFakeSnapshot("etag-review-auto"),
      conversationId: "22222222-3333-4444-8555-666666666666",
      panelDefaultMode: "review_pr",
      colleagueReview: {
        detected: true,
        activeIntent: "queue",
        detectedCommands: ["/review-pr", "/fanout"],
        autoRouted: true,
        executionMode: "fanout",
        routeReason: "Independent queue (3 PRs): running /fanout then /interrogate.",
        plannedCommands: ["/fanout", "/interrogate"],
        running: false,
        targetPrs: [{ number: 231, state: "open", url: "https://github.com/acme/demo/pull/231" }],
      },
    };
    harness.byId.get("mode-btn-build").click();
    assert.equal(harness.byId.get("mode-btn-build").getAttribute("aria-pressed"), "true");
    await harness.advanceBy(2000);
    assert.equal(
      harness.byId.get("mode-btn-review").getAttribute("aria-pressed"),
      "true",
      "Conversation change must reset manual mode override and auto-select Review PR",
    );
    assert.ok(harness.byId.get("colleague-review-panel").findByTestId("cr-route-banner"));
    assert.equal(
      harness.byId.get("colleague-review-panel").findByTestId("cr-route-queue").classList.contains("is-active"),
      true,
    );
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Review PR panel renders all 10 animated hierarchical SF Symbols icons with unique gradients and reduced-motion rules", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-sf-icons-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const [catalogJs, appJs, cssText] = await Promise.all([
      (await fetch(`${srv.url}catalog.js`)).text(),
      (await fetch(`${srv.url}app.js`)).text(),
      (await fetch(`${srv.url}styles.css`)).text(),
    ]);

    const harness = createAppJsTestHarness({
      appJs,
      catalogJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => makeFakeSnapshot("etag-sf-icons"),
      }),
    });

    await harness.advanceBy(100);
    harness.byId.get("mode-btn-review").click();

    const panel = harness.byId.get("colleague-review-panel");
    const seenGradIds = new Set();

    function assertSfIconSlot(testId, expectedIconId, expectedSigClass) {
      const slot = panel.findByTestId(testId);
      assert.ok(slot, `Expected icon slot ${testId}`);
      const svg = slot.children.find((ch) => ch.tagName === "SVG");
      assert.ok(svg, `Expected <svg> inside ${testId}`);
      assert.equal(svg.getAttribute("viewBox"), "0 0 24 24");
      assert.equal(svg.getAttribute("aria-hidden"), "true");
      assert.equal(svg.getAttribute("data-sf-icon"), expectedIconId);
      assert.equal(svg.classList.contains("sf-icon"), true);
      assert.equal(svg.classList.contains("fx-signature"), true);
      assert.equal(svg.classList.contains(expectedSigClass), true, `${expectedIconId} must carry ${expectedSigClass}`);

      const defs = svg.children.find((ch) => ch.tagName === "DEFS");
      assert.ok(defs, `${expectedIconId} must include <defs> gradient`);
      const grad = defs.children.find((ch) => ch.tagName === "LINEARGRADIENT");
      assert.ok(grad, `${expectedIconId} must define <linearGradient>`);
      const gradId = grad.getAttribute("id");
      assert.ok(gradId && !seenGradIds.has(gradId), `Gradient ID ${gradId} must be unique`);
      seenGradIds.add(gradId);
      assert.equal(grad.children.length, 2, `${expectedIconId} gradient must have 2 stops`);
      assert.equal(grad.children[0].classList.contains("sf-stop-top"), true);
      assert.equal(grad.children[1].classList.contains("sf-stop-bot"), true);

      const layers = svg.children.filter((ch) => ch.tagName === "G");
      assert.equal(layers.length, 3, `${expectedIconId} must render 3 hierarchical layers`);
      assert.deepEqual(
        layers.map((g) => ["sf-l3", "sf-l2", "sf-l1"].find((cls) => g.classList.contains(cls))),
        ["sf-l3", "sf-l2", "sf-l1"],
      );
      for (const g of layers) {
        assert.ok(g.children.length > 0, `${expectedIconId} layer must contain vector geometry`);
        for (const shape of g.children) {
          const fill = shape.getAttribute("fill");
          const stroke = shape.getAttribute("stroke");
          assert.ok(
            fill === `url(#${gradId})` || stroke === `url(#${gradId})`,
            `${expectedIconId} shape must paint with gradient url(#${gradId})`,
          );
        }
      }
    }

    assertSfIconSlot("cr-primary-icon", "single-falcon", "sig-lock");
    assertSfIconSlot("cr-route-icon-single", "single-falcon", "sig-lock");
    assertSfIconSlot("cr-route-icon-queue", "queue-fish", "sig-fish");
    assertSfIconSlot("cr-route-icon-stack", "stack-cairn", "sig-wave");

    assertSfIconSlot("cr-route-step-icon-single-interrogate-beetle", "interrogate-beetle", "sig-lock");
    assertSfIconSlot("cr-route-step-icon-single-teach-owl", "teach-owl", "sig-lock");
    assertSfIconSlot("cr-route-step-icon-single-blast-volcano", "blast-volcano", "sig-puff");
    assertSfIconSlot("cr-route-step-icon-single-security-scorpion", "security-scorpion", "sig-strike");
    assertSfIconSlot("cr-route-step-icon-queue-fanout-octopus", "fanout-octopus", "sig-wave");
    assertSfIconSlot("cr-route-step-icon-queue-workflow-abacus", "workflow-abacus", "sig-wave");
    assertSfIconSlot("cr-route-step-icon-stack-swarm-bee", "swarm-bee", "sig-flutter");

    panel.findByTestId("cr-manual-toggle").click();
    assertSfIconSlot("cr-step-icon-teach-owl", "teach-owl", "sig-lock");
    assertSfIconSlot("cr-step-icon-interrogate-beetle", "interrogate-beetle", "sig-lock");
    assertSfIconSlot("cr-step-icon-blast-volcano", "blast-volcano", "sig-puff");
    assertSfIconSlot("cr-step-icon-security-scorpion", "security-scorpion", "sig-strike");

    assert.match(cssText, /--sf-blue-top:\s*#2694ff/);
    assert.match(cssText, /--sf-blue-top:\s*#3cb0ff/);
    assert.match(cssText, /\.sf-icon \.sf-l2\s*\{[^}]*opacity:\s*0\.52/);
    assert.match(cssText, /\.sf-icon \.sf-l3\s*\{[^}]*opacity:\s*0\.26/);
    assert.match(cssText, /\.sf-icon\.fx-signature\.sig-flutter/);
    assert.match(cssText, /\.panel-view\.is-paused \.sf-icon,\s*\.panel-view\.is-paused \.sf-icon \.sf-layer/);
    assert.match(cssText, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\.sf-icon,\s*\.sf-icon \.sf-layer\s*\{\s*animation:\s*none !important;/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Review PR panel manual drawer toggles cleanly, persists across polls, and resets on conversation switch", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-cr-toggle-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const [catalogJs, appJs] = await Promise.all([
      (await fetch(`${srv.url}catalog.js`)).text(),
      (await fetch(`${srv.url}app.js`)).text(),
    ]);
    let currentSnap = makeFakeSnapshot("etag-cr-toggle-1");
    const harness = createAppJsTestHarness({
      appJs,
      catalogJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    await harness.advanceBy(100);
    harness.byId.get("mode-btn-review").click();

    const panel = harness.byId.get("colleague-review-panel");
    const assertManualOpen = (expectedOpen) => {
      assert.equal(panel.findByTestId("cr-manual-toggle").getAttribute("aria-expanded"), String(expectedOpen));
      assert.equal(Boolean(panel.findByTestId("cr-manual-list")), expectedOpen);
    };

    assertManualOpen(false);

    panel.findByTestId("cr-manual-toggle").click();
    assertManualOpen(true);

    currentSnap = makeFakeSnapshot("etag-cr-toggle-2");
    await harness.advanceBy(2000);
    assertManualOpen(true);

    panel.findByTestId("cr-manual-toggle").click();
    assertManualOpen(false);

    panel.findByTestId("cr-manual-toggle").click();
    assertManualOpen(true);

    currentSnap = {
      ...makeFakeSnapshot("etag-cr-toggle-3"),
      conversationId: "22222222-3333-4444-8555-666666666666",
      panelDefaultMode: "review_pr",
      colleagueReview: {
        detected: true,
        activeIntent: "queue",
        detectedCommands: ["/fanout"],
        running: false,
        targetPrs: [{ number: 231, state: "open", url: "https://github.com/acme/demo/pull/231" }],
      },
    };
    await harness.advanceBy(2000);
    assertManualOpen(false);
    assert.ok(panel.findByTestId("cr-route-queue").className.includes("is-active"));
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("startTimelineSidecar overrides /_sidecar/get-conversation-metadata asynchronously, deduplicates with /api/timeline, bounds empty-fallback waits, and caches empty workspaces", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-meta-dedupe-"));
  const brainDir = path.join(root, "brain");
  const wsDir = path.join(root, "repo");
  const convId = "99999999-aaaa-4bbb-8ccc-dddddddddddd";
  const emptyConvId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  writeText(path.join(wsDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    `${JSON.stringify({ step_index: 0, type: "USER_INPUT", content: "<USER_REQUEST>/plan ok</USER_REQUEST>" })}\n`,
  );

  let metaCalls = 0;
  let releaseMeta = null;
  const routes = [];
  let ranServer = false;
  class MockResponse {
    constructor(body, opts = {}) {
      this.body = body;
      this.status = opts.status || 200;
      this.contentType = opts.contentType || "text/plain";
    }
  }
  class MockSidecarApp {
    constructor() {
      this.config = { conversationId: convId };
    }
    page() {}
    api(routePath, handler, method) {
      routes.push({ routePath, handler, method, afterRun: ranServer });
    }
    async run() {
      ranServer = true;
    }
  }

  try {
    await startTimelineSidecar({
      brainDir,
      workspaceWaitBudgetMs: 25,
      workspaceEmptyTtlMs: 60_000,
      metadataFetcher: (id) => {
        metaCalls += 1;
        if (id === emptyConvId) {
          return Promise.resolve({
            ok: true,
            payload: { response: { conversationMetadata: { metadata: { workspaces: [] } } } },
            workspaceDir: "",
            emptyWorkspace: true,
          });
        }
        return new Promise((resolve) => {
          releaseMeta = () =>
            resolve({
              ok: true,
              payload: {
                response: {
                  conversationMetadata: {
                    metadata: { projectId: "proj-1", workspaceUris: [pathToFileURL(wsDir).href] },
                  },
                },
              },
              workspaceDir: wsDir,
              emptyWorkspace: false,
            });
        });
      },
      sdk: { SidecarApp: MockSidecarApp, Response: MockResponse },
    });

    const metaOverride = [...routes].reverse().find((r) => r.routePath === "/_sidecar/get-conversation-metadata");
    const timelineRoute = routes.find((r) => r.routePath === "/api/timeline");
    assert.equal(metaOverride?.afterRun, true, "/_sidecar/get-conversation-metadata must be overridden after app.run()");
    assert.equal(metaOverride?.method, "POST");

    const invalidMeta = await metaOverride.handler({ conversationId: "../bad" });
    assert.equal(invalidMeta.status, 400);

    const t0 = Date.now();
    const metaPromise = metaOverride.handler({ conversationId: convId });
    const tlBounded = await timelineRoute.handler({ conversationId: convId });
    const boundedMs = Date.now() - t0;
    assert.ok(boundedMs < 1000, `Empty-fallback timeline load must respect waitBudgetMs (got ${boundedMs}ms)`);
    assert.equal(tlBounded.status, 200);
    assert.equal(metaCalls, 1, "Concurrent metadata + timeline requests must share one metadata lookup");

    releaseMeta();
    const metaRes = await metaPromise;
    assert.equal(metaRes.status, 200);
    assert.equal(JSON.parse(metaRes.body).response.conversationMetadata.metadata.projectId, "proj-1");

    const tlResolved = await timelineRoute.handler({ conversationId: convId });
    assert.equal(JSON.parse(tlResolved.body).setup.status, "ready");
    assert.equal(metaCalls, 1, "Cached metadata must serve subsequent timeline polls without re-spawning");

    const callsBeforeEmpty = metaCalls;
    await metaOverride.handler({ conversationId: emptyConvId });
    await metaOverride.handler({ conversationId: emptyConvId });
    await timelineRoute.handler({ conversationId: emptyConvId });
    assert.equal(metaCalls, callsBeforeEmpty + 1, "Workspace-less conversations must cache empty workspaces across polls");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js displays timeline-loading on slow first load and falls back cleanly if render throws", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-loading-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();

    let resolveInitial = null;
    const slowInit = createAppJsTestHarness({
      appJs,
      fetchImpl: () =>
        new Promise((resolve) => {
          resolveInitial = () =>
            resolve({
              ok: true,
              status: 200,
              json: async () => makeFakeSnapshot("etag-loaded"),
            });
        }),
    });
    await slowInit.advanceBy(250);
    assert.ok(slowInit.byId.get("timeline").findByTestId("timeline-loading"), "Slow initial load must show loading card");
    assert.equal(slowInit.byId.get("live-label").textContent, "Loading…");

    resolveInitial();
    await slowInit.flushMicrotasks();
    assert.equal(slowInit.byId.get("timeline").findByTestId("timeline-loading"), null);
    assert.equal(slowInit.byId.get("timeline").children.length, 4);
    assert.equal(slowInit.byId.get("live-label").textContent, "Live");

    const malformedHarness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({ etag: "bad", stages: null }),
      }),
    });
    await malformedHarness.advanceBy(100);
    assert.ok(
      malformedHarness.byId.get("timeline").findByTestId("timeline-fallback"),
      "Render exception on malformed payload must restore snap=null and show fallback card",
    );
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer negatively caches null and failing prStatusFetcher results inside TTL", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-pr-neg-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "66666666-7777-8888-9999-000000000001";

  writeText(path.join(workspaceDir, ".git", "HEAD"), "0123456789abcdef0123456789abcdef01234567\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    [
      JSON.stringify({
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        created_at: "2026-11-20T12:00:00Z",
        content: "check pr",
      }),
      JSON.stringify({
        step_index: 1,
        type: "GENERIC",
        created_at: "2026-11-20T12:00:02Z",
        content: "https://github.com/acme/demo/pull/99\n",
      }),
    ].join("\n") + "\n",
  );

  let nullFetchCalls = 0;
  const nullSrv = await createTimelineServer({
    brainDir,
    workspaceDir,
    port: 0,
    enableGhLookup: true,
    prStatusFetcher: async () => {
      nullFetchCalls += 1;
      await new Promise((resolve) => setTimeout(resolve, 180));
      return null;
    },
  });

  try {
    const first = await (await fetch(`${nullSrv.url}api/timeline?conversationId=${convId}`)).json();
    assert.equal(first.activity.prs.totalCount, 1);
    assert.equal(nullFetchCalls, 1);

    const t0 = Date.now();
    const second = await (await fetch(`${nullSrv.url}api/timeline?conversationId=${convId}`)).json();
    const elapsedMs = Date.now() - t0;
    assert.equal(second.activity.prs.totalCount, 1);
    assert.equal(nullFetchCalls, 1, "Null PR lookup result must be negatively cached inside TTL");
    assert.ok(elapsedMs < 120, `Negatively cached PR poll should return promptly without blocking, took ${elapsedMs}ms`);
  } finally {
    await nullSrv.close();
  }

  let throwCalls = 0;
  const errSrv = await createTimelineServer({
    brainDir,
    workspaceDir,
    port: 0,
    enableGhLookup: true,
    prStatusFetcher: async () => {
      throwCalls += 1;
      throw new Error("gh unavailable");
    },
  });

  try {
    await (await fetch(`${errSrv.url}api/timeline?conversationId=${convId}`)).json();
    await (await fetch(`${errSrv.url}api/timeline?conversationId=${convId}`)).json();
    assert.equal(throwCalls, 1, "Failed PR lookup must be negatively cached inside TTL");
  } finally {
    await errSrv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer serves diagnosis.md via /api/artifact and renders 1. Investigate & Plan labels", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-diag-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "77777777-8888-4999-aaaa-bbbbbbbbbbbb";

  writeText(path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"), "# Verify\n");
  writeText(path.join(brainDir, convId, "diagnosis.md"), "# Diagnosis\nRoot cause verified.\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    [
      JSON.stringify({
        step_index: 0,
        source: "USER_EXPLICIT",
        type: "USER_INPUT",
        created_at: "2026-11-20T12:00:00Z",
        content: "<USER_REQUEST>/investigate why CI failed</USER_REQUEST>",
      }),
      JSON.stringify({
        step_index: 1,
        type: "PLANNER_RESPONSE",
        created_at: "2026-11-20T12:00:10Z",
        tool_calls: [{ name: "write_file", args: { Path: path.join(brainDir, convId, "diagnosis.md") } }],
      }),
    ].join("\n") + "\n",
  );

  const srv = await createTimelineServer({ brainDir, workspaceDir, port: 0 });
  try {
    const [tlRes, artRes, appRes] = await Promise.all([
      fetch(`${srv.url}api/timeline?conversationId=${convId}`),
      fetch(`${srv.url}api/artifact?conversationId=${convId}&name=diagnosis.md`),
      fetch(`${srv.url}app.js`),
    ]);
    assert.equal(tlRes.status, 200);
    assert.equal(artRes.status, 200);
    assert.equal(appRes.status, 200);

    const snap = await tlRes.json();
    assert.equal(snap.stages[0].label, "Investigate & Plan");
    assert.equal(snap.stages[0].status, "waiting_gate");
    assert.equal(snap.stages[0].waitingArtifact, "diagnosis");
    assert.equal(snap.workflowMode, "investigation");
    assert.equal(snap.workflowLabel, "Investigation");

    const artJson = await artRes.json();
    assert.equal(artJson.kind, "markdown");
    assert.match(artJson.content, /Root cause verified/);

    const appJs = await appRes.text();
    assert.match(appJs, /Open Diagnosis/);
    assert.match(appJs, /plan-readonly-pill/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function findByClass(rootNode, clsName) {
  if (!rootNode) return null;
  if (rootNode.classList?.contains(clsName)) return rootNode;
  for (const ch of rootNode.children || []) {
    const hit = findByClass(ch, clsName);
    if (hit) return hit;
  }
  return null;
}

test("app.js renders guided next-step command banner, Cleanup left label, collapsed rollback disclosure, and contextual Step 3 suggestions", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-guided-ui-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();

    let currentSnap = {
      ...makeFakeSnapshot("etag-partial-build"),
      workflowMode: "direct_build",
      workflowLabel: "Direct flow",
      freshness: "fresh",
      riskTier: 3,
      riskLabel: "critical",
      doneCount: 1,
      nextAction: {
        stageId: "build",
        stageLabel: "Build & Prove",
        command: "/deslop",
        title: "1 step left in Build & Prove: clean diff",
        hint: "Edits and verification passed on 5 changed files. Clean the diff, then run /pre-pr.",
        instruction: "Edits and verification passed on 5 changed files. Clean the diff to finish Step 2, then compile PR proof (Risk 70% requires human review before shipping).",
        prompt: "/deslop /no-comments Clean the 5 changed files on this branch, confirm tests stay green, then run /pre-pr on HEAD.",
        inProgress: true,
        remaining: ["Clean diff"],
        alternative: {
          label: "Skip cleanup → /pre-pr",
          command: "/pre-pr",
          summary: "Skip diff cleanup and go straight to Pre-PR Check",
          prompt: "/pre-pr Compile pr-review.md and run isolated pr-verifier on HEAD.",
        },
      },
      trust: {
        scopeKind: "git_unregistered",
        enrolled: false,
        beastOn: false,
        categories: [],
        riskAssessment: {
          tier: 3,
          score: 0.703,
          residual: "blocked",
          signals: [{ id: "touches_governance", weight: 0.55, evidence: ".github/workflows/release.yml" }],
          satisfied: [],
          rollback: { kind: "revert", plan: "git revert 084812a" },
        },
        riskPresentation: {
          mode: "human_gate",
          tone: "warn",
          scorePct: 70,
          headerBadge: "Review gate · Risk 70%",
          headline: "Human review required · Risk 70%",
          nextHint: "High-impact files changed. Run /pre-pr to compile the PR dossier and verify HEAD before opening a PR.",
          whyItems: [{ id: "touches_governance", weightPct: 55, evidence: ".github/workflows/release.yml", isDefect: false, isHard: true }],
          rollbackCommand: "git revert 084812a",
        },
      },
      stages: [
        { id: "plan", number: 1, label: "Plan", status: "skipped", railState: "skipped", summary: "Plan", collapsedSummary: "Skipped for direct edit flow.", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        {
          id: "build",
          number: 2,
          label: "Build & Prove",
          status: "active",
          railState: "queued",
          summary: "Implement, clean the diff, and prove it works.",
          collapsedSummary: "Edits & verify done · Still needed: clean diff (/deslop).",
          detail: "Edits and verification passed. Still needed: clean the diff (/deslop or /no-comments), or skip straight to /pre-pr.",
          subChecks: [
            { id: "edits", label: "edits", status: "done", detail: "Code edits recorded." },
            { id: "clean", label: "clean", status: "pending", detail: "Waiting for /deslop or /no-comments on your code diff." },
            { id: "verify", label: "verify", status: "done", detail: "Tests passed." },
          ],
          artifacts: [],
          commands: [],
          autoSubCommands: [],
          moreCommands: [],
        },
        {
          id: "review",
          number: 3,
          label: "Pre-PR Check",
          status: "pending",
          railState: "pending",
          summary: "Verify HEAD independently and compile PR proof.",
          collapsedSummary: "Verify HEAD independently and compile PR proof.",
          detail: "Compile pr-review.md and run isolated pr-verifier.",
          artifacts: [],
          commands: [],
          autoSubCommands: [],
          moreCommands: [],
        },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", collapsedSummary: "Open the PR and track CI to merge-ready.", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
      activity: {
        liveStageIds: [],
        liveAgentsByStage: {},
        subagents: [],
        schedules: [],
        automations: [],
        backgroundJobs: { count: 0, runningCount: 0, items: [] },
        workflow: {
          active: false,
          runsCount: 0,
          stageId: null,
          suggestedReview: {
            fileCount: 5,
            summary: "review the 5 changed files in parallel with",
            command: "/run-workflow",
            prompt: "/run-workflow Review the 5 changed files.",
          },
        },
        prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] },
      },
    };

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    await harness.advanceBy(100);
    const banner = harness.byId.get("status-banner");
    assert.equal(banner.classList.contains("is-guided"), true);
    assert.equal(
      banner.findByTestId("status-banner-cmd")?.textContent,
      "/deslop /no-comments Clean the 5 changed files on this branch, confirm tests stay green, then run /pre-pr on HEAD.",
    );
    assert.ok(banner.findByTestId("status-banner-copy"));
    assert.equal(banner.findByTestId("status-banner-alt")?.textContent, "Skip cleanup → /pre-pr");

    const buildStep = harness.byId.get("timeline").findByTestId("timeline-step-build");
    assert.match(buildStep.textContent, /Cleanup left/);
    assert.doesNotMatch(buildStep.textContent, /\bIdle\b/);
    assert.ok(buildStep.findByTestId("build-remaining-callout"), "Step 2 should auto-expand and display remaining work callout");

    const reviewStepBtn = findByClass(harness.byId.get("timeline").findByTestId("timeline-step-review"), "step-btn");
    reviewStepBtn.click();
    const reviewStep = harness.byId.get("timeline").findByTestId("timeline-step-review");
    assert.ok(reviewStep.findByTestId("review-prerequisite-note"));
    assert.match(reviewStep.findByTestId("timeline-risk-card").textContent, /Human review required · Risk 70%/);
    const rollbackEl = reviewStep.findByTestId("risk-card-rollback");
    assert.equal(rollbackEl?.tagName, "DETAILS");
    assert.notEqual(rollbackEl?.open, true);
    assert.equal(findByClass(reviewStep, "faster-workflow"), null, "Must hide /run-workflow alternative while Step 3 is still pending");

    currentSnap = {
      ...currentSnap,
      etag: "etag-review-next",
      stages: currentSnap.stages.map((s) =>
        s.id === "build"
          ? { ...s, status: "done", railState: "done" }
          : s.id === "review"
            ? { ...s, status: "next", railState: "suggested" }
            : s,
      ),
    };
    await harness.advanceBy(2000);
    const reviewStepNext = harness.byId.get("timeline").findByTestId("timeline-step-review");
    const altBox = findByClass(reviewStepNext, "faster-workflow");
    assert.ok(altBox, "Must show optional /run-workflow alternative once Step 3 is next");
    assert.match(altBox.textContent, /Optional alternative:/);

    currentSnap = {
      ...currentSnap,
      etag: "etag-stale-and-gate",
      nextAction: {
        stageId: "review",
        stageLabel: "Pre-PR Check",
        command: "/pre-pr",
        title: "Re-run Pre-PR Check on updated HEAD",
        instruction: "New edits invalidated the previous PR dossier. Re-compile pr-review.md and run pr-verifier on HEAD.",
        prompt: "/pre-pr Re-compile pr-review.md and run isolated pr-verifier on updated HEAD.",
      },
      stages: currentSnap.stages.map((s) =>
        s.id === "plan"
          ? { ...s, status: "waiting_gate", railState: "yourturn" }
          : s.id === "review"
            ? { ...s, status: "stale", railState: "stale" }
            : s,
      ),
    };
    await harness.advanceBy(2000);
    const staleGateBanner = harness.byId.get("status-banner");
    assert.match(staleGateBanner.textContent, /Needs attention/);
    assert.doesNotMatch(staleGateBanner.textContent, /Your turn/);
    assert.equal(
      staleGateBanner.findByTestId("status-banner-cmd")?.textContent,
      "/pre-pr Re-compile pr-review.md and run isolated pr-verifier on updated HEAD.",
    );

    const indexHtmlRes = await fetch(`${srv.url}`);
    const indexHtml = await indexHtmlRes.text();
    assert.match(indexHtml, /id="prior-cycles-wrap"/);

    currentSnap = {
      ...currentSnap,
      etag: "etag-cycle-2",
      workflowMode: "standard",
      workflowLabel: null,
      doneCount: 0,
      totalCount: 4,
      cycles: {
        currentNumber: 2,
        priorCount: 1,
        prior: [
          {
            cycleNumber: 1,
            outcome: "shipped",
            shipped: true,
            agentsCount: 4,
            tasksCount: 16,
            prs: [{ number: 41, state: "merged", url: "https://github.com/jmxt3/astack/pull/41" }],
          },
        ],
      },
      stages: currentSnap.stages.map((s) =>
        s.id === "plan"
          ? { ...s, status: "active", railState: "running" }
          : { ...s, status: "pending", railState: s.id === "build" ? "queued" : "pending" },
      ),
    };
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("progress").textContent, "Cycle 2 · 0 / 4");
    const priorWrap = harness.byId.get("prior-cycles-wrap");
    assert.equal(priorWrap.classList.contains("hidden"), false);
    const priorToggle = priorWrap.findByTestId("prior-cycles-toggle");
    assert.match(priorToggle.textContent, /1 earlier cycle · PR #41 merged/);
    assert.equal(priorWrap.findByTestId("prior-cycles-list"), null);
    priorToggle.click();
    const priorList = priorWrap.findByTestId("prior-cycles-list");
    assert.ok(priorList, "Clicking earlier cycles toggle must expand prior cycle history");
    assert.match(priorList.textContent, /Cycle 1.*shipped.*4 agents · 16 tasks.*#41.*merged/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js Option B renders stage-scoped subagent roles without top duplicate drawer and jumps on chip click", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-optb-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    const snap = makeFakeSnapshot("etag-optb");
    snap.stages[1].status = "stale";
    snap.stages[1].railState = "stale";
    snap.stages[2].status = "active";
    snap.stages[2].railState = "pending";
    snap.activity.agentsWorkingCount = 2;
    snap.activity.agentsTotalCount = 3;
    snap.activity.runningSubagentsCount = 2;
    snap.activity.totalSubagentsCount = 3;
    snap.activity.doneSubagentsCount = 1;
    snap.activity.subagents = [
      {
        id: "sa-0",
        type: "self",
        role: "Timeline State Machine Adversary",
        task: "Analyzing timeline-engine state machine logic",
        workspace: "branch",
        stageId: "review",
        startedAt: "2026-11-27T17:59:41Z",
        completedAt: null,
        status: "running",
      },
      {
        id: "sa-1",
        type: "self",
        role: "Timeline Frontend UI Adversary",
        task: "Running adv2_browser.mjs Chrome CDP check",
        workspace: "branch",
        stageId: "review",
        startedAt: "2026-11-27T17:59:59Z",
        completedAt: null,
        status: "running",
      },
      {
        id: "sa-2",
        type: "self",
        role: "Contract & Regression Adversary",
        task: "Completed contract & regression repros.",
        workspace: "branch",
        stageId: "review",
        startedAt: "2026-11-27T18:00:00Z",
        completedAt: "2026-11-27T18:08:42Z",
        status: "done",
      },
    ];

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => snap,
      }),
    });
    await harness.advanceBy(100);

    const timelineEl = harness.byId.get("timeline");
    assert.equal(timelineEl.findByTestId("stage-subagents-build"), null, "Build stage must not show review-stage subagents");
    assert.equal(timelineEl.findByTestId("accordion-subagents"), null, "Global build subagents accordion must not exist");

    const agentsChip = harness.byId.get("focus-strip").findByTestId("focus-chip-agents");
    assert.ok(agentsChip, "Top agents chip must exist");
    agentsChip.click();

    const drawerEl = harness.byId.get("focus-artifacts");
    assert.equal(drawerEl.findByTestId("focus-drawer-agents"), null, "Top chip click must not render a duplicate top drawer");

    const reviewSubagents = timelineEl.findByTestId("stage-subagents-review");
    assert.ok(reviewSubagents, "Review stage must render its stage-scoped subagents section");
    assert.ok(reviewSubagents.classList.contains("is-highlighted"), "Jumping from top chip must highlight owning stage subagents");

    const text = reviewSubagents.textContent;
    assert.match(text, /Timeline State Machine Adversary/);
    assert.match(text, /Timeline Frontend UI Adversary/);
    assert.match(text, /Contract & Regression Adversary/);
    assert.match(text, /Analyzing timeline-engine state machine logic/);
    assert.match(text, /Running adv2_browser\.mjs Chrome CDP check/);
    assert.match(text, /Completed contract & regression repros\./);
    assert.doesNotMatch(text, /\bself\b/);

    const askBtns = [];
    const walk = (node) => {
      if (node.className?.includes("row-ask-btn")) askBtns.push(node);
      for (const ch of node.children || []) walk(ch);
    };
    walk(reviewSubagents);
    assert.equal(askBtns.length, 3);
    askBtns[0].click();
    assert.equal(harness.byId.get("astk-btw").value, "What is Timeline State Machine Adversary finding?");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("styles.css scopes 44px touch targets to coarse pointers and defines progressive narrow-pane breakpoints", () => {
  const cssText = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "styles.css"), "utf8");
  assert.doesNotMatch(
    cssText,
    /@media\s*\(max-width:[^)]+\)\s*\{[^@]*min-height:\s*44px/,
    "Width-based media queries must not inflate desktop side-pane controls to 44px",
  );
  assert.match(
    cssText,
    /@media\s*\(hover:\s*none\)\s*and\s*\(pointer:\s*coarse\)\s*\{[\s\S]*min-height:\s*44px/,
    "Touch-target 44px sizing must be scoped to pure touch devices",
  );
  assert.match(cssText, /@media\s*\(max-width:\s*440px\)\s*\{[\s\S]*\.header-row\s*\{[\s\S]*display:\s*grid/);
  assert.match(cssText, /@media\s*\(max-width:\s*360px\)\s*\{[\s\S]*\.meta-sep\s*\{\s*display:\s*none;\s*\}/);
  assert.match(cssText, /@media\s*\(max-width:\s*280px\)\s*\{[\s\S]*#live-label\s*\{[\s\S]*\.living-rail\s*\{\s*left:\s*-6px;\s*\}/);
});

test("createTimelineServer ignores batched read_file fixture PR URLs and skips prStatusFetcher", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-srv-ghost-"));
  const brainDir = path.join(root, "brain");
  const workspaceDir = path.join(root, "repo");
  const convId = "77777777-8888-9999-0000-111111111111";

  writeText(path.join(workspaceDir, ".git", "HEAD"), "0123456789abcdef0123456789abcdef01234567\n");
  writeText(
    path.join(brainDir, convId, ".system_generated", "logs", "transcript.jsonl"),
    [
      JSON.stringify({
        step_index: 0,
        type: "PLANNER_RESPONSE",
        created_at: "2026-11-27T18:03:03Z",
        tool_calls: [
          { name: "update_steps", args: { steps: [] } },
          { name: "call_mcp_tool", args: { ServerName: "astack_trust", ToolName: "declare_intent", Arguments: "{}" } },
          { name: "read_file", args: { Path: "sidecars/astack_timeline/server.test.mjs", StartLine: 550, EndLine: 640 } },
        ],
      }),
      JSON.stringify({ step_index: 1, type: "GENERIC", created_at: "2026-11-27T18:03:15Z", content: "OK" }),
      JSON.stringify({ step_index: 2, type: "GENERIC", created_at: "2026-11-27T18:03:16Z", content: "Recorded Intent Card" }),
      JSON.stringify({
        step_index: 3,
        type: "GENERIC",
        created_at: "2026-11-27T18:03:16Z",
        content:
          "Showing lines 550-640 of 1974\nhttps://github.com/acme/demo/pull/21\nhttps://github.com/acme/demo/pull/99\n",
      }),
    ].join("\n") + "\n",
  );

  let fetchCalls = 0;
  const srv = await createTimelineServer({
    brainDir,
    workspaceDir,
    port: 0,
    enableGhLookup: true,
    prStatusFetcher: async () => {
      fetchCalls += 1;
      return new Map([
        [21, { number: 21, title: "Real PR 21", state: "merged", url: "https://github.com/jmxt3/astack/pull/21" }],
      ]);
    },
  });

  try {
    const snap = await (await fetch(`${srv.url}api/timeline?conversationId=${convId}`)).json();
    assert.equal(snap.activity.prs.totalCount, 0);
    assert.deepEqual(snap.activity.prs.items, []);
    assert.equal(fetchCalls, 0);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("createTimelineServer serves clean header HTML and binary PNG/ICO favicons", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-hdr-html-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const htmlRes = await fetch(`${srv.url}`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.doesNotMatch(html, /class="brand-logo"/);
    assert.doesNotMatch(html, /class="title"/);
    assert.match(html, /<h1 class="sr-only">AStack Timeline<\/h1>/);
    assert.match(html, /<link\b[^>]*href="\/logo\.svg"[^>]*>/);
    assert.match(html, /<link\b[^>]*href="\/logo\.png"[^>]*>/);
    assert.match(html, /<link\b[^>]*href="\/favicon\.ico"[^>]*>/);

    const cssRes = await fetch(`${srv.url}styles.css`);
    assert.equal(cssRes.status, 200);
    const cssText = await cssRes.text();
    assert.match(cssText, /^\.title\s*\{/m, "styles.css must preserve .title for sub-view headings");

    for (const assetPath of ["logo.png", "favicon.ico"]) {
      const res = await fetch(`${srv.url}${assetPath}`);
      assert.equal(res.status, 200, `${assetPath} should return 200`);
      assert.match(res.headers.get("content-type") ?? "", /^image\/png\b/i);
      const bytes = new Uint8Array(await res.arrayBuffer());
      assert.ok(bytes.length > 8, `${assetPath} must be non-empty PNG`);
      assert.deepEqual([...bytes.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
    }
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js hides calm header metadata and progress in Review PR mode while keeping run-mode controls", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-hdr-calm-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let currentSnap = {
      ...makeFakeSnapshot("etag-calm-merged"),
      freshness: "fresh",
      riskTier: 2,
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: false,
        chainValid: true,
        frozen: false,
        categories: [],
        riskPresentation: {
          mode: "resolved_merged",
          headerBadge: "Merged · Tier 2",
          headline: "PR merged",
          whyItems: [],
        },
      },
    };

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    const assertCalmMetaRow = () => {
      const metaRow = harness.byId.get("meta-row");
      assert.equal(metaRow.classList.contains("hidden"), false);
      assert.equal(metaRow.findByTestId("timeline-setup-toggle"), null);
      assert.equal(metaRow.findByTestId("timeline-freshness"), null);
      assert.equal(metaRow.findByTestId("timeline-risk-badge"), null);
      assert.equal(metaRow.findByTestId("timeline-alerts"), null);
      assert.equal(metaRow.findByTestId("timeline-trust-alert"), null);
      const runMode = metaRow.findByTestId("timeline-run-mode");
      assert.ok(runMode);
      assert.ok(runMode.findByTestId("timeline-mode-manual"));
      assert.ok(runMode.findByTestId("timeline-beast-toggle"));
      assert.equal(harness.byId.get("setup-drawer").classList.contains("hidden"), true);
    };

    await harness.advanceBy(100);
    assertCalmMetaRow();

    currentSnap = {
      ...makeFakeSnapshot("etag-calm-low-ok"),
      freshness: "fresh",
      riskTier: 0,
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: false,
        chainValid: true,
        frozen: false,
        categories: [],
        riskPresentation: {
          mode: "low_ok",
          headerBadge: "Low risk · 10%",
          headline: "Low risk",
          whyItems: [],
        },
      },
    };
    await harness.advanceBy(2000);
    assertCalmMetaRow();

    const progress = harness.byId.get("progress");
    assert.equal(progress.classList.contains("hidden"), false);
    harness.byId.get("mode-btn-review").click();
    assert.equal(progress.classList.contains("hidden"), true);
    harness.byId.get("mode-btn-build").click();
    assert.equal(progress.classList.contains("hidden"), false);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js renders actionable header alerts for stale checks, stage errors, risky states, and trust ledger issues", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-hdr-alerts-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let currentSnap = makeFakeSnapshot("etag-alert-init");

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    await harness.advanceBy(100);

    const pushSnap = async (snap) => {
      currentSnap = snap;
      await harness.advanceBy(2000);
      return harness.byId.get("meta-row").findByTestId("timeline-alerts");
    };

    const dirtyAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-dirty"),
      freshness: "dirty_after_verify",
    });
    assert.ok(dirtyAlerts);
    const dirtyFresh = dirtyAlerts.findByTestId("timeline-freshness");
    assert.ok(dirtyFresh);
    assert.equal(dirtyFresh.textContent, "Checks stale");
    assert.equal(dirtyFresh.classList.contains("warn"), true);

    const staleAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-stale-sha"),
      freshness: "stale_sha",
    });
    assert.ok(staleAlerts);
    const staleFresh = staleAlerts.findByTestId("timeline-freshness");
    assert.ok(staleFresh);
    assert.equal(staleFresh.textContent, "Checks outdated");
    assert.equal(staleFresh.classList.contains("warn"), true);

    const baseStages = makeFakeSnapshot("etag-base").stages;
    const statusErrAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-stage-status-err"),
      freshness: "fresh",
      stages: baseStages.map((s) => (s.id === "review" ? { ...s, status: "error" } : s)),
    });
    assert.ok(statusErrAlerts);
    const statusErrFresh = statusErrAlerts.findByTestId("timeline-freshness");
    assert.ok(statusErrFresh);
    assert.equal(statusErrFresh.textContent, "Verification failed");
    assert.equal(statusErrFresh.classList.contains("error"), true);

    const railErrAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-stage-rail-err"),
      freshness: "fresh",
      stages: baseStages.map((s) => (s.id === "review" ? { ...s, status: "active", railState: "error" } : s)),
    });
    assert.ok(railErrAlerts);
    const railErrFresh = railErrAlerts.findByTestId("timeline-freshness");
    assert.ok(railErrFresh);
    assert.equal(railErrFresh.textContent, "Verification failed");
    assert.equal(railErrFresh.classList.contains("error"), true);

    const gateAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-human-gate"),
      freshness: "fresh",
      riskTier: 2,
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: false,
        chainValid: true,
        frozen: false,
        categories: [],
        riskPresentation: {
          mode: "human_gate",
          headerBadge: "Review gate · Risk 52%",
          headline: "Human review required",
          whyItems: [],
        },
      },
    });
    assert.ok(gateAlerts);
    const gateBadge = gateAlerts.findByTestId("timeline-risk-badge");
    assert.ok(gateBadge);
    assert.equal(gateBadge.classList.contains("tier-2"), true);
    assert.equal(gateBadge.classList.contains("is-error"), false);

    const defectAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-defect-blocked"),
      freshness: "fresh",
      riskTier: 3,
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: false,
        chainValid: true,
        frozen: false,
        categories: [],
        riskPresentation: {
          mode: "defect_blocked",
          headerBadge: "Blocked · Defect",
          headline: "Defect blocked",
          whyItems: [],
        },
      },
    });
    assert.ok(defectAlerts);
    const defectBadge = defectAlerts.findByTestId("timeline-risk-badge");
    assert.ok(defectBadge);
    assert.equal(defectBadge.classList.contains("is-error"), true);

    const frozenAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-trust-frozen"),
      freshness: "fresh",
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: false,
        chainValid: true,
        frozen: true,
        categories: [],
      },
    });
    assert.ok(frozenAlerts);
    const frozenPill = frozenAlerts.findByTestId("timeline-trust-alert");
    assert.ok(frozenPill);
    assert.equal(frozenPill.classList.contains("is-error"), true);
    assert.equal(frozenPill.textContent, "Trust frozen");

    const chainAlerts = await pushSnap({
      ...makeFakeSnapshot("etag-alert-trust-chain"),
      freshness: "fresh",
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: false,
        chainValid: false,
        frozen: false,
        categories: [],
      },
    });
    assert.ok(chainAlerts);
    const chainPill = chainAlerts.findByTestId("timeline-trust-alert");
    assert.ok(chainPill);
    assert.equal(chainPill.classList.contains("is-error"), true);
    assert.equal(chainPill.textContent, "Ledger check failed");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js auto-collapses finished stages, expands active/next stages, and triggers Manual Mode completion alerts", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-accordion-complete-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let soundPlays = 0;
    const dispatchedNotes = [];
    class MockAudioContext {
      constructor() {
        this.currentTime = 0;
        this.destination = {};
        soundPlays += 1;
      }
      createOscillator() {
        return { type: "", frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
      }
      createGain() {
        return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      }
      close() {}
    }
    class MockNotification {
      static permission = "granted";
      constructor(title, opts) {
        dispatchedNotes.push({ title, ...opts });
      }
      close() {}
    }

    let currentSnap = {
      ...makeFakeSnapshot("etag-acc-1"),
      trust: { scopeKind: "enrolled_repo", enrolled: true, beastOn: false, activeCategory: "ui", activeCatState: { id: "ui", level: 1, ceiling: 2, maxCeiling: 2, score: 0.9, brier: 0.05 }, categories: [] },
      nextAction: { stageId: "build", command: "/astack-mode", inProgress: true },
      stages: [
        { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Plan", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "active", railState: "running", summary: "Building", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "pending", railState: "pending", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
      activity: {
        liveStageIds: ["build"],
        liveAgentsByStage: { build: 1 },
        agentsWorkingCount: 1,
        agentsTotalCount: 1,
        subagents: [],
        schedules: [],
        automations: [],
        backgroundJobs: { count: 0, runningCount: 0, items: [] },
        prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] },
      },
    };

    const harness = createAppJsTestHarness({
      appJs,
      extraGlobals: {
        AudioContext: MockAudioContext,
        Notification: MockNotification,
      },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    const isExpanded = (id) =>
      findByClass(harness.byId.get("timeline").findByTestId(`timeline-step-${id}`), "step-btn")?.getAttribute("aria-expanded") === "true";

    await harness.advanceBy(100);
    assert.equal(isExpanded("plan"), false);
    assert.equal(isExpanded("build"), true);
    assert.equal(isExpanded("review"), false);
    assert.equal(isExpanded("ship"), false);

    findByClass(harness.byId.get("timeline").findByTestId("timeline-step-plan"), "step-btn").click();
    assert.equal(isExpanded("plan"), true);
    assert.equal(isExpanded("build"), true);
    currentSnap = { ...currentSnap, etag: "etag-acc-1b" };
    await harness.advanceBy(2000);
    assert.equal(isExpanded("plan"), true, "Manual toggle must persist across polls within the same stage");

    currentSnap = {
      ...currentSnap,
      etag: "etag-acc-2",
      nextAction: { stageId: "review", command: "/pre-pr", inProgress: false },
      stages: [
        { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Plan", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "done", railState: "done", summary: "Build done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "next", railState: "suggested", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
      activity: { ...currentSnap.activity, liveStageIds: [], liveAgentsByStage: {}, agentsWorkingCount: 0 },
    };
    await harness.advanceBy(2000);
    assert.equal(isExpanded("plan"), false);
    assert.equal(isExpanded("build"), false, "Finished Stage 2 must auto-collapse even after earlier manual clicks");
    assert.equal(isExpanded("review"), true, "Newly suggested Stage 3 must auto-expand");
    assert.equal(isExpanded("ship"), false);

    currentSnap = {
      ...currentSnap,
      etag: "etag-acc-gate",
      nextAction: { stageId: "ship", command: "/astack-mode open the pr", inProgress: false },
      stages: [
        { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Plan", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "done", railState: "done", summary: "Build done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "waiting_gate", railState: "yourturn", summary: "Inspect dossier", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
    };
    await harness.advanceBy(2000);
    assert.equal(isExpanded("review"), true);
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "none");
    assert.equal(soundPlays, 0);
    assert.equal(dispatchedNotes.length, 0);

    currentSnap = {
      ...currentSnap,
      etag: "etag-acc-done",
      doneCount: 4,
      nextAction: null,
      stages: [
        { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Plan", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "done", railState: "done", summary: "Build done", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "done", railState: "done", summary: "Passed", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "done", railState: "done", summary: "PR #99 merged", collapsedSummary: "PR #99 merged.", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
    };
    await harness.advanceBy(2000);
    for (const id of ["plan", "build", "review", "ship"]) {
      assert.equal(isExpanded(id), false, `Stage ${id} must auto-collapse when workflow finishes`);
    }
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "done");
    const doneFrame = harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame");
    assert.ok(doneFrame?.classList.contains("is-complete"));
    assert.equal(soundPlays, 1);
    assert.equal(dispatchedNotes.length, 1);
    assert.match(dispatchedNotes[0].title, /✅/);
    assert.match(dispatchedNotes[0].body, /PR #99 merged/);

    findByClass(harness.byId.get("timeline").findByTestId("timeline-step-ship"), "step-btn").click();
    assert.equal(isExpanded("ship"), true);
    currentSnap = { ...currentSnap, etag: "etag-acc-done-2" };
    await harness.advanceBy(4600);
    assert.equal(isExpanded("ship"), true, "Manually opened finished stage must stay open across polls");
    assert.equal(harness.byId.get("timeline-view").dataset.halo, "none");
    assert.equal(harness.byId.get("beast-glow-slot").children.length, 0);
    assert.equal(soundPlays, 1);
    assert.equal(dispatchedNotes.length, 1);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js prioritizes furthest active running stage for banner and auto-expand and avoids Queued badge when earlier stage is done", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-focus-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    const catalogJs = await (await fetch(`${srv.url}catalog.js`)).text();
    let currentSnap = makeFakeSnapshot("etag-focus-1");
    currentSnap.stages = [
      {
        id: "plan",
        number: 1,
        label: "Investigate & Plan",
        status: "done",
        railState: "running",
        summary: "Investigate root cause or draft a plan before editing code.",
        collapsedSummary: "Plan completed · 1 subagent",
        detail: "Plan approved and execution started.",
        artifacts: [],
        commands: [],
        autoSubCommands: [],
        moreCommands: [],
      },
      {
        id: "build",
        number: 2,
        label: "Build & Prove",
        status: "active",
        railState: "running",
        summary: "Implement, clean the diff, and prove it works.",
        collapsedSummary: "Running build, cleanup, and verification.",
        detail: "Edits recorded. Run verification on HEAD.",
        artifacts: [],
        commands: [],
        autoSubCommands: [],
        moreCommands: [],
      },
      currentSnap.stages[2],
      currentSnap.stages[3],
    ];
    currentSnap.activity.liveStageIds = ["plan", "build"];
    currentSnap.activity.liveAgentsByStage = { plan: 1, build: 1 };

    const harness = createAppJsTestHarness({
      appJs,
      catalogJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
    });

    await harness.advanceBy(100);

    const banner = harness.byId.get("status-banner");
    assert.match(banner.textContent, /Build & Prove/);
    assert.doesNotMatch(banner.textContent, /Investigate & Plan/);

    const timelineEl = harness.byId.get("timeline");
    const planStep = timelineEl.findByTestId("timeline-step-plan");
    const buildStep = timelineEl.findByTestId("timeline-step-build");
    const findFirstByClass = (node, cls) => {
      if (!node) return null;
      if (String(node.className || "").split(/\s+/).includes(cls)) return node;
      for (const ch of node.children || []) {
        const hit = findFirstByClass(ch, cls);
        if (hit) return hit;
      }
      return null;
    };
    assert.equal(findFirstByClass(planStep, "step-btn")?.getAttribute("aria-expanded"), "false");
    assert.equal(findFirstByClass(buildStep, "step-btn")?.getAttribute("aria-expanded"), "true");

    currentSnap = {
      ...makeFakeSnapshot("etag-focus-2"),
      stages: [
        {
          ...currentSnap.stages[0],
          status: "done",
          railState: "running",
        },
        {
          id: "build",
          number: 2,
          label: "Build & Prove",
          status: "active",
          railState: "queued",
          summary: "Implement, clean the diff, and prove it works.",
          collapsedSummary: "Edits & clean done · Still needed: verify on HEAD.",
          detail: "Edits are cleaned. Still needed: run tests, lint, or live verification on HEAD.",
          subChecks: [
            { id: "edits", label: "edits", status: "done" },
            { id: "clean", label: "clean", status: "done" },
            { id: "verify", label: "verify", status: "pending" },
          ],
          artifacts: [],
          commands: [],
          autoSubCommands: [],
          moreCommands: [],
        },
        currentSnap.stages[2],
        currentSnap.stages[3],
      ],
      activity: {
        ...currentSnap.activity,
        liveStageIds: ["plan"],
        liveAgentsByStage: { plan: 1, build: 0 },
      },
    };
    await harness.advanceBy(2000);

    const buildStep2 = harness.byId.get("timeline").findByTestId("timeline-step-build");
    const buildBadge = findFirstByClass(buildStep2, "status-text");
    assert.equal(buildBadge?.textContent, "Verify left");

    currentSnap = {
      ...makeFakeSnapshot("etag-focus-3"),
      trust: { scopeKind: "enrolled_repo", enrolled: true, beastOn: true, categories: [] },
      stages: [
        {
          ...currentSnap.stages[0],
          status: "done",
          railState: "running",
        },
        {
          id: "build",
          number: 2,
          label: "Build & Prove",
          status: "active",
          railState: "running",
          summary: "Implement, clean the diff, and prove it works.",
          collapsedSummary: "Running build, cleanup, and verification.",
          detail: "Edits recorded. Run verification on HEAD.",
          artifacts: [],
          commands: [],
          autoSubCommands: [],
          moreCommands: [],
        },
        currentSnap.stages[2],
        currentSnap.stages[3],
      ],
      activity: {
        ...currentSnap.activity,
        liveStageIds: ["plan", "build"],
        liveAgentsByStage: { plan: 1, build: 1 },
      },
    };
    await harness.advanceBy(2000);

    const autopilotBanner = harness.byId.get("status-banner");
    assert.equal(autopilotBanner.dataset.testid, "beast-autopilot-card");
    assert.match(autopilotBanner.textContent, /Build & Prove/);
    assert.doesNotMatch(autopilotBanner.textContent, /Investigate & Plan/);
    const progBar = findFirstByClass(autopilotBanner, "beast-prog-bar");
    assert.match(progBar?.getAttribute("aria-label") || "", /^Step 2 of 4 running/);
    const reviewStep3 = harness.byId.get("timeline").findByTestId("timeline-step-review");
    assert.match(findFirstByClass(reviewStep3, "beast-stage-pill")?.textContent || "", /Auto · next/);
    harness.byId.get("focus-strip").findByTestId("open-delegate-guide").click();
    const guidePill = findFirstByClass(harness.byId.get("delegate-view"), "delegate-status-pill");
    assert.equal(guidePill?.textContent, "Build & Prove running");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js renders Single Fix risk card with copyable prompt tray, progressive disclosures, and zero raw signal dump", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-single-fix-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  const copiedTexts = [];
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    let currentSnap = {
      ...makeFakeSnapshot("etag-sf-1"),
      freshness: "fresh",
      riskTier: 3,
      fullHeadSha: "0123456789abcdef0123456789abcdef01234567",
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn: true,
        chainValid: true,
        frozen: false,
        activeCategory: "core",
        activeCatState: { id: "core", level: 0, score: 0, ceiling: 2 },
        categories: [],
        riskAssessment: {
          tier: 3,
          score: 0.9,
          residual: "blocked",
          signals: [
            { id: "touches_governance", weight: 0.55, evidence: ".agents/skills/verify-astack/features/lifecycle-hooks.md" },
            { id: "public_surface_changed", weight: 0.3, evidence: "scripts/mcp/tools.mjs, skills/beast-mode/SKILL.md" },
            { id: "large_diff", weight: 0.22, evidence: "797 changed lines exceeds threshold 400" },
            { id: "new_path", weight: 0.12, evidence: "skills/auto-mode/SKILL.md" },
            {
              id: "scope_drift",
              weight: 0.55,
              evidence: "outside intent scope: .agents/skills/verify-astack/features/lifecycle-hooks.md, .agents/skills/verify-astack/features/workflow-clis.md, .agents/skills/verify-astack/verify-earned-trust-formal/SKILL.md, .agents/skills/verify-astack/verify-earned-trust-formal/scripts/verify-trust.ts",
            },
          ],
          satisfied: [],
          rollback: { kind: "checkout", plan: "git checkout -- sidecars/astack_timeline/app.js" },
        },
        riskPresentation: {
          mode: "defect_blocked",
          tone: "err",
          scorePct: 90,
          headerBadge: null,
          headline: "Action needed · Risk 90%",
          nextHint: "Fix the flagged issue above and re-run verification on HEAD.",
          counts: { blockers: 1, gates: 1, notes: 3 },
          secondaryCounts: { blockers: 0, gates: 1, notes: 3 },
          primaryFix: {
            id: "scope_drift",
            kind: "blocker",
            title: "4 files edited outside declared scope",
            files: [
              ".agents/skills/verify-astack/features/lifecycle-hooks.md",
              ".agents/skills/verify-astack/features/workflow-clis.md",
              ".agents/skills/verify-astack/verify-earned-trust-formal/SKILL.md",
              ".agents/skills/verify-astack/verify-earned-trust-formal/scripts/verify-trust.ts",
            ],
            command: "/astack-mode",
            summary: "Amend the Intent Card to cover the 4 verify-astack files, or revert them, then re-run /pre-pr.",
            prompt: "/astack-mode amend the Intent Card to cover .agents/skills/verify-astack/features/lifecycle-hooks.md, or revert, then re-run /pre-pr",
          },
          secondaryItems: [
            { id: "touches_governance", kind: "gate", title: "Governance files changed (1 file)", command: "/pre-pr", prompt: "/pre-pr review governance" },
            { id: "public_surface_changed", kind: "note", title: "Public surface changed (2 files)", command: "/blast-radius", prompt: "/blast-radius check callers" },
            { id: "large_diff", kind: "note", title: "Large diff (797 lines, limit 400)", command: "/deslop", prompt: "/deslop trim diff" },
            { id: "new_path", kind: "note", title: "1 new path added", command: "/pre-pr", prompt: "/pre-pr verify new path" },
          ],
          rollbackCommand: "git checkout -- sidecars/astack_timeline/app.js",
        },
      },
      stages: [
        { id: "plan", number: 1, label: "Investigate & Plan", status: "done", railState: "done", summary: "Plan", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "done", railState: "done", summary: "Build", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "active", railState: "running", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
    };

    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => currentSnap,
      }),
      extraGlobals: {
        navigator: {
          platform: "Win32",
          userAgent: "node",
          clipboard: {
            writeText: async (text) => {
              copiedTexts.push(text);
            },
          },
        },
      },
    });

    await harness.advanceBy(100);
    const reviewStep = harness.byId.get("timeline").findByTestId("timeline-step-review");
    const riskCard = reviewStep.findByTestId("timeline-risk-card");
    assert.ok(riskCard);
    assert.equal(riskCard.findByTestId("risk-card-issue-title")?.textContent, "4 files edited outside declared scope");
    assert.equal(riskCard.findByTestId("risk-card-command")?.textContent, "/astack-mode");
    assert.doesNotMatch(riskCard.textContent, /touches_governance:|scope_drift:|Record PR outcome|\(55%\)/);
    assert.equal(riskCard.findByTestId("risk-card-files-list"), null);
    assert.equal(riskCard.findByTestId("risk-card-secondary"), null);
    assert.equal(riskCard.findByTestId("risk-card-rollback")?.open, undefined);

    await riskCard.findByTestId("risk-card-copy-prompt").click();
    assert.equal(
      copiedTexts[0],
      "/astack-mode amend the Intent Card to cover .agents/skills/verify-astack/features/lifecycle-hooks.md, or revert, then re-run /pre-pr",
    );

    riskCard.findByTestId("risk-card-files-toggle").click();
    const filesAfterOpen = harness.byId.get("timeline").findByTestId("risk-card-files-list");
    assert.ok(filesAfterOpen);
    assert.match(filesAfterOpen.textContent, /verify-trust\.ts/);

    currentSnap = { ...currentSnap, etag: "etag-sf-2" };
    await harness.advanceBy(2000);
    assert.ok(harness.byId.get("timeline").findByTestId("risk-card-files-list"), "Files disclosure should remain open across polls");

    harness.byId.get("timeline").findByTestId("risk-card-more-toggle").click();
    const secDrawer = harness.byId.get("timeline").findByTestId("risk-card-secondary");
    assert.ok(secDrawer);
    assert.match(secDrawer.textContent, /Governance files changed/);
    assert.match(secDrawer.textContent, /\/pre-pr/);
    assert.match(secDrawer.textContent, /\/blast-radius/);
    assert.match(secDrawer.textContent, /\/deslop/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("app.js opens subagent conversation on click without interfering with /btw or non-ready subagents", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-subopen-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  try {
    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    const conv0 = "aaaa1111-2222-3333-4444-555555555555";
    const conv1 = "bbbb1111-2222-3333-4444-555555555555";
    const convPlan = "cccc1111-2222-3333-4444-555555555555";

    const makeSubagentSnap = () => {
      const snap = makeFakeSnapshot("etag-subopen");
      snap.trust.beastOn = true;
      snap.stages[0].status = "done";
      snap.stages[0].railState = "done";
      snap.stages[1].status = "active";
      snap.stages[1].railState = "running";
      snap.activity.agentsWorkingCount = 2;
      snap.activity.agentsTotalCount = 4;
      snap.activity.runningSubagentsCount = 2;
      snap.activity.totalSubagentsCount = 4;
      snap.activity.doneSubagentsCount = 1;
      snap.activity.subagents = [
        {
          id: "sa-0",
          type: "self",
          role: "Adversarial Design Critic Round 3",
          task: "Reading dossier.mjs",
          workspace: "branch",
          stageId: "build",
          childConvId: conv0,
          startedAt: "2026-12-01T20:00:00Z",
          completedAt: null,
          status: "running",
        },
        {
          id: "sa-1",
          type: "security-auditor",
          role: "Independent Security Auditor Round 2",
          task: "Round 2 independent security audit complete",
          workspace: null,
          stageId: "build",
          childConvId: conv1,
          startedAt: "2026-12-01T19:50:00Z",
          completedAt: "2026-12-01T19:54:03Z",
          status: "done",
        },
        {
          id: "sa-2",
          type: "research",
          role: "Pending Helper",
          task: "Queued before spawn",
          workspace: null,
          stageId: "build",
          childConvId: null,
          startedAt: "2026-12-01T20:01:00Z",
          completedAt: "2026-12-01T20:01:02Z",
          status: "failed",
        },
        {
          id: "sa-plan-0",
          type: "research",
          role: "Plan Explorer",
          task: "Mapping subagent UI",
          workspace: null,
          stageId: "plan",
          childConvId: convPlan,
          startedAt: "2026-12-01T19:45:00Z",
          completedAt: null,
          status: "running",
        },
      ];
      return snap;
    };

    const findByClass = (rootNode, cls) => {
      const out = [];
      const walk = (node) => {
        if (typeof node.className === "string" && node.className.split(/\s+/).includes(cls)) {
          out.push(node);
        }
        for (const ch of node.children || []) walk(ch);
      };
      walk(rootNode);
      return out;
    };

    const openedConvs = [];
    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => makeSubagentSnap(),
      }),
      sidecarUi: {
        toggleConversation: async (id) => {
          openedConvs.push(id);
        },
      },
    });
    await harness.advanceBy(100);

    const timelineEl = harness.byId.get("timeline");
    const row0 = timelineEl.findByTestId("subagent-row-sa-0");
    const row1 = timelineEl.findByTestId("subagent-row-sa-1");
    const row2 = timelineEl.findByTestId("subagent-row-sa-2");
    assert.ok(row0?.classList.contains("is-clickable"));
    assert.ok(row1?.classList.contains("is-clickable"));
    assert.ok(row2 && !row2.classList.contains("is-clickable"), "Subagent without childConvId must stay non-clickable");
    assert.equal(timelineEl.findByTestId("subagent-open-sa-2"), null);

    await timelineEl.findByTestId("subagent-open-sa-0").click();
    await timelineEl.findByTestId("subagent-open-sa-1").click();
    assert.deepEqual(openedConvs, [conv0, conv1]);

    const askBtns = findByClass(row0, "row-ask-btn");
    assert.equal(askBtns.length, 1);
    askBtns[0].click();
    assert.equal(harness.byId.get("astk-btw").value, "What is Adversarial Design Critic Round 3 finding?");
    assert.deepEqual(openedConvs, [conv0, conv1], "Clicking /btw button must not open subagent conversation");

    const planStep = timelineEl.findByTestId("timeline-step-plan");
    const planStepBtns = findByClass(planStep, "step-btn");
    assert.equal(planStepBtns.length, 1);
    planStepBtns[0].click();
    const beastAgentBtn = timelineEl.findByTestId("stage-agent-open-plan");
    assert.ok(beastAgentBtn, "Beast Mode live agent row with childConvId must be clickable");
    await beastAgentBtn.click();
    assert.deepEqual(openedConvs, [conv0, conv1, convPlan]);

    const copiedNoUi = [];
    const fallbackHarness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => makeSubagentSnap(),
      }),
      extraGlobals: {
        navigator: {
          platform: "Win32",
          userAgent: "node",
          clipboard: {
            writeText: async (text) => {
              copiedNoUi.push(text);
            },
          },
        },
      },
    });
    await fallbackHarness.advanceBy(100);
    fallbackHarness.byId.get("timeline").findByTestId("subagent-open-sa-0").click();
    await fallbackHarness.advanceBy(0);
    assert.deepEqual(copiedNoUi, [`conversation://${conv0}`]);
    assert.match(fallbackHarness.byId.get("toast").textContent, /Copied Adversarial Design Critic Round 3 link/);

    const copiedReject = [];
    const rejectHarness = createAppJsTestHarness({
      appJs,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => makeSubagentSnap(),
      }),
      sidecarUi: {
        toggleConversation: async () => {
          throw new Error("Host unavailable");
        },
      },
      extraGlobals: {
        navigator: {
          platform: "Win32",
          userAgent: "node",
          clipboard: {
            writeText: async (text) => {
              copiedReject.push(text);
            },
          },
        },
      },
    });
    await rejectHarness.advanceBy(100);
    rejectHarness.byId.get("timeline").findByTestId("subagent-open-sa-1").click();
    await rejectHarness.advanceBy(0);
    assert.deepEqual(copiedReject, [`conversation://${conv1}`]);
    assert.match(rejectHarness.byId.get("toast").textContent, /Copied Independent Security Auditor Round 2 link/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Timeline sidecar isolates Auto/Manual mode per conversationId, rejects missing conversationId on beastOn, and resets beast UI on chat switch", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-conv-iso-"));
  const brainDir = path.join(root, "brain");
  const dataDir = path.join(root, "plugin_data");
  const enrolledRepo = path.join(root, "enrolled");
  const convA = "11111111-1111-4111-8111-111111111111";
  const convB = "22222222-2222-4222-8222-222222222222";
  fs.mkdirSync(enrolledRepo, { recursive: true });
  execFileSync("git", ["init", "-b", "main"], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "T"], { cwd: enrolledRepo, stdio: "ignore" });
  writeText(
    path.join(enrolledRepo, ".agents", "risk-policy.json"),
    JSON.stringify({ schemaVersion: 1, autonomy: { defaultCeiling: 2, ceilings: { ui: 3 } } }, null, 2),
  );
  execFileSync("git", ["add", "."], { cwd: enrolledRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "enroll"], { cwd: enrolledRepo, stdio: "ignore" });
  for (const cid of [convA, convB]) {
    writeText(
      path.join(brainDir, cid, ".system_generated", "logs", "transcript.jsonl"),
      JSON.stringify({ step_index: 0, type: "USER_INPUT", created_at: "2026-11-21T11:00:00Z", content: "hello" }) + "\n",
    );
  }

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: enrolledRepo,
    conversationId: "",
    token: "iso-tok",
    dataDir,
    port: 0,
    enableGhLookup: false,
  });

  try {
    const authHeaders = { "Content-Type": "application/json", "X-Sidecar-Token": "iso-tok" };

    const missingConvRes = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ beastOn: true }),
    });
    assert.equal(missingConvRes.status, 400);
    assert.match((await missingConvRes.json()).error, /conversationId/i);

    const toggleA = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ conversationId: convA, beastOn: true }),
    });
    assert.equal(toggleA.status, 200);
    assert.equal((await toggleA.json()).trust.beastOn, true);

    const promoA = await fetch(`${srv.url}api/trust/settings`, {
      method: "POST",
      headers: authHeaders,
      body: JSON.stringify({ conversationId: convA, promotionMode: "auto" }),
    });
    assert.equal(promoA.status, 200);

    const snapA = await (await fetch(`${srv.url}api/timeline?conversationId=${convA}`, { headers: authHeaders })).json();
    const snapB = await (await fetch(`${srv.url}api/timeline?conversationId=${convB}`, { headers: authHeaders })).json();
    assert.equal(snapA.trust.beastOn, true);
    assert.equal(snapB.trust.beastOn, false, "Untouched conversation must stay Manual");
    assert.equal(snapA.trust.promotionMode, "auto");
    assert.equal(snapB.trust.promotionMode, "auto", "Repo-level promotionMode remains shared per repo");

    let activeConv = convA;
    let activeBeast = true;
    const makeDomSnap = (cid, beastOn, etag) => ({
      ...makeFakeSnapshot(etag),
      conversationId: cid,
      stages: [
        { id: "plan", number: 1, label: "Plan", status: "active", railState: "running", summary: "Plan", collapsedSummary: "Drafting plan.", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "build", number: 2, label: "Build & Prove", status: "pending", railState: "queued", summary: "Build", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "review", number: 3, label: "Pre-PR Check", status: "pending", railState: "suggested", summary: "Review", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
        { id: "ship", number: 4, label: "Ship", status: "pending", railState: "pending", summary: "Ship", artifacts: [], commands: [], autoSubCommands: [], moreCommands: [] },
      ],
      activity: {
        liveStageIds: ["plan"],
        liveAgentsByStage: { plan: 1 },
        agentsWorkingCount: 1,
        agentsTotalCount: 1,
        subagents: [],
        schedules: [],
        automations: [],
        backgroundJobs: { count: 0, runningCount: 0, items: [] },
        prs: { totalCount: 0, openCount: 0, mergedCount: 0, closedCount: 0, items: [] },
      },
      trust: {
        scopeKind: "enrolled_repo",
        enrolled: true,
        beastOn,
        promotionMode: "manual",
        promotionLockedByPolicy: false,
        chainValid: true,
        frozen: false,
        totalOutcomes: 0,
        activeCategory: "ui",
        activeCatState: { id: "ui", level: 1, ceiling: 2, maxCeiling: 3, score: 0.7, brier: 0.05 },
        categories: [{ id: "ui", level: 1, ceiling: 2, maxCeiling: 3, score: 0.7, brier: 0.05, clean: 0, edited: 0, reverted: 0 }],
      },
    });

    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    const harness = createAppJsTestHarness({
      appJs,
      fetchImpl: async (url) => {
        if (url === "/api/timeline") {
          return {
            ok: true,
            status: 200,
            json: async () => makeDomSnap(activeConv, activeBeast, `${activeConv}-${activeBeast}`),
          };
        }
        throw new Error(`Unexpected endpoint: ${url}`);
      },
    });

    await harness.advanceBy(100);
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), true);
    harness.byId.get("meta-row").findByTestId("timeline-beast-toggle").click();
    assert.equal(harness.byId.get("beast-drawer").classList.contains("hidden"), false);

    activeConv = convB;
    activeBeast = false;
    await harness.advanceBy(2000);
    assert.equal(harness.byId.get("beast-drawer").classList.contains("hidden"), true, "Switching conversation must close beast drawer");
    assert.equal(harness.byId.get("timeline-view").classList.contains("is-beast"), false);

    activeConv = "33333333-3333-4333-8333-333333333333";
    activeBeast = true;
    await harness.advanceBy(2000);
    const glow = harness.byId.get("beast-glow-slot").findByTestId("beast-glow-frame");
    assert.ok(glow);
    assert.equal(glow.classList.contains("is-igniting"), false, "Switching into an already-Auto conversation must not replay ignition");
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("GET /api/timeline exposes Visual Captures variants and /api/artifact serves each image variant", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-visual-variants-"));
  const brainDir = path.join(root, "brain");
  const gitRepo = path.join(root, "repo");
  const convId = "77777777-8888-9999-aaaa-bbbbbbbbbbbb";
  fs.mkdirSync(gitRepo, { recursive: true });
  fs.mkdirSync(path.join(brainDir, convId), { recursive: true });
  execFileSync("git", ["init", "-b", "main"], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "T"], { cwd: gitRepo, stdio: "ignore" });
  writeText(path.join(gitRepo, "index.js"), "export const x = 1;\n");
  execFileSync("git", ["add", "."], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init"], { cwd: gitRepo, stdio: "ignore" });

  writeText(
    path.join(brainDir, convId, "walkthrough.md"),
    "![Dark](review_mcp_dossier_dark.png)\n![Light](review_mcp_dossier_light.png)\n",
  );
  const pngStub = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  );
  fs.writeFileSync(path.join(brainDir, convId, "review_mcp_dossier_dark.png"), pngStub);
  fs.writeFileSync(path.join(brainDir, convId, "review_mcp_dossier_light.png"), pngStub);

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: gitRepo,
    conversationId: convId,
    token: "vis-tok",
    port: 0,
  });
  try {
    const headers = { "X-Sidecar-Token": "vis-tok" };
    const tl = await (await fetch(`${srv.url}api/timeline?conversationId=${convId}`, { headers })).json();
    const buildArts = tl.stages[1].artifacts;
    const visual = buildArts.find((a) => a.id === "extra-visual-captures");
    assert.ok(visual);
    assert.equal(visual.label, "MCP Dossier");
    assert.equal(visual.badge, "2 views");
    assert.deepEqual(
      visual.variants.map((v) => v.variantLabel),
      ["Dark", "Light"],
    );

    for (const v of visual.variants) {
      const res = await fetch(`${srv.url}api/artifact?conversationId=${convId}&name=${encodeURIComponent(v.name)}&raw=1`, { headers });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get("content-type"), "image/png");
      const bytes = Buffer.from(await res.arrayBuffer());
      assert.equal(bytes.length, pngStub.length);
    }

    const appJsText = await (await fetch(`${srv.url}app.js`)).text();
    assert.match(appJsText, /artifact-variant-bar/);
    assert.match(appJsText, /artifact-open-in-editor/);
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Trust: Off drawer adapts copy and action pills by enrollment reason and hides /setup-astack when risk-policy already exists", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-trust-off-drawer-"));
  const brainDir = path.join(root, "brain");
  fs.mkdirSync(brainDir, { recursive: true });
  const srv = await createTimelineServer({ brainDir, port: 0 });
  const convId = "88888888-1111-4111-8111-111111111111";
  try {
    let activeEnrollment = {
      reason: "missing_policy",
      baseRef: "origin/main",
      localBaseRef: "main",
      currentBranch: "main",
      workingTreePresent: false,
      workingTreeError: null,
      baseError: null,
      hint: "Auto Mode is enabled per repository. Run /setup-astack to scaffold .agents/risk-policy.json, then commit it on origin/main to enroll.",
    };
    let seq = 0;
    const makeSnap = () => ({
      conversationId: convId,
      hasConversation: true,
      workspace: root,
      workspaceName: "demo",
      branch: activeEnrollment.currentBranch,
      headSha: "1234567",
      etag: `trust-off-${++seq}`,
      setup: { status: "ready", summary: "ok", detail: "ok", commands: [{ command: "/setup-astack", state: "done" }] },
      trust: {
        scopeKind: "git_unregistered",
        baseRef: activeEnrollment.baseRef,
        enrolled: false,
        beastOn: false,
        enrollment: activeEnrollment,
        categories: [],
      },
      stages: [],
      activity: { prs: { items: [], totalCount: 0 } },
    });

    const appJs = await (await fetch(`${srv.url}app.js`)).text();
    const harness = createAppJsTestHarness({
      appJs,
      conversationId: convId,
      fetchImpl: async (url) => {
        if (url === "/api/timeline") {
          return { ok: true, status: 200, json: async () => makeSnap() };
        }
        throw new Error(`Unexpected endpoint: ${url}`);
      },
    });

    await harness.advanceBy(100);
    harness.byId.get("meta-row").findByTestId("timeline-trust-off").click();
    const drawer = harness.byId.get("beast-drawer");
    assert.equal(drawer.classList.contains("hidden"), false);
    assert.equal(drawer.dataset.enrollmentReason, "missing_policy");
    const collectTexts = (node) => [
      node._text || "",
      ...(node.children || []).flatMap(collectTexts),
    ].filter(Boolean);
    assert.ok(collectTexts(drawer).includes("/setup-astack"));

    activeEnrollment = {
      reason: "uncommitted_policy",
      baseRef: "origin/main",
      localBaseRef: "main",
      currentBranch: "feat/setup",
      workingTreePresent: true,
      workingTreeError: null,
      baseError: null,
      hint: ".agents/risk-policy.json exists locally (uncommitted) on feat/setup, not on origin/main. Commit and merge/push it to main to enroll.",
    };
    await harness.advanceBy(2000);
    assert.equal(drawer.dataset.enrollmentReason, "uncommitted_policy");
    const uncommittedTexts = collectTexts(drawer);
    assert.equal(uncommittedTexts.includes("/setup-astack"), false);
    assert.ok(uncommittedTexts.includes("Copy enrollment prompt"));
    assert.ok(uncommittedTexts.some((t) => t.includes("exists locally (uncommitted) on feat/setup")));

    activeEnrollment = {
      reason: "pending_remote_sync",
      baseRef: "origin/main",
      localBaseRef: "main",
      currentBranch: "main",
      workingTreePresent: true,
      workingTreeError: null,
      baseError: null,
      hint: ".agents/risk-policy.json is committed on local main, but origin/main does not have it yet. Push (`git push origin main`) or run `git fetch origin` to enroll.",
    };
    await harness.advanceBy(2000);
    assert.equal(drawer.dataset.enrollmentReason, "pending_remote_sync");
    const syncTexts = collectTexts(drawer);
    assert.equal(syncTexts.includes("/setup-astack"), false);
    assert.ok(syncTexts.includes("git push origin main"));
    assert.ok(syncTexts.includes("git fetch origin"));
  } finally {
    await srv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("Timeline sidecar embeds AStack Workbench cleanly inside AStack while keeping sidecar.json single-view observe-only", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-tl-workbench-"));
  const brainDir = path.join(root, "brain");
  const gitRepo = path.join(root, "git-repo");
  const convId = "77777777-8888-9999-aaaa-bbbbbbbbbbbb";

  fs.mkdirSync(gitRepo, { recursive: true });
  fs.mkdirSync(path.join(brainDir, convId), { recursive: true });
  execFileSync("git", ["init", "-b", "main"], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["config", "user.name", "T"], { cwd: gitRepo, stdio: "ignore" });
  writeText(path.join(gitRepo, "index.js"), "export const ok = true;\n");
  execFileSync("git", ["add", "."], { cwd: gitRepo, stdio: "ignore" });
  execFileSync("git", ["commit", "-m", "init"], { cwd: gitRepo, stdio: "ignore" });

  const srv = await createTimelineServer({
    brainDir,
    workspaceDir: gitRepo,
    token: "wb-tok",
    port: 0,
  });
  const emptySrv = await createTimelineServer({
    brainDir,
    workspaceDir: "",
    workspaceFetcher: () => "",
    token: "wb-empty-tok",
    port: 0,
  });

  try {
    const sidecarManifest = JSON.parse(fs.readFileSync(path.join(__dirname, "sidecar.json"), "utf8"));
    assert.equal(sidecarManifest.agent_permissions?.allows_user_interactions, false);
    assert.equal(sidecarManifest.ui_config?.views?.length, 1);
    assert.equal(sidecarManifest.ui_config?.views?.[0]?.title, "AStack");

    const htmlRes = await fetch(`${srv.url}`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /id="workbench-view"/);
    assert.match(html, /<script src="\/workbench-embed\.js"><\/script>/);

    const embedRes = await fetch(`${srv.url}workbench-embed.js`);
    assert.equal(embedRes.status, 200);
    const embedCode = await embedRes.text();
    assert.match(embedCode, /AStackWorkbench/);
    assert.match(embedCode, /:host/);
    assert.match(embedCode, /:host-context\(:root\[data-theme="dark"\]\)/);

    const cssText = await (await fetch(`${srv.url}styles.css`)).text();
    const pausedBlock = cssText.match(/\.panel-view\.is-paused\s+\.beast-bloom[\s\S]*?\n\}/);
    assert.ok(pausedBlock && /animation-play-state:\s*paused\s*!important/.test(pausedBlock[0]));
    assert.doesNotMatch(pausedBlock[0], /\.workbench-shadow-host/);
    assert.match(cssText, /\.workbench-shadow-host\s*\{\s*display:\s*block;/);

    const sidecarAppJs = await (await fetch(`${srv.url}app.js`)).text();
    assert.match(sidecarAppJs, /open-workbench-view/);
    assert.match(sidecarAppJs, /AStackWorkbench\?\.render|AStackWorkbench\.render/);
    assert.match(sidecarAppJs, /ensureWorkbenchHost/);
    assert.match(sidecarAppJs, /state\.workbench\.data\s*=\s*null/);
    assert.match(sidecarAppJs, /readOnly:\s*true/);
    assert.match(sidecarAppJs, /openWorkspaceFile\(uri,\s*label\s*\?/);

    const doctorSrc = fs.readFileSync(path.resolve(__dirname, "../../scripts/mcp/src/views/doctor.js"), "utf8");
    assert.match(doctorSrc, /actions\?\.mode\s*!==\s*"sidecar"/);
    assert.match(doctorSrc, /res\?\.isError/);

    const unauth = await fetch(`${srv.url}api/workbench?conversationId=${convId}`);
    assert.equal(unauth.status, 401);

    const wbRes = await fetch(`${srv.url}api/workbench?conversationId=${convId}`, {
      headers: { "x-sidecar-token": "wb-tok" },
    });
    assert.equal(wbRes.status, 200);
    const wbBody = await wbRes.json();
    assert.equal(wbBody.ok, true);
    assert.ok(wbBody.dossier);
    assert.ok(wbBody.audit);
    assert.ok(wbBody.doctor);
    assert.ok(wbBody.trustStatus);
    assert.ok(wbBody.commands);

    const emptyRes = await fetch(`${emptySrv.url}api/workbench?conversationId=${convId}`, {
      headers: { "x-sidecar-token": "wb-empty-tok" },
    });
    assert.equal(emptyRes.status, 200);
    const emptyBody = await emptyRes.json();
    assert.equal(emptyBody.ok, false);
    assert.equal(emptyBody.reason, "no_workspace");

    const routes = [];
    class MockResponse {
      constructor(body, opts = {}) {
        this.body = body;
        this.status = opts.status || 200;
        this.contentType = opts.contentType || "text/plain";
      }
    }
    class MockSidecarApp {
      constructor() { this.config = { conversationId: convId }; }
      page() {}
      api(routePath, handler, method) { routes.push({ routePath, handler, method }); }
      async run() {}
    }
    await startTimelineSidecar({
      brainDir,
      workspaceDir: gitRepo,
      sdk: { SidecarApp: MockSidecarApp, Response: MockResponse },
    });
    const wbRoute = routes.find((r) => r.routePath === "/api/workbench");
    assert.equal(wbRoute?.method, "POST");
    const sdkWb = JSON.parse((await wbRoute.handler({ tab: "commands" })).body);
    assert.equal(sdkWb.ok, true);
    assert.equal(sdkWb.tab, "commands");
    assert.ok(sdkWb.commands);
  } finally {
    await srv.close();
    await emptySrv.close();
    fs.rmSync(root, { recursive: true, force: true });
  }
});
