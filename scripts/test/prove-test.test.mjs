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
