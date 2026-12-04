import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT_PATH = fileURLToPath(new URL("./find-polluter.mjs", import.meta.url));

function makeTempWorkspace(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function writeTestFile(dir, name, content) {
  const full = path.join(dir, name);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
  return name;
}

function createFixtureSuite(dir, count, polluterIndex, artifactRel) {
  const files = [];
  for (let i = 0; i < count; i++) {
    const rel = path.posix.join("tests", `case-${i}.test.mjs`);
    const body =
      i === polluterIndex
        ? `import fs from "node:fs";
import path from "node:path";
import test from "node:test";
test("pollutes workspace", () => {
  const out = path.resolve(${JSON.stringify(artifactRel)});
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, "dirty\\n", "utf8");
});
`
        : `import test from "node:test";
test("clean case ${i}", () => {});
`;
    writeTestFile(dir, rel, body);
    files.push(rel);
  }
  return files;
}

function runCli(args, cwd) {
  return spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd,
    encoding: "utf8",
  });
}

test("find-polluter.mjs exits 2 on pre-existing artifact before running tests", () => {
  const tmp = makeTempWorkspace("find-polluter-preexisting-");
  try {
    const artifact = "tmp/dirty.lock";
    const files = createFixtureSuite(tmp, 4, -1, artifact);
    writeTestFile(tmp, artifact, "already here\n");

    const res = runCli(
      ["--artifact", artifact, "--test-cmd", "node --test {file}", "--cwd", tmp, "--json", ...files],
      tmp,
    );
    assert.equal(res.status, 2, res.stderr);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.ok, false);
    assert.equal(parsed.status, "pre_existing_artifact");
    assert.equal(parsed.runs, 0);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("find-polluter.mjs locates polluter in sequential mode among 5 test files", () => {
  const tmp = makeTempWorkspace("find-polluter-seq-");
  try {
    const artifact = "out/leaked.txt";
    const files = createFixtureSuite(tmp, 5, 3, artifact);

    const res = runCli(
      [
        "--artifact",
        artifact,
        "--test-cmd",
        "node --test {file}",
        "--mode",
        "sequential",
        "--cwd",
        tmp,
        "--json",
        "--files",
        files.join(","),
      ],
      tmp,
    );
    assert.equal(res.status, 0, res.stderr);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.status, "found");
    assert.equal(parsed.polluter, "tests/case-3.test.mjs");
    assert.equal(parsed.runs, 4);
    assert.equal(fs.existsSync(path.join(tmp, artifact)), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("find-polluter.mjs locates polluter in <= 4 runs via bisect across 8 test files", () => {
  const tmp = makeTempWorkspace("find-polluter-bisect-");
  try {
    const artifact = "out/polluted.json";
    const files = createFixtureSuite(tmp, 8, 6, artifact);

    const res = runCli(
      ["--artifact", artifact, "--test-cmd", "node --test {file}", "--mode", "bisect", "--cwd", tmp, "--json", ...files],
      tmp,
    );
    assert.equal(res.status, 0, res.stderr);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.status, "found");
    assert.equal(parsed.polluter, "tests/case-6.test.mjs");
    assert.equal(parsed.runs <= 4, true, `Expected <= 4 bisect runs, got ${parsed.runs}`);
    assert.equal(fs.existsSync(path.join(tmp, artifact)), false);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("find-polluter.mjs exits 0 with polluter null on clean suite", () => {
  const tmp = makeTempWorkspace("find-polluter-clean-");
  try {
    const artifact = "out/never-created.txt";
    const files = createFixtureSuite(tmp, 4, -1, artifact);

    const res = runCli(
      ["--artifact", artifact, "--test-cmd", "node --test {file}", "--mode", "bisect", "--cwd", tmp, "--json", ...files],
      tmp,
    );
    assert.equal(res.status, 0, res.stderr);
    const parsed = JSON.parse(res.stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.status, "not_found");
    assert.equal(parsed.polluter, null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("find-polluter.mjs supports --help and -h with Usage output", () => {
  for (const flag of ["--help", "-h"]) {
    const res = runCli([flag], process.cwd());
    assert.equal(res.status, 0, `${flag} failed: ${res.stderr}`);
    assert.match(res.stdout, /Usage:/);
    assert.equal(res.stderr, "");
  }
});

test("find-polluter.mjs exits 2 with probe_error on missing binary or broken test flags", () => {
  const tmp = makeTempWorkspace("find-polluter-probe-err-");
  try {
    const files = createFixtureSuite(tmp, 2, -1, "out/never.txt");
    const missingBin = runCli(
      ["--artifact", "out/never.txt", "--test-cmd", "nonexistent-test-runner-xyz {file}", "--cwd", tmp, "--json", ...files],
      tmp,
    );
    assert.equal(missingBin.status, 2);
    assert.equal(JSON.parse(missingBin.stdout).status, "probe_error");

    const badFlag = runCli(
      ["--artifact", "out/never.txt", "--test-cmd", "node --bogus-flag-xyz {file}", "--cwd", tmp, "--json", ...files],
      tmp,
    );
    assert.equal(badFlag.status, 2);
    assert.equal(JSON.parse(badFlag.stdout).status, "probe_error");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
