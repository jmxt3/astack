import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  analyzeDiffSignals,
  detectPrStackTopology,
  extractPrSelectors,
  planPrReviewRoute,
  resolvePrReviewRoute,
} from "./route-pr-review.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROUTER_PATH = path.join(__dirname, "route-pr-review.mjs");

function makePr(number, extra = {}) {
  return {
    number,
    title: `PR #${number}`,
    url: `https://github.com/acme/demo/pull/${number}`,
    baseRefName: "main",
    headRefName: `feat/pr-${number}`,
    additions: 20,
    deletions: 5,
    files: [{ path: `src/feature-${number}.js` }],
    ...extra,
  };
}

test("extractPrSelectors deduplicates numbers, URLs, and extracts routing hints", () => {
  const res = extractPrSelectors(
    "Review https://github.com/acme/demo/pull/231, PR #232, and #231; also check downstream callers",
  );
  assert.deepEqual(res.prNumbers, [231, 232]);
  assert.equal(res.hints.forceBlastRadius, true);
  assert.equal(res.hints.forceTeach, false);

  const queueHints = extractPrSelectors("triage all open PRs requesting my review");
  assert.deepEqual(queueHints.prNumbers, []);
  assert.equal(queueHints.hints.discoverQueue, true);
});

test("detectPrStackTopology orders stacked chains and guards against cycles", () => {
  const unordered = [
    makePr(242, { baseRefName: "feat/part-2", headRefName: "feat/part-3" }),
    makePr(240, { baseRefName: "main", headRefName: "feat/part-1" }),
    makePr(241, { baseRefName: "feat/part-1", headRefName: "feat/part-2" }),
  ];
  const stack = detectPrStackTopology(unordered, "main");
  assert.equal(stack.isStack, true);
  assert.deepEqual(
    stack.orderedPrs.map((p) => p.number),
    [240, 241, 242],
  );
  assert.equal(stack.chainEdges.length, 2);

  const independent = [makePr(10), makePr(11), makePr(12)];
  const flat = detectPrStackTopology(independent, "main");
  assert.equal(flat.isStack, false);
  assert.equal(flat.chainEdges.length, 0);

  const cyclic = [
    makePr(1, { baseRefName: "b", headRefName: "a" }),
    makePr(2, { baseRefName: "a", headRefName: "b" }),
  ];
  const cyclicRes = detectPrStackTopology(cyclic, "main");
  assert.equal(cyclicRes.isStack, true);
  assert.equal(cyclicRes.orderedPrs.length, 2);
});

test("analyzeDiffSignals flags large diffs, shared contracts, and security boundaries", () => {
  const smallDoc = analyzeDiffSignals({ files: ["README.md"], additions: 12, deletions: 4 });
  assert.equal(smallDoc.largeOrUnfamiliar, false);
  assert.equal(smallDoc.touchesSharedContract, false);
  assert.equal(smallDoc.touchesSecurityBoundary, false);

  const largeSharedAuth = analyzeDiffSignals({
    files: ["src/auth/login.ts", "src/api/schema.ts"],
    additions: 240,
    deletions: 80,
    diffText: "+export function verifySession(token: string) {}\n",
  });
  assert.equal(largeSharedAuth.largeOrUnfamiliar, true);
  assert.equal(largeSharedAuth.touchesSharedContract, true);
  assert.equal(largeSharedAuth.touchesSecurityBoundary, true);
});

