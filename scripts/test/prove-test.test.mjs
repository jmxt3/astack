import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  classifyRevertFailure,
  classifyTestPaths,
  readMergedReceipts,
  recordProveTestReceipt,
  runProveTest,
} from "../trust/index.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliPath = path.resolve(here, "../../skills/pre-pr/scripts/prove-test.mjs");

function git(cwd, args) {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function writeFile(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function makeFixtureRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-prove-repo-"));
  git(dir, ["init", "-b", "main"]);
  git(dir, ["config", "user.email", "t@t.com"]);
  git(dir, ["config", "user.name", "Tester"]);
  writeFile(path.join(dir, "src", "math.mjs"), "export function add(a, b) {\n  return a - b;\n}\n");
  writeFile(
    path.join(dir, "tests", "math.test.mjs"),
    "import assert from 'node:assert/strict';\nimport { add } from '../src/math.mjs';\nassert.equal(typeof add, 'function');\n",
  );
  git(dir, ["add", "."]);
  git(dir, ["commit", "-m", "base buggy add"]);
  return dir;
}

test("classifyTestPaths and classifyRevertFailure handle test separation and module/syntax load errors", () => {
  const split = classifyTestPaths(
    ["src/app.mjs", "src/app.test.mjs", "tests/e2e.js", "custom/check.mjs"],
    ["custom/check.mjs"],
  );
  assert.deepEqual(split.testPaths, ["src/app.test.mjs", "tests/e2e.js", "custom/check.mjs"]);
  assert.deepEqual(split.implPaths, ["src/app.mjs"]);

  assert.equal(classifyRevertFailure({ exitCode: 0 }).status, "FAILED");
  assert.equal(
    classifyRevertFailure({
      exitCode: 1,
      stderr: "AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:\n-1 !== 5",
    }).status,
    "PROVEN",
  );
  assert.equal(
    classifyRevertFailure({
      exitCode: 1,
      stderr: "Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/tmp/wt/src/new-feature.mjs'",
      revertedNewFiles: ["src/new-feature.mjs"],
    }).status,
    "INCONCLUSIVE",
  );
  assert.equal(
    classifyRevertFailure({
      exitCode: 1,
      stderr: "SyntaxError: The requested module '../src/math.mjs' does not provide an export named 'multiply'",
    }).status,
    "INCONCLUSIVE",
  );
});

test("runProveTest proves real fix in disposable worktree without mutating main working tree under concurrent reads", async () => {
  const repo = makeFixtureRepo();
  const trustDir = fs.mkdtempSync(path.join(os.tmpdir(), "astack-prove-trust-"));
  try {
    git(repo, ["checkout", "-b", "feat/fix-add"]);
    writeFile(path.join(repo, "src", "math.mjs"), "export function add(a, b) {\n  return a + b;\n}\n");
    writeFile(
      path.join(repo, "tests", "math.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { add } from '../src/math.mjs';\nassert.equal(add(2, 3), 5);\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "fix add and assert sum"]);

    writeFile(path.join(repo, "UNTRACKED_SCRATCH.txt"), "keep-me-untouched\n");
    const baselineStatus = git(repo, ["status", "--porcelain"]);
    const baselineWorktrees = git(repo, ["worktree", "list", "--porcelain"]);

    let concurrentMismatch = null;
    const readerDone = new Promise((resolve) => {
      const child = spawn(
        process.execPath,
        [
          "-e",
          `
          const fs = require('node:fs');
          const p = process.argv[1];
          const end = Date.now() + 800;
          while (Date.now() < end) {
            const text = fs.readFileSync(p, 'utf8');
            if (!text.includes('return a + b;')) {
              console.error('MUTATED:' + text);
              process.exit(42);
            }
          }
          `,
          path.join(repo, "src", "math.mjs"),
        ],
        { stdio: ["ignore", "pipe", "pipe"] },
      );
      let err = "";
      child.stderr.on("data", (d) => {
        err += d.toString();
      });
      child.on("close", (code) => {
        if (code !== 0) concurrentMismatch = `reader exit=${code} stderr=${err}`;
        resolve();
      });
    });

    const proven = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: [process.execPath, "tests/math.test.mjs"],
    });
    await readerDone;

    assert.equal(concurrentMismatch, null, `Main working tree mutated during prove-test: ${concurrentMismatch}`);
    assert.equal(proven.status, "PROVEN", JSON.stringify(proven));
    assert.equal(proven.exitCode, 0);
    assert.deepEqual(proven.implPaths, ["src/math.mjs"]);
    assert.deepEqual(proven.testPaths, ["tests/math.test.mjs"]);
    assert.equal(git(repo, ["status", "--porcelain"]), baselineStatus);
    assert.equal(git(repo, ["worktree", "list", "--porcelain"]), baselineWorktrees);

    const receipt = recordProveTestReceipt({ trustDir, result: proven });
    assert.equal(receipt.kind, "prove_test");
    assert.equal(receipt.status, "PROVEN");
    assert.equal(receipt.ok, true);
    const merged = readMergedReceipts(trustDir);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].status, "PROVEN");

    const cliRes = spawnSync(
      process.execPath,
      [
        cliPath,
        "--cwd",
        repo,
        "--base",
        "main",
        "--record",
        "--artifact-dir",
        trustDir,
        "--json",
        "--",
        process.execPath,
        "tests/math.test.mjs",
      ],
      { encoding: "utf8" },
    );
    assert.equal(cliRes.status, 0, cliRes.stderr);
    const cliJson = JSON.parse(cliRes.stdout);
    assert.equal(cliJson.status, "PROVEN");
    assert.equal(cliJson.receipt.kind, "prove_test");
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
    fs.rmSync(trustDir, { recursive: true, force: true });
  }
});

