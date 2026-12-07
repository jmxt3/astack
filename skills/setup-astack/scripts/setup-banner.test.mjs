import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  ASTACK_ASCII_LOGO,
  formatDoctorReport,
  formatSetupBanner,
  inspectWorkspace,
  runWorkspaceDoctor,
} from "./setup-banner.mjs";
import { scaffoldRepoPolicies } from "./init-repo-policy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const bannerScript = path.join(here, "setup-banner.mjs");
const initPolicyScript = path.join(here, "init-repo-policy.mjs");

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

test("inspectWorkspace and formatSetupBanner render defaults for a clean workspace", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-setup-clean-"));
  try {
    const workspaceDir = path.join(tmp, "demo-app");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(workspaceDir, { recursive: true });
    fs.mkdirSync(homeDir, { recursive: true });
    writeFile(
      path.join(pluginRoot, "hooks.json"),
      JSON.stringify({
        "astack-irreversible-guard": { enabled: false },
        "astack-verify-reminder": { enabled: false },
      }),
    );

    const status = inspectWorkspace({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(status.workspace, "demo-app");
    assert.deepEqual(status.verifySkills, []);
    assert.deepEqual(status.formalSkills, []);
    assert.deepEqual(status.tlaFiles, []);
    assert.deepEqual(status.hooks, { enabled: 0, total: 2 });
    assert.deepEqual(status.modelRules, []);

    const rendered = formatSetupBanner(status);
    assert.ok(rendered.includes(ASTACK_ASCII_LOGO));
    assert.match(rendered, /> \/setup-astack initiated · workspace: demo-app/);
    assert.match(rendered, /verify skills : none/);
    assert.match(rendered, /formal verify : none/);
    assert.match(rendered, /safety hooks  : opt-in \(0\/2 enabled; passive 0\/0, blocking 0\/2\)/);
    assert.match(rendered, /repo policies : defaults \(unconfigured\)/);
    assert.match(rendered, /model routing : native UI \/ Orchestrator \(zero-config\)/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("inspectWorkspace and formatSetupBanner report existing verification skills, TLA+ specs, hooks, and model overrides", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-setup-populated-"));
  try {
    const workspaceDir = path.join(tmp, "my-service");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(homeDir, { recursive: true });

    writeFile(path.join(workspaceDir, ".agents", "skills", "verify-web", "SKILL.md"), "---\nname: verify-web\ndescription: web\n---\n");
    writeFile(path.join(workspaceDir, ".agents", "skills", "verify-auth-formal", "SKILL.md"), "---\nname: verify-auth-formal\ndescription: formal\n---\n");
    writeFile(path.join(workspaceDir, "specs", "Auth.tla"), "---- MODULE Auth ----\n====\n");
    writeFile(path.join(workspaceDir, ".agents", "rules", "astack-models.md"), "---\ntrigger: model_decision\n---\n");
    writeFile(
      path.join(pluginRoot, "hooks.json"),
      JSON.stringify({
        "astack-irreversible-guard": { enabled: true },
        "astack-verify-reminder": { enabled: false },
      }),
    );

    const status = inspectWorkspace({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.deepEqual(status.verifySkills, ["verify-web"]);
    assert.deepEqual(status.formalSkills, ["verify-auth-formal"]);
    assert.deepEqual(status.tlaFiles, ["specs/Auth.tla"]);
    assert.deepEqual(status.hooks, { enabled: 1, total: 2 });
    assert.deepEqual(status.modelRules, [".agents/rules/astack-models.md"]);

    const rendered = formatSetupBanner(status);
    assert.match(rendered, /verify skills : verify-web/);
    assert.match(rendered, /formal verify : verify-auth-formal, 1 \.tla spec\(s\)/);
    assert.match(rendered, /safety hooks  : opt-in \(1\/2 enabled; passive 0\/0, blocking 1\/2\)/);
    assert.match(rendered, /model routing : custom override \(\.agents\/rules\/astack-models\.md\)/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("setup-banner CLI prints ASCII banner and JSON status for --cwd", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-setup-cli-"));
  try {
    const workspaceDir = path.join(tmp, "cli-target");
    const homeDir = path.join(tmp, "home");
    fs.mkdirSync(homeDir, { recursive: true });
    writeFile(path.join(workspaceDir, ".agents", "skills", "verify-api", "SKILL.md"), "---\nname: verify-api\ndescription: api\n---\n");
    writeFile(path.join(workspaceDir, "Protocol.tla"), "---- MODULE Protocol ----\n====\n");

    const env = { ...process.env, HOME: homeDir, USERPROFILE: homeDir };
    const textOut = execFileSync(process.execPath, [bannerScript, "--cwd", workspaceDir], {
      encoding: "utf8",
      env,
    });
    assert.ok(textOut.includes(ASTACK_ASCII_LOGO));
    assert.match(textOut, /> \/setup-astack initiated · workspace: cli-target/);
    assert.match(textOut, /verify skills : verify-api/);
    assert.match(textOut, /formal verify : 1 \.tla spec\(s\)/);

    const jsonOut = execFileSync(process.execPath, [bannerScript, "--cwd", workspaceDir, "--json"], {
      encoding: "utf8",
      env,
    });
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed.workspace, "cli-target");
    assert.deepEqual(parsed.verifySkills, ["verify-api"]);
    assert.deepEqual(parsed.tlaFiles, ["Protocol.tla"]);
    assert.equal(parsed.hooks.total, 10);
    assert.equal(parsed.hookBreakdown.passiveTotal, 3);
    assert.equal(parsed.hookBreakdown.passiveEnabled, 3);
    assert.equal(parsed.hookBreakdown.blockingTotal, 7);
    assert.equal(parsed.hookBreakdown.blockingEnabled, 1);
    assert.equal(parsed.policies.boundaries, false);

    const liveStatus = inspectWorkspace({ cwd: path.resolve(here, "../../..") });
    assert.equal(liveStatus.policies.boundaries, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runWorkspaceDoctor and setup-banner --doctor report workspace diagnostics", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-doctor-"));
  try {
    const workspaceDir = path.join(tmp, "doc-app");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(workspaceDir, { recursive: true });
    fs.mkdirSync(homeDir, { recursive: true });
    writeFile(
      path.join(pluginRoot, "hooks.json"),
      JSON.stringify({ "astack-irreversible-guard": { enabled: true } }),
    );
    writeFile(path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"), "---\nname: verify-app\ndescription: app\n---\n");

    const report = runWorkspaceDoctor({
      cwd: workspaceDir,
      homeDir,
      pluginRoot,
    });
    assert.equal(report.ok, true);
    const rendered = formatDoctorReport(report);
    assert.match(rendered, /> \/setup-astack --doctor/);
    assert.match(rendered, /\[PASS\] safety-hooks: passive 0\/0 enabled, blocking 1\/1 opt-in \(1\/1 total\)/);

    writeFile(path.join(pluginRoot, "hooks.json"), "{broken");
    const brokenHooks = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(brokenHooks.ok, false);
    assert.ok(brokenHooks.checks.some((c) => c.id === "safety-hooks" && c.status === "warn"));

    const cliOut = execFileSync(process.execPath, [bannerScript, "--doctor", "--json", "--cwd", workspaceDir], {
      encoding: "utf8",
      env: { ...process.env, HOME: homeDir, USERPROFILE: homeDir },
    });
    const parsed = JSON.parse(cliOut);
    assert.equal(parsed.workspace, "doc-app");
    assert.ok(Array.isArray(parsed.checks));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runWorkspaceDoctor counts git worktrees without scanning transcripts", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-doctor-wt-"));
  const prevTranscriptsDir = process.env.ASTACK_TRANSCRIPTS_DIR;
  try {
    const repoDir = path.join(tmp, "repo");
    const extraWt = path.join(tmp, "wt-feature");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    const sentinelTranscripts = path.join(tmp, "unreadable-transcripts");
    fs.mkdirSync(repoDir, { recursive: true });
    fs.mkdirSync(homeDir, { recursive: true });
    fs.writeFileSync(sentinelTranscripts, "not-a-directory", "utf8");
    process.env.ASTACK_TRANSCRIPTS_DIR = sentinelTranscripts;
    writeFile(path.join(pluginRoot, "hooks.json"), JSON.stringify({}));

    execFileSync("git", ["init", "-b", "main"], { cwd: repoDir, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repoDir, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "t"], { cwd: repoDir, stdio: "ignore" });
    writeFile(path.join(repoDir, "README.md"), "# demo\n");
    execFileSync("git", ["add", "README.md"], { cwd: repoDir, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repoDir, stdio: "ignore" });

    const cleanReport = runWorkspaceDoctor({ cwd: repoDir, homeDir, pluginRoot });
    assert.equal(cleanReport.staleWorktrees, 0);
    assert.deepEqual(
      cleanReport.checks.find((c) => c.id === "worktrees"),
      { id: "worktrees", status: "pass", detail: "No extra git worktrees." },
    );

    execFileSync("git", ["worktree", "add", "-b", "feat", extraWt], { cwd: repoDir, stdio: "ignore" });
    const extraReport = runWorkspaceDoctor({ cwd: repoDir, homeDir, pluginRoot });
    assert.equal(extraReport.staleWorktrees, 1);
    assert.deepEqual(
      extraReport.checks.find((c) => c.id === "worktrees"),
      {
        id: "worktrees",
        status: "info",
        detail: "1 extra git worktree(s) detected; run worktree-audit.mjs to review.",
      },
    );
  } finally {
    if (prevTranscriptsDir === undefined) delete process.env.ASTACK_TRANSCRIPTS_DIR;
    else process.env.ASTACK_TRANSCRIPTS_DIR = prevTranscriptsDir;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scaffoldRepoPolicies creates defaults idempotently and supports --dry-run and --force", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-init-policy-"));
  try {
    const dry = scaffoldRepoPolicies({ cwd: tmp, dryRun: true });
    assert.equal(dry.created.length, 4);
    assert.equal(fs.existsSync(path.join(tmp, ".agents", "risk-policy.json")), false);

    const first = scaffoldRepoPolicies({ cwd: tmp });
    assert.deepEqual(first.created, [".agents/risk-policy.json", ".agents/boundaries.json", "REVIEW.md", "GLOSSARY.md"]);
    assert.deepEqual(first.skipped, []);

    fs.writeFileSync(path.join(tmp, "REVIEW.md"), "# Custom\n", "utf8");
    const second = scaffoldRepoPolicies({ cwd: tmp });
    assert.deepEqual(second.created, []);
    assert.equal(second.skipped.length, 4);
    assert.equal(fs.readFileSync(path.join(tmp, "REVIEW.md"), "utf8"), "# Custom\n");

    const forced = scaffoldRepoPolicies({ cwd: tmp, targets: ["review-md"], force: true });
    assert.deepEqual(forced.overwritten, ["REVIEW.md"]);
    assert.match(fs.readFileSync(path.join(tmp, "REVIEW.md"), "utf8"), /Repository Review Rules/);

    const cliDir = path.join(tmp, "cli-init");
    const dryCli = JSON.parse(
      execFileSync(process.execPath, [initPolicyScript, "--cwd", cliDir, "--dry-run", "--json"], {
        encoding: "utf8",
      }),
    );
    assert.equal(dryCli.dryRun, true);
    assert.equal(dryCli.created.length, 4);
    assert.equal(fs.existsSync(path.join(cliDir, ".agents", "risk-policy.json")), false);

    const selectiveCli = JSON.parse(
      execFileSync(process.execPath, [initPolicyScript, "--cwd", cliDir, "--targets", "risk-policy,review-md", "--json"], {
        encoding: "utf8",
      }),
    );
    assert.deepEqual(selectiveCli.created, [".agents/risk-policy.json", "REVIEW.md"]);
    assert.equal(fs.existsSync(path.join(cliDir, "GLOSSARY.md")), false);

    const rerunCli = JSON.parse(
      execFileSync(process.execPath, [initPolicyScript, "--cwd", cliDir, "--json"], { encoding: "utf8" }),
    );
    assert.deepEqual(rerunCli.created, [".agents/boundaries.json", "GLOSSARY.md"]);
    assert.deepEqual(rerunCli.skipped, [".agents/risk-policy.json", "REVIEW.md"]);

    const forceCli = JSON.parse(
      execFileSync(process.execPath, [initPolicyScript, "--cwd", cliDir, "--force", "--targets", "review-md", "--json"], {
        encoding: "utf8",
      }),
    );
    assert.deepEqual(forceCli.overwritten, ["REVIEW.md"]);

    const prTplCli = JSON.parse(
      execFileSync(process.execPath, [initPolicyScript, "--cwd", cliDir, "--targets", "pr-template", "--json"], {
        encoding: "utf8",
      }),
    );
    assert.deepEqual(prTplCli.created, [".github/PULL_REQUEST_TEMPLATE.md"]);
    const prTplRerun = JSON.parse(
      execFileSync(process.execPath, [initPolicyScript, "--cwd", cliDir, "--targets", "pr-template", "--json"], {
        encoding: "utf8",
      }),
    );
    assert.deepEqual(prTplRerun.skipped, [".github/PULL_REQUEST_TEMPLATE.md"]);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runWorkspaceDoctor detects competing agent-skills in global and workspace plugin dirs while allowing complementary plugins", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-doctor-plugins-"));
  try {
    const workspaceDir = path.join(tmp, "app");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(workspaceDir, { recursive: true });
    writeFile(path.join(pluginRoot, "hooks.json"), JSON.stringify({}));
    writeFile(
      path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"),
      "---\nname: verify-app\ndescription: app\n---\n",
    );

    writeFile(
      path.join(homeDir, ".gemini", "config", "plugins", "chrome-devtools-plugin", "plugin.json"),
      JSON.stringify({ name: "chrome-devtools-plugin" }),
    );
    writeFile(
      path.join(workspaceDir, ".agents", "plugins", "playwright", "plugin.json"),
      JSON.stringify({ name: "playwright" }),
    );

    const complementaryOnly = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(complementaryOnly.ok, true);
    assert.equal(
      complementaryOnly.checks.find((c) => c.id === "competing-plugins")?.status,
      "pass",
    );

    writeFile(
      path.join(homeDir, ".gemini", "config", "plugins", "agent-skills", "plugin.json"),
      JSON.stringify({ name: "agent-skills" }),
    );
    writeFile(
      path.join(workspaceDir, ".agents", "plugins", "custom-copy", "plugin.json"),
      JSON.stringify({ name: "agent-skills" }),
    );

    const withCompeting = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(withCompeting.ok, false);
    const check = withCompeting.checks.find((c) => c.id === "competing-plugins");
    assert.equal(check?.status, "warn");
    assert.match(check?.detail ?? "", /~\/\.gemini\/config\/plugins\/agent-skills/);
    assert.match(check?.detail ?? "", /\.agents\/plugins\/custom-copy/);
    assert.match(check?.detail ?? "", /Antigravity Settings -> Plugins/);

    fs.rmSync(path.join(homeDir, ".gemini", "config", "plugins", "agent-skills"), { recursive: true, force: true });
    fs.rmSync(path.join(workspaceDir, ".agents", "plugins", "custom-copy"), { recursive: true, force: true });
    const linkedSrc = path.join(tmp, "linked-agent-skills");
    writeFile(path.join(linkedSrc, "plugin.json"), JSON.stringify({ name: "agent-skills" }));
    fs.symlinkSync(
      linkedSrc,
      path.join(homeDir, ".gemini", "config", "plugins", "agent-skills"),
      process.platform === "win32" ? "junction" : "dir",
    );
    const withLinked = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(withLinked.checks.find((c) => c.id === "competing-plugins")?.status, "warn");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("scaffoldRepoPolicies --preset factory scaffolds .out-of-scope/README.md and runWorkspaceDoctor checks factory-readiness against global hooks.json", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-factory-preset-"));
  try {
    const workspaceDir = path.join(tmp, "factory-repo");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(homeDir, { recursive: true });
    writeFile(
      path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"),
      "---\nname: verify-app\ndescription: app\n---\n",
    );

    const first = JSON.parse(
      execFileSync(
        process.execPath,
        [initPolicyScript, "--cwd", workspaceDir, "--preset", "factory", "--json"],
        { encoding: "utf8" },
      ),
    );
    assert.equal(first.preset, "factory");
    assert.deepEqual(first.created, [
      ".agents/risk-policy.json",
      ".agents/boundaries.json",
      "REVIEW.md",
      "GLOSSARY.md",
      ".out-of-scope/README.md",
    ]);

    const riskPolicy = JSON.parse(
      fs.readFileSync(path.join(workspaceDir, ".agents", "risk-policy.json"), "utf8"),
    );
    assert.equal(riskPolicy.factory.enabled, true);
    assert.equal(riskPolicy.factory.requireProveTest, true);
    assert.equal(riskPolicy.autonomy.ceilings.governance, 2);

    const rerun = scaffoldRepoPolicies({ cwd: workspaceDir, preset: "factory" });
    assert.deepEqual(rerun.created, []);
    assert.equal(rerun.skipped.length, 5);

    writeFile(
      path.join(pluginRoot, "hooks.json"),
      JSON.stringify({
        "astack-receipt-ledger": { enabled: true, PostToolUse: [] },
        "astack-trust-gate": { enabled: false, PreToolUse: [] },
        "astack-evidence-gate": { enabled: true, PreToolUse: [] },
      }),
    );
    const warned = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(warned.ok, false);
    const readyWarn = warned.checks.find((c) => c.id === "factory-readiness");
    assert.equal(readyWarn?.status, "warn");
    assert.match(readyWarn?.detail ?? "", /astack-trust-gate/);

    writeFile(
      path.join(pluginRoot, "hooks.json"),
      JSON.stringify({
        "astack-receipt-ledger": { enabled: true, PostToolUse: [] },
        "astack-trust-gate": { enabled: true, PreToolUse: [] },
        "astack-evidence-gate": { enabled: true, PreToolUse: [] },
      }),
    );
    const ready = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(ready.ok, true);
    assert.equal(ready.checks.find((c) => c.id === "factory-readiness")?.status, "pass");

    const missingHooks = runWorkspaceDoctor({
      cwd: workspaceDir,
      homeDir,
      pluginRoot: path.join(tmp, "no-hooks-plugin"),
    });
    assert.equal(missingHooks.ok, false);
    assert.equal(missingHooks.checks.find((c) => c.id === "factory-readiness")?.status, "warn");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("runWorkspaceDoctor cloud-env check emits info when absent (preserving ok: true), pass on valid JSON, and warn on corrupt JSON", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-doctor-cloud-env-"));
  try {
    const workspaceDir = path.join(tmp, "ws");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(workspaceDir, { recursive: true });
    fs.mkdirSync(homeDir, { recursive: true });
    writeFile(
      path.join(workspaceDir, ".agents", "skills", "verify-app", "SKILL.md"),
      "---\nname: verify-app\ndescription: app\n---\n",
    );
    writeFile(
      path.join(pluginRoot, "hooks.json"),
      JSON.stringify({
        "astack-receipt-ledger": { enabled: true, PostToolUse: [] },
        "astack-trust-gate": { enabled: true, PreToolUse: [] },
        "astack-evidence-gate": { enabled: true, PreToolUse: [] },
      }),
    );
    scaffoldRepoPolicies({ cwd: workspaceDir });

    const missingEnv = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    const missingCheck = missingEnv.checks.find((c) => c.id === "cloud-env");
    assert.equal(missingCheck?.status, "info");
    assert.match(missingCheck?.detail ?? "", /\/env-setup/);
    assert.equal(missingEnv.ok, true, "missing optional .agents/environment.json must preserve doctor ok === true");

    writeFile(path.join(workspaceDir, ".agents", "environment.json"), JSON.stringify({ schemaVersion: 1 }));
    const validEnv = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(validEnv.checks.find((c) => c.id === "cloud-env")?.status, "pass");
    assert.equal(validEnv.ok, true);

    writeFile(path.join(workspaceDir, ".agents", "environment.json"), "{not-json");
    const corruptEnv = runWorkspaceDoctor({ cwd: workspaceDir, homeDir, pluginRoot });
    assert.equal(corruptEnv.checks.find((c) => c.id === "cloud-env")?.status, "warn");
    assert.equal(corruptEnv.ok, false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("inspectWorkspace, formatSetupBanner, and runWorkspaceDoctor surface trustEnrollment across non_repo, uncommitted_policy, invalid_base_policy, and enrolled_repo", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-banner-enroll-"));
  try {
    const nonGit = path.join(tmp, "non-git");
    const repo = path.join(tmp, "repo");
    const homeDir = path.join(tmp, "home");
    const pluginRoot = path.join(tmp, "plugin");
    fs.mkdirSync(nonGit, { recursive: true });
    fs.mkdirSync(repo, { recursive: true });
    fs.mkdirSync(homeDir, { recursive: true });
    writeFile(path.join(pluginRoot, "hooks.json"), JSON.stringify({}));

    const nonGitStatus = inspectWorkspace({ cwd: nonGit, homeDir, pluginRoot });
    assert.equal(nonGitStatus.trustEnrollment.kind, "non_repo");
    assert.match(formatSetupBanner(nonGitStatus), /trust \/ auto  : inactive \(non-git workspace\)/);

    execFileSync("git", ["init", "-b", "main"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@t.com"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "t"], { cwd: repo, stdio: "ignore" });
    writeFile(path.join(repo, "README.md"), "# Init\n");
    execFileSync("git", ["add", "README.md"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: repo, stdio: "ignore" });

    writeFile(path.join(repo, ".agents", "skills", "verify-app", "SKILL.md"), "---\nname: verify-app\ndescription: app\n---\n");
    writeFile(path.join(repo, ".agents", "risk-policy.json"), JSON.stringify({ schemaVersion: 1 }, null, 2));
    const uncommittedStatus = inspectWorkspace({ cwd: repo, homeDir, pluginRoot });
    assert.equal(uncommittedStatus.trustEnrollment.kind, "git_unregistered");
    assert.equal(uncommittedStatus.trustEnrollment.reason, "uncommitted_policy");
    assert.match(formatSetupBanner(uncommittedStatus), /trust \/ auto  : off \(uncommitted_policy/);
    const uncommittedDoctor = runWorkspaceDoctor({ cwd: repo, homeDir, pluginRoot });
    assert.equal(uncommittedDoctor.ok, true);
    assert.equal(uncommittedDoctor.checks.find((c) => c.id === "trust-ledger")?.status, "info");
    assert.match(uncommittedDoctor.checks.find((c) => c.id === "trust-ledger")?.detail ?? "", /uncommitted/);

    execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "enroll"], { cwd: repo, stdio: "ignore" });
    const enrolledStatus = inspectWorkspace({ cwd: repo, homeDir, pluginRoot });
    assert.equal(enrolledStatus.trustEnrollment.kind, "enrolled_repo");
    assert.equal(enrolledStatus.trustEnrollment.baseRef, "main");
    assert.match(formatSetupBanner(enrolledStatus), /trust \/ auto  : enrolled \(main\)/);

    writeFile(path.join(repo, ".agents", "risk-policy.json"), "{broken json");
    execFileSync("git", ["add", ".agents/risk-policy.json"], { cwd: repo, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "break policy"], { cwd: repo, stdio: "ignore" });
    const invalidDoctor = runWorkspaceDoctor({ cwd: repo, homeDir, pluginRoot });
    assert.equal(invalidDoctor.ok, false);
    assert.equal(invalidDoctor.checks.find((c) => c.id === "trust-ledger")?.status, "warn");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