test("planPrReviewRoute switches cleanly across 0, 1, 2-9 (fanout), 10+ (run_workflow), and stacks (swarm)", () => {
  const empty = planPrReviewRoute({ prs: [] });
  assert.equal(empty.topology, "empty");
  assert.equal(empty.executionMode, "needs_target");

  const singleCompact = planPrReviewRoute({
    prs: [makePr(214, { files: [{ path: "src/pagination.js" }], additions: 25, deletions: 10 })],
  });
  assert.equal(singleCompact.topology, "single");
  assert.equal(singleCompact.executionMode, "direct");
  assert.deepEqual(
    singleCompact.sequence.map((s) => s.command),
    ["/interrogate"],
  );
  assert.equal(singleCompact.skippedOptional.length, 3);

  const singleFull = planPrReviewRoute({
    prs: [
      makePr(219, {
        files: [{ path: "src/auth/serialize.ts" }, { path: "scripts/trust/index.mjs" }],
        additions: 320,
        deletions: 20,
      }),
    ],
  });
  assert.deepEqual(
    singleFull.sequence.map((s) => s.command),
    ["/teach", "/interrogate", "/blast-radius", "/security-audit"],
  );

  const queueTwo = planPrReviewRoute({ prs: [makePr(1), makePr(2)] });
  assert.equal(queueTwo.topology, "queue_small");
  assert.equal(queueTwo.executionMode, "fanout");

  const queueNine = planPrReviewRoute({ prs: Array.from({ length: 9 }, (_, i) => makePr(100 + i)) });
  assert.equal(queueNine.topology, "queue_small");
  assert.equal(queueNine.executionMode, "fanout");

  const queueTen = planPrReviewRoute({ prs: Array.from({ length: 10 }, (_, i) => makePr(200 + i)) });
  assert.equal(queueTen.topology, "queue_large");
  assert.equal(queueTen.executionMode, "run_workflow");
  assert.equal(queueTen.sequence[0].command, "/run-workflow");

  const queueTwelve = planPrReviewRoute({ prs: Array.from({ length: 12 }, (_, i) => makePr(300 + i)) });
  assert.equal(queueTwelve.topology, "queue_large");
  assert.equal(queueTwelve.executionMode, "run_workflow");

  const stacked = planPrReviewRoute({
    prs: [
      makePr(242, { baseRefName: "feat/b", headRefName: "feat/c" }),
      makePr(240, { baseRefName: "main", headRefName: "feat/a" }),
      makePr(241, { baseRefName: "feat/a", headRefName: "feat/b" }),
    ],
  });
  assert.equal(stacked.topology, "stack");
  assert.equal(stacked.executionMode, "swarm");
  assert.deepEqual(stacked.stackOrder, [240, 241, 242]);
});

test("CLI supports --help, -h, and --no-gh --json on a local git branch", () => {
  for (const flag of ["--help", "-h"]) {
    const res = spawnSync(process.execPath, [ROUTER_PATH, flag], { encoding: "utf8" });
    assert.equal(res.status, 0, `${flag} failed: ${res.stderr}`);
    assert.match(res.stdout, /Usage:/i);
  }

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "astack-review-route-"));
  try {
    execFileSync("git", ["init", "-b", "main"], { cwd: root, stdio: "ignore" });
    execFileSync("git", ["config", "user.email", "t@e.com"], { cwd: root, stdio: "ignore" });
    execFileSync("git", ["config", "user.name", "T"], { cwd: root, stdio: "ignore" });
    fs.mkdirSync(path.join(root, "src"), { recursive: true });
    fs.writeFileSync(path.join(root, "src", "index.js"), "export function ok() { return 1; }\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: root, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "init"], { cwd: root, stdio: "ignore" });

    execFileSync("git", ["checkout", "-b", "feat/check"], { cwd: root, stdio: "ignore" });
    fs.writeFileSync(path.join(root, "src", "index.js"), "export function ok(v) { return v + 1; }\n", "utf8");
    execFileSync("git", ["add", "."], { cwd: root, stdio: "ignore" });
    execFileSync("git", ["commit", "-m", "change export"], { cwd: root, stdio: "ignore" });

    const plan = resolvePrReviewRoute({ cwd: root, noGh: true });
    assert.equal(plan.topology, "single");
    assert.equal(plan.executionMode, "direct");
    assert.equal(plan.facts.touchesSharedContract, true);
    assert.deepEqual(
      plan.sequence.map((s) => s.command),
      ["/interrogate", "/blast-radius"],
    );

    const cliRes = spawnSync(process.execPath, [ROUTER_PATH, "--cwd", root, "--no-gh", "--json"], {
      encoding: "utf8",
    });
    assert.equal(cliRes.status, 0, cliRes.stderr);
    const parsed = JSON.parse(cliRes.stdout);
    assert.equal(parsed.topology, "single");
    assert.equal(parsed.executionMode, "direct");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