test("runProveTest classifies FAILED, INCONCLUSIVE on newly added module, and MISCONFIGURED on test-only diff", () => {
  const repo = makeFixtureRepo();
  try {
    git(repo, ["checkout", "-b", "feat/weak-test"]);
    writeFile(path.join(repo, "src", "math.mjs"), "export function add(a, b) {\n  return a + b;\n}\n");
    writeFile(
      path.join(repo, "tests", "math.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { add } from '../src/math.mjs';\nassert.equal(typeof add, 'function');\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "weak test that passes even when reverted"]);

    const failed = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: [process.execPath, "tests/math.test.mjs"],
    });
    assert.equal(failed.status, "FAILED");
    assert.equal(failed.exitCode, 1);

    git(repo, ["checkout", "main"]);
    git(repo, ["checkout", "-b", "feat/new-module"]);
    writeFile(path.join(repo, "src", "brand-new.mjs"), "export const answer = 42;\n");
    writeFile(
      path.join(repo, "tests", "brand-new.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { answer } from '../src/brand-new.mjs';\nassert.equal(answer, 42);\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "add brand-new module"]);

    const inconclusive = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: [process.execPath, "tests/brand-new.test.mjs"],
    });
    assert.equal(inconclusive.status, "INCONCLUSIVE", JSON.stringify(inconclusive));
    assert.equal(inconclusive.exitCode, 3);
    assert.deepEqual(inconclusive.revertedNewFiles, ["src/brand-new.mjs"]);

    git(repo, ["checkout", "main"]);
    git(repo, ["checkout", "-b", "feat/test-only"]);
    writeFile(
      path.join(repo, "tests", "math.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { add } from '../src/math.mjs';\nassert.equal(add(5, 2), 3);\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "test only change"]);

    const misconfigured = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: [process.execPath, "tests/math.test.mjs"],
    });
    assert.equal(misconfigured.status, "MISCONFIGURED");
    assert.equal(misconfigured.exitCode, 2);

    const worktreeCount = git(repo, ["worktree", "list", "--porcelain"])
      .split(/\r?\n/)
      .filter((l) => l.startsWith("worktree ")).length;
    assert.equal(worktreeCount, 1);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test("runProveTest rejects tests already failing on HEAD, supports ESM node_modules & subdirectories, and classifies missing npm script as INCONCLUSIVE", () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "astack-prove-edge-"));
  try {
    const repo = path.join(tmp, "repo");
    fs.mkdirSync(repo, { recursive: true });
    git(repo, ["init", "-b", "main"]);
    git(repo, ["config", "user.email", "t@t.com"]);
    git(repo, ["config", "user.name", "Tester"]);
    writeFile(path.join(repo, ".gitignore"), "node_modules/\n");
    writeFile(path.join(repo, "package.json"), JSON.stringify({ name: "edge-repo", type: "module" }));
    writeFile(
      path.join(repo, "node_modules", "fake-esm-dep", "package.json"),
      JSON.stringify({ name: "fake-esm-dep", type: "module", main: "index.mjs" }),
    );
    writeFile(
      path.join(repo, "node_modules", "fake-esm-dep", "index.mjs"),
      "export const mul2 = (x) => x * 2;\n",
    );
    writeFile(
      path.join(repo, "packages", "sub", "src", "calc.mjs"),
      "import { mul2 } from 'fake-esm-dep';\nexport const calc = (x) => mul2(x) + 1;\n",
    );
    writeFile(
      path.join(repo, "packages", "sub", "tests", "calc.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { calc } from '../src/calc.mjs';\nassert.equal(calc(2), 5);\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "base"]);

    git(repo, ["checkout", "-b", "feat/broken-head-test"]);
    writeFile(
      path.join(repo, "packages", "sub", "src", "calc.mjs"),
      "import { mul2 } from 'fake-esm-dep';\nexport const calc = (x) => mul2(x) + 10;\n",
    );
    writeFile(
      path.join(repo, "packages", "sub", "tests", "calc.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { calc } from '../src/calc.mjs';\nassert.equal(calc(2), 999);\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "test broken even on HEAD"]);

    const brokenOnHead = runProveTest({
      cwd: path.join(repo, "packages", "sub"),
      baseRef: "main",
      command: [process.execPath, "tests/calc.test.mjs"],
    });
    assert.equal(brokenOnHead.status, "MISCONFIGURED", JSON.stringify(brokenOnHead));
    assert.equal(brokenOnHead.exitCode, 2);
    assert.match(brokenOnHead.reason, /did not pass on unmodified HEAD/);

    const missingPath = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: [process.execPath, "--test", "tests/does-not-exist.test.mjs"],
    });
    assert.equal(missingPath.status, "MISCONFIGURED", JSON.stringify(missingPath));

    writeFile(
      path.join(repo, "packages", "sub", "tests", "calc.test.mjs"),
      "import assert from 'node:assert/strict';\nimport { calc } from '../src/calc.mjs';\nassert.equal(calc(2), 14);\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "fix test assertion"]);

    const provenSub = runProveTest({
      cwd: path.join(repo, "packages", "sub"),
      baseRef: "main",
      command: [process.execPath, "tests/calc.test.mjs"],
    });
    assert.equal(provenSub.status, "PROVEN", JSON.stringify(provenSub));
    assert.equal(
      fs.existsSync(path.join(repo, "node_modules", "fake-esm-dep", "index.mjs")),
      true,
      "repo node_modules must remain intact after junction cleanup",
    );

    const linkedSub = path.join(tmp, "linked-sub");
    fs.symlinkSync(
      path.join(repo, "packages", "sub"),
      linkedSub,
      process.platform === "win32" ? "junction" : "dir",
    );
    const provenLinkedSub = runProveTest({
      cwd: linkedSub,
      baseRef: "main",
      command: [process.execPath, "tests/calc.test.mjs"],
    });
    assert.equal(provenLinkedSub.status, "PROVEN", JSON.stringify(provenLinkedSub));

    const missingScript = classifyRevertFailure({
      exitCode: 1,
      stderr: 'npm error Missing script: "test"\n',
      revertedNewFiles: ["package.json"],
    });
    assert.equal(missingScript.status, "INCONCLUSIVE");

    const trustDir = path.join(tmp, "trust");
    fs.mkdirSync(trustDir, { recursive: true });
    const customCli = spawnSync(
      process.execPath,
      [
        cliPath,
        "--cwd",
        path.join(repo, "packages", "sub"),
        "--base",
        "main",
        "--record",
        "--artifact-dir",
        trustDir,
        "--conversation-id",
        "custom-conv",
        "--json",
        "--",
        process.execPath,
        "tests/calc.test.mjs",
      ],
      { encoding: "utf8" },
    );
    assert.equal(customCli.status, 0, customCli.stderr);
    const parsed = JSON.parse(customCli.stdout);
    assert.equal(parsed.receipt.conversationId, "custom-conv");
    assert.equal(fs.existsSync(path.join(trustDir, "astack-trust", "receipts.custom-conv.jsonl")), true);

    const specClass = classifyTestPaths(["specs/architecture.md", "tests/calc.test.mjs"]);
    assert.deepEqual(specClass.implPaths, ["specs/architecture.md"]);
    assert.deepEqual(specClass.testPaths, ["tests/calc.test.mjs"]);

    const enoentUnit = classifyRevertFailure({
      exitCode: 1,
      stderr: "Error: ENOENT: no such file or directory, open '/tmp/output.json'\n",
      revertedNewFiles: [],
    });
    assert.equal(enoentUnit.status, "PROVEN");

    git(repo, ["checkout", "main"]);
    writeFile(path.join(repo, "src", "emitter.mjs"), "export function emit() { return false; }\n");
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "base emitter"]);
    git(repo, ["checkout", "-b", "feat/enoent-proof"]);
    writeFile(
      path.join(repo, "src", "emitter.mjs"),
      "import fs from 'node:fs';\nimport path from 'node:path';\nexport function emit(dir) { const p = path.join(dir, 'created.txt'); fs.writeFileSync(p, 'ok'); return p; }\n",
    );
    writeFile(
      path.join(repo, "tests", "emitter.test.mjs"),
      "import assert from 'node:assert/strict';\nimport fs from 'node:fs';\nimport os from 'node:os';\nimport { emit } from '../src/emitter.mjs';\nconst out = emit(os.tmpdir());\nassert.equal(fs.readFileSync(String(out), 'utf8'), 'ok');\nfs.rmSync(String(out), { force: true });\n",
    );
    git(repo, ["add", "."]);
    git(repo, ["commit", "-m", "emit file and assert existence"]);
    const enoentRes = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: [process.execPath, "tests/emitter.test.mjs"],
    });
    assert.equal(enoentRes.status, "PROVEN", JSON.stringify(enoentRes));

    const secResult = runProveTest({
      cwd: repo,
      baseRef: "main",
      command: ["npm", "--version", 'foo" & echo INJECTED_MARKER & "'],
    });
    assert.equal(
      /INJECTED_MARKER/.test(`${secResult.stdout}\n${secResult.stderr}`),
      false,
      `SEC-001 command injection marker appeared in output: ${secResult.stdout}\n${secResult.stderr}`,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
