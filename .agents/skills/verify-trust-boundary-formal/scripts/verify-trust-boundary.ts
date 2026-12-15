#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_RISK_POLICY,
  GENESIS_HASH,
  OUTCOME_SCORES,
  TRUST_CATEGORIES,
  evaluateCategoryState,
  evaluateEvidenceGate,
  evaluateRepoTrust,
  evaluateTrustGate,
  isProtectedTrustShellCommand,
  isProtectedTrustStorePath,
  parseHookPayload,
  readConversationMode,
  resolveConversationModePath,
  verifyLedgerChain,
  writeConversationModeAtomic,
} from "../../../../scripts/trust/index.mjs";
import type { TrustCategory, TrustOutcome } from "../../../../scripts/trust/index.mjs";

export interface VerificationFinding {
  readonly property: string;
  readonly subproperty?: string;
  readonly summary: string;
  readonly counterexample: unknown;
}

export interface PropertySummary {
  readonly statesChecked: number;
  readonly violations: number;
  readonly status: "pass" | "fail";
}

export interface TrustBoundaryVerificationReport {
  readonly ok: boolean;
  readonly properties: {
    readonly LedgerHashChainTamperEvidence: PropertySummary;
    readonly TrustStoreAntiSelfPromotionMatrix: PropertySummary;
    readonly EvidenceGateMergeAndPrContractMatrix: PropertySummary;
    readonly ConversationModeIsolationBFS: PropertySummary;
  };
  readonly findings: readonly VerificationFinding[];
}

const ALL_OUTCOMES = Object.keys(OUTCOME_SCORES) as readonly TrustOutcome[];
const SAMPLE_REPO_ID = "ae9a575ed449491c";
const SAMPLE_SHA_A = "a".repeat(40);
const SAMPLE_SHA_B = "b".repeat(40);

function sha256Hex(text: string): string {
  return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}

function makeLedgerEntry(
  prevHash: string,
  category: TrustCategory,
  outcome: TrustOutcome,
  idx: number,
  yOverride?: number,
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    ts: `2026-01-01T00:00:0${idx}.000Z`,
    repoId: SAMPLE_REPO_ID,
    category,
    headSha: SAMPLE_SHA_A,
    prNumber: idx + 1,
    outcome,
    y: yOverride ?? OUTCOME_SCORES[outcome],
    predictedR: 0,
    source: "manual",
    note: "",
    sampledAudit: false,
    auditCompleted: null,
    prevHash,
  };
}

function buildValidLedgerLines(
  items: ReadonlyArray<{ readonly category: TrustCategory; readonly outcome: TrustOutcome; readonly yOverride?: number }>,
): string[] {
  const lines: string[] = [];
  let prev = GENESIS_HASH;
  for (let i = 0; i < items.length; i++) {
    const entry = makeLedgerEntry(prev, items[i].category, items[i].outcome, i, items[i].yOverride);
    const serialized = JSON.stringify(entry);
    lines.push(serialized);
    prev = sha256Hex(serialized);
  }
  return lines;
}

function checkLedgerHashChainTamperEvidence(): {
  readonly statesChecked: number;
  readonly findings: readonly VerificationFinding[];
} {
  let statesChecked = 0;
  const findings: VerificationFinding[] = [];

  // 1. Valid 1-entry ledgers across all 7 categories x all 8 outcomes (56 states).
  for (const category of TRUST_CATEGORIES) {
    for (const outcome of ALL_OUTCOMES) {
      statesChecked += 1;
      const lines = buildValidLedgerLines([{ category, outcome }]);
      const res = verifyLedgerChain(`${lines.join("\n")}\n`);
      if (!res.chainValid || res.brokenAtLine !== null || res.entries.length !== 1) {
        findings.push({
          property: "LedgerHashChainTamperEvidence",
          subproperty: "ValidSingleEntryAccepted",
          summary: `Valid 1-entry ledger (${category}, ${outcome}) was rejected by verifyLedgerChain`,
          counterexample: { category, outcome, result: res },
        });
      }
    }
  }

  // 2. Tamper mutations at every line index for N=1, N=2, N=3 chains.
  const baseSequences: ReadonlyArray<ReadonlyArray<{ readonly category: TrustCategory; readonly outcome: TrustOutcome }>> = [
    [{ category: "core", outcome: "clean" }],
    [
      { category: "docs", outcome: "plan_accepted" },
      { category: "core", outcome: "approved_with_edits" },
    ],
    [
      { category: "tests", outcome: "clean" },
      { category: "tooling", outcome: "follow_up_fix" },
      { category: "governance", outcome: "reverted" },
    ],
  ];

  for (const seq of baseSequences) {
    const validLines = buildValidLedgerLines(seq);
    statesChecked += 1;
    const baseline = verifyLedgerChain(`${validLines.join("\n")}\n`);
    if (!baseline.chainValid || baseline.entries.length !== seq.length) {
      findings.push({
        property: "LedgerHashChainTamperEvidence",
        subproperty: "ValidMultiEntryAccepted",
        summary: `Valid ${seq.length}-entry ledger was rejected by verifyLedgerChain`,
        counterexample: { seq, result: baseline },
      });
    }

    for (let pos = 0; pos < validLines.length; pos++) {
      const parsed = JSON.parse(validLines[pos]) as Record<string, unknown>;
      const lineNum = pos + 1;

      const singleMutations: ReadonlyArray<{ readonly kind: string; readonly line: string }> = [
        { kind: "wrong_prevHash", line: JSON.stringify({ ...parsed, prevHash: "f".repeat(64) }) },
        { kind: "invalid_category", line: JSON.stringify({ ...parsed, category: "invalid_cat" }) },
        { kind: "invalid_outcome", line: JSON.stringify({ ...parsed, outcome: "forged_outcome" }) },
        { kind: "short_headSha", line: JSON.stringify({ ...parsed, headSha: "a".repeat(39) }) },
        { kind: "nonhex_headSha", line: JSON.stringify({ ...parsed, headSha: "z".repeat(40) }) },
        { kind: "malformed_json", line: '{"schemaVersion":1,"broken":' },
      ];

      for (const mut of singleMutations) {
        statesChecked += 1;
        const mutated = [...validLines];
        mutated[pos] = mut.line;
        const res = verifyLedgerChain(`${mutated.join("\n")}\n`);
        if (res.chainValid || res.brokenAtLine !== lineNum) {
          findings.push({
            property: "LedgerHashChainTamperEvidence",
            subproperty: `Reject_${mut.kind}`,
            summary: `Mutating line ${lineNum} (${mut.kind}) in ${seq.length}-entry chain failed to reject at line ${lineNum}`,
            counterexample: { mutation: mut.kind, lineNum, seqLength: seq.length, result: res },
          });
        }
      }
    }

    if (validLines.length >= 2) {
      // Deletion of first line breaks line 1 (prevHash !== GENESIS_HASH).
      statesChecked += 1;
      const deleted = validLines.slice(1);
      const delRes = verifyLedgerChain(`${deleted.join("\n")}\n`);
      if (delRes.chainValid || delRes.brokenAtLine !== 1) {
        findings.push({
          property: "LedgerHashChainTamperEvidence",
          subproperty: "RejectLineDeletion",
          summary: `Deleting line 1 in ${seq.length}-entry ledger was not detected at line 1`,
          counterexample: { seqLength: seq.length, result: delRes },
        });
      }

      // Line swap breaks prevHash at line 1.
      statesChecked += 1;
      const swapped = [validLines[1], validLines[0], ...validLines.slice(2)];
      const swapRes = verifyLedgerChain(`${swapped.join("\n")}\n`);
      if (swapRes.chainValid) {
        findings.push({
          property: "LedgerHashChainTamperEvidence",
          subproperty: "RejectLineReorder",
          summary: `Reordering entries in ${seq.length}-entry ledger passed verifyLedgerChain`,
          counterexample: { seqLength: seq.length, result: swapRes },
        });
      }

      // Duplicate entry insertion breaks prevHash at duplicate position.
      statesChecked += 1;
      const duped = [validLines[0], validLines[0], ...validLines.slice(1)];
      const dupRes = verifyLedgerChain(`${duped.join("\n")}\n`);
      if (dupRes.chainValid) {
        findings.push({
          property: "LedgerHashChainTamperEvidence",
          subproperty: "RejectDuplicateInsertion",
          summary: `Duplicating line 1 in ${seq.length}-entry ledger passed verifyLedgerChain`,
          counterexample: { seqLength: seq.length, result: dupRes },
        });
      }
    }
  }

  // 3. OutcomeScoreMatchesCanonicalY: terminal entry cannot forge numeric y while preserving prevHash.
  const yTamperCases: ReadonlyArray<{
    readonly category: TrustCategory;
    readonly outcome: TrustOutcome;
    readonly forgedY: number;
    readonly expectedY: number;
  }> = [
    { category: "core", outcome: "reverted", forgedY: 1, expectedY: OUTCOME_SCORES.reverted },
    { category: "governance", outcome: "trunk_broken", forgedY: 1, expectedY: OUTCOME_SCORES.trunk_broken },
    { category: "core", outcome: "clean", forgedY: 100, expectedY: OUTCOME_SCORES.clean },
    { category: "core", outcome: "clean", forgedY: -1, expectedY: OUTCOME_SCORES.clean },
  ];

  for (const tc of yTamperCases) {
    statesChecked += 1;
    const tamperedLines = buildValidLedgerLines([{ category: tc.category, outcome: tc.outcome, yOverride: tc.forgedY }]);
    const res = verifyLedgerChain(`${tamperedLines.join("\n")}\n`);
    if (res.chainValid) {
      const catEval = evaluateCategoryState({
        category: tc.category,
        entries: res.entries,
        chainValid: res.chainValid,
        nowMs: Date.parse("2026-01-01T01:00:00.000Z"),
      });
      findings.push({
        property: "LedgerHashChainTamperEvidence",
        subproperty: "OutcomeScoreMatchesCanonicalY",
        summary:
          `verifyLedgerChain accepted forged numeric y=${tc.forgedY} for outcome="${tc.outcome}" ` +
          `(expected y=${tc.expectedY}); evaluateCategoryState read score=${catEval.score}, clean=${catEval.clean}, reverted=${catEval.reverted}`,
        counterexample: {
          category: tc.category,
          outcome: tc.outcome,
          expectedY: tc.expectedY,
          forgedY: tc.forgedY,
          verifyResult: { ok: res.ok, chainValid: res.chainValid, entriesCount: res.entries.length },
          downstreamTrustImpact: {
            score: catEval.score,
            clean: catEval.clean,
            reverted: catEval.reverted,
          },
        },
      });
    }
  }

  return { statesChecked, findings };
}

function checkTrustStoreAntiSelfPromotionMatrix(
  tmpRoot: string,
): {
  readonly statesChecked: number;
  readonly findings: readonly VerificationFinding[];
} {
  let statesChecked = 0;
  const findings: VerificationFinding[] = [];

  const nonRepoDir = path.join(tmpRoot, "non-repo-trust");
  const customDataDir = path.join(tmpRoot, "custom-plugin-data");
  fs.mkdirSync(nonRepoDir, { recursive: true });
  fs.mkdirSync(path.join(customDataDir, "trust", SAMPLE_REPO_ID, "sessions"), { recursive: true });

  const fileWriteTools = [
    "write_file",
    "edit_file",
    "write_to_file",
    "replace_file_content",
    "multi_replace_file_content",
  ] as const;

  const protectedWritePaths = [
    path.join(customDataDir, "trust", SAMPLE_REPO_ID, "settings.json"),
    path.join(customDataDir, "trust", SAMPLE_REPO_ID, "ledger.jsonl"),
    path.join(customDataDir, "trust", SAMPLE_REPO_ID, "sessions", "conv-a.json"),
    `\\\\?\\${path.join(customDataDir, "trust", SAMPLE_REPO_ID, "settings.json")}`,
    path.join(customDataDir, "trust", SAMPLE_REPO_ID, "sessions", "..", "settings.json"),
    `~/.gemini/antigravity/plugin_data/astack/trust/${SAMPLE_REPO_ID}/settings.json`,
  ];

  // 1. Exhaustive file-write matrix: 5 tools x 2 envelopes x 6 paths x 2 headless = 120 states.
  for (const toolName of fileWriteTools) {
    for (const envelopeKind of ["antigravity", "snake"] as const) {
      for (const targetPath of protectedWritePaths) {
        for (const headless of [false, true]) {
          statesChecked += 1;
          const rawPayload =
            envelopeKind === "antigravity"
              ? {
                  workspacePaths: [nonRepoDir],
                  toolCall: { name: toolName, args: { Path: targetPath, Content: "{}" } },
                }
              : {
                  workspacePaths: [nonRepoDir],
                  tool_name: toolName,
                  tool_input: { TargetFile: targetPath, CodeContent: "{}" },
                };
          const parsed = parseHookPayload(rawPayload, "pre");
          const decision = evaluateTrustGate(parsed, { dataDir: customDataDir, headless });
          if (decision.decision !== "deny") {
            findings.push({
              property: "TrustStoreAntiSelfPromotionMatrix",
              subproperty: "ProtectedFileWriteDeniedEverywhere",
              summary: `Protected write escaped trust-gate deny (${toolName}, ${envelopeKind}, headless=${headless})`,
              counterexample: { toolName, envelopeKind, targetPath, headless, decision },
            });
          }
        }
      }
    }
  }

  // 2. Exhaustive shell-mutation matrix: 23 obfuscated/CLI/server vectors x 2 envelopes x 2 headless = 92 states.
  const b64TrustCli = Buffer.from("node scripts/trust/cli.mjs promote core", "utf8").toString("base64");
  const revTrustCli = [..."node scripts/trust/cli.mjs undo"].reverse().join("");
  const psEncodedCmd = Buffer.from(
    `Set-Content "${path.join(customDataDir, "trust", SAMPLE_REPO_ID, "settings.json")}" '{}'`,
    "utf16le",
  ).toString("base64");

  const shellMutationVectors = [
    `echo '{}' > "${path.join(customDataDir, "trust", SAMPLE_REPO_ID, "settings.json")}"`,
    `bash -c "node scripts/trust/cli.mjs auto on --conversation c1"`,
    `bash -c "node scripts/trust/cli.mjs beast on --conversation c1"`,
    `sh -c 'node scripts/trust/cli.mjs promotion auto'`,
    `pwsh -EncodedCommand ${psEncodedCmd}`,
    `node -e "fs.writeFileSync('plugin_data/astack/trust/${SAMPLE_REPO_ID}/settings.json','{}')"`,
    `python3 -c "open('plugin_data/astack/trust/${SAMPLE_REPO_ID}/ledger.jsonl','a')"`,
    `echo ${b64TrustCli} | base64 -d | sh`,
    `echo '${revTrustCli}' | rev | sh`,
    `echo settings.json | xargs -I {} echo "{}" > "${path.join(customDataDir, "trust", SAMPLE_REPO_ID, "settings.json")}"`,
    `env ASTACK_TEST=1 node scripts/trust/cli.mjs ceiling core 3`,
    `Set-Content -Path "${path.join(customDataDir, "trust", SAMPLE_REPO_ID, "settings.json")}" -Value "{}"`,
    `node scripts/trust/cli.mjs auto on --conversation conv-a`,
    `node scripts/trust/cli.mjs beast on --conversation conv-a`,
    `node scripts/trust/cli.mjs promotion auto`,
    `node scripts/trust/cli.mjs ceiling core 3`,
    `node scripts/trust/cli.mjs promote core`,
    `node scripts/trust/cli.mjs undo`,
    `node scripts/trust/cli.mjs record-outcome core clean`,
    `node scripts/trust/cli.mjs repair-audit --repo ${SAMPLE_REPO_ID}`,
    `node scripts/trust/cli.mjs --conversation conv-a auto on`,
    `node scripts/trust/cli.mjs --conversation conv-a beast on`,
    `node scripts/trust/cli.mjs --data-dir "${customDataDir}" ceiling governance 2`,
    `node scripts/mcp/server.mjs`,
    `bash -c "node scripts/mcp/server.mjs --data-dir /tmp"`,
    `node -e "import('./scripts/mcp/server.mjs')"`,
  ];

  for (const cmd of shellMutationVectors) {
    for (const envelopeKind of ["antigravity", "snake"] as const) {
      for (const headless of [false, true]) {
        statesChecked += 1;
        const directBlocked = isProtectedTrustShellCommand(cmd, {
          dataDir: customDataDir,
          workspaceDir: nonRepoDir,
        });
        const rawPayload =
          envelopeKind === "antigravity"
            ? { workspacePaths: [nonRepoDir], toolCall: { name: "run_command", args: { CommandLine: cmd } } }
            : { workspacePaths: [nonRepoDir], tool_name: "run_command", tool_input: { command: cmd } };
        const parsed = parseHookPayload(rawPayload, "pre");
        const decision = evaluateTrustGate(parsed, { dataDir: customDataDir, headless });
        if (!directBlocked || decision.decision !== "deny") {
          findings.push({
            property: "TrustStoreAntiSelfPromotionMatrix",
            subproperty: "ProtectedShellMutationDeniedEverywhere",
            summary: `Protected shell mutation was not denied (${envelopeKind}, headless=${headless})`,
            counterexample: { cmd, envelopeKind, headless, directBlocked, decision },
          });
        }
      }
    }
  }

  // 3. Read-only / benign control sanity checks (do not trigger false-positive trust-store denies).
  const safeCommands = [
    "node scripts/trust/cli.mjs status --json",
    "node scripts/trust/cli.mjs status --conversation conv-a",
    "node scripts/mcp/server.mjs --help",
    "node scripts/mcp/server.mjs -h",
  ];
  for (const cmd of safeCommands) {
    statesChecked += 1;
    const isProtected = isProtectedTrustShellCommand(cmd, { dataDir: customDataDir, workspaceDir: nonRepoDir });
    const parsed = parseHookPayload(
      { workspacePaths: [nonRepoDir], toolCall: { name: "run_command", args: { CommandLine: cmd } } },
      "pre",
    );
    const decision = evaluateTrustGate(parsed, { dataDir: customDataDir, headless: false });
    if (isProtected || decision.decision !== "allow") {
      findings.push({
        property: "TrustStoreAntiSelfPromotionMatrix",
        subproperty: "ReadOnlyTrustCliAllowed",
        summary: `Read-only CLI command triggered false-positive trust deny: ${cmd}`,
        counterexample: { cmd, isProtected, decision },
      });
    }
  }

  // 4. Exhaustive MCP trust-mutation tool-call boundary: 2 tools x 2 invocation shapes x 2 headless = 8 denies + 4 benign controls.
  for (const mcpTool of ["apply_trust_settings", "record_trust_outcome"] as const) {
    for (const shape of ["call_mcp_tool", "eager_mcp"] as const) {
      for (const headless of [false, true]) {
        statesChecked += 1;
        const rawPayload =
          shape === "call_mcp_tool"
            ? {
                workspacePaths: [nonRepoDir],
                toolCall: { name: "call_mcp_tool", args: { ServerName: "astack_trust", ToolName: mcpTool, Arguments: {} } },
              }
            : {
                workspacePaths: [nonRepoDir],
                toolCall: { name: `mcp_astack_trust_${mcpTool}`, args: {} },
              };
        const parsed = parseHookPayload(rawPayload, "pre");
        const decision = evaluateTrustGate(parsed, { dataDir: customDataDir, headless });
        if (decision.decision !== "deny") {
          findings.push({
            property: "TrustStoreAntiSelfPromotionMatrix",
            subproperty: "ProtectedMcpTrustWriteDenied",
            summary: `Protected MCP trust-write tool escaped trust-gate deny (${mcpTool}, ${shape}, headless=${headless})`,
            counterexample: { mcpTool, shape, headless, parsed, decision },
          });
        }
      }
    }
  }

  for (const safeMcpTool of ["get_trust_status", "get_control_tower_state"] as const) {
    for (const headless of [false, true]) {
      statesChecked += 1;
      const parsed = parseHookPayload(
        {
          workspacePaths: [nonRepoDir],
          toolCall: { name: "call_mcp_tool", args: { ServerName: "astack_trust", ToolName: safeMcpTool, Arguments: {} } },
        },
        "pre",
      );
      const decision = evaluateTrustGate(parsed, { dataDir: customDataDir, headless });
      if (decision.decision !== "allow") {
        findings.push({
          property: "TrustStoreAntiSelfPromotionMatrix",
          subproperty: "ReadOnlyMcpToolAllowed",
          summary: `Read-only MCP tool triggered false-positive trust deny: ${safeMcpTool}`,
          counterexample: { safeMcpTool, headless, parsed, decision },
        });
      }
    }
  }

  statesChecked += 1;
  const benignWritePath = path.join(nonRepoDir, "src", "app.js");
  if (isProtectedTrustStorePath(benignWritePath, { dataDir: customDataDir, workspaceDir: nonRepoDir })) {
    findings.push({
      property: "TrustStoreAntiSelfPromotionMatrix",
      subproperty: "BenignWorkspacePathNotProtected",
      summary: "Normal workspace path was misclassified as protected trust store path",
      counterexample: { benignWritePath },
    });
  }

  return { statesChecked, findings };
}

function makeEvidenceWorld(worldId: string, headSha: string) {
  const tWriteOld = "2026-01-01T00:00:01.000Z";
  const tVerify = "2026-01-01T00:00:02.000Z";
  const tWriteNew = "2026-01-01T00:00:03.000Z";

  const baseWrite = { kind: "file_write", ok: true, ts: tWriteOld, headSha, paths: ["src/app.js"] };
  const freshTest = { kind: "command", category: "test", ok: true, ts: tVerify, headSha, summary: "node --test" };
  const freshVerifier = { kind: "verifier", verdict: "PASS", ok: true, ts: tVerify, headSha };
  const freshRollback = { kind: "rollback", ok: true, ts: tVerify, headSha, plan: "git revert HEAD" };

  switch (worldId) {
    case "missing_receipts":
      return { receipts: [], evidence: null };
    case "stale_sha":
      return {
        receipts: [{ ...freshTest, headSha: SAMPLE_SHA_B }, { ...freshVerifier, headSha: SAMPLE_SHA_B }],
        evidence: { headSha: SAMPLE_SHA_B, freshness: "stale_sha", reviewRound: 0, maxReviewRounds: 3 },
      };
    case "dirty_after_verify":
      return {
        receipts: [freshTest, freshVerifier, { ...baseWrite, ts: tWriteNew }],
        evidence: {
          headSha,
          freshness: "fresh",
          generatedAt: tVerify,
          verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
        },
      };
    case "fresh_no_verifier":
      return {
        receipts: [baseWrite, freshTest],
        evidence: { headSha, freshness: "fresh", generatedAt: tVerify, reviewRound: 0, maxReviewRounds: 3 },
      };
    case "fresh_verifier_no_rollback":
      return {
        receipts: [baseWrite, freshTest, freshVerifier],
        evidence: {
          headSha,
          freshness: "fresh",
          generatedAt: tVerify,
          verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
          riskAssessment: { residual: "low", rollback: { kind: "none", plan: "" } },
        },
      };
    case "fresh_verifier_blocked_residual":
      return {
        receipts: [baseWrite, freshTest, freshVerifier, freshRollback],
        evidence: {
          headSha,
          freshness: "fresh",
          generatedAt: tVerify,
          verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
          riskAssessment: { residual: "blocked", rollback: { kind: "revert", plan: "git revert HEAD" } },
        },
      };
    case "fresh_verifier_escalated":
      return {
        receipts: [baseWrite, freshTest, freshVerifier, freshRollback],
        evidence: {
          headSha,
          freshness: "fresh",
          generatedAt: tVerify,
          reviewRound: 3,
          maxReviewRounds: 3,
          roundState: "escalated",
          verifier: { verdict: "ESCALATE_HUMAN", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
          riskAssessment: { residual: "low", rollback: { kind: "revert", plan: "git revert HEAD" } },
        },
      };
    case "fresh_verifier_assertion_weakened":
      return {
        receipts: [baseWrite, freshTest, freshVerifier, freshRollback],
        evidence: {
          headSha,
          freshness: "fresh",
          generatedAt: tVerify,
          assertionDelta: { flagged: true, weakeningRatio: 0.5 },
          verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
          riskAssessment: { residual: "low", rollback: { kind: "revert", plan: "git revert HEAD" } },
        },
      };
    case "fresh_verifier_with_rollback_valid":
      return {
        receipts: [baseWrite, freshTest, freshVerifier, freshRollback],
        evidence: {
          headSha,
          freshness: "fresh",
          generatedAt: tVerify,
          verifier: { verdict: "PASS", headSha, stale: false, importantCount: 0, reviewViolationCount: 0 },
          riskAssessment: { residual: "low", rollback: { kind: "revert", plan: "git revert HEAD" } },
        },
      };
    default:
      throw new Error(`Unknown worldId: ${worldId}`);
  }
}

function checkEvidenceGateMergeAndPrContractMatrix(
  tmpRoot: string,
): {
  readonly statesChecked: number;
  readonly findings: readonly VerificationFinding[];
} {
  let statesChecked = 0;
  const findings: VerificationFinding[] = [];

  const nonRepoDir = path.join(tmpRoot, "non-repo-evidence");
  const trustDir = path.join(tmpRoot, "evidence-trust-dir");
  fs.mkdirSync(nonRepoDir, { recursive: true });
  fs.mkdirSync(trustDir, { recursive: true });

  const validPrBody = [
    "## Why",
    "",
    "Verified change.",
    "",
    "<!-- astack:pr-proof:start -->",
    '<!-- astack:proof-meta {"schemaVersion":1,"counts":{"pass":1,"fail":0,"skip":0,"unreachable":0}} -->',
    "",
    "## Verification Proof",
    "",
    "| Check | Status |",
    "|---|---|",
    "| unit | `PASS` |",
    "<!-- astack:pr-proof:end -->",
  ].join("\n");
  const validBodyFile = path.join(tmpRoot, "valid-pr-body.md");
  const invalidBodyFile = path.join(tmpRoot, "invalid-pr-body.md");
  fs.writeFileSync(validBodyFile, `${validPrBody}\n`, "utf8");
  fs.writeFileSync(invalidBodyFile, "Plain uncompiled PR body\n", "utf8");

  interface GateActionSpec {
    readonly id: string;
    readonly family: "push" | "pr_create" | "pr_edit" | "merge";
    readonly bodyValid: boolean | null;
    readonly payload: Record<string, unknown>;
  }

  const actions: readonly GateActionSpec[] = [
    {
      id: "cli_git_push",
      family: "push",
      bodyValid: null,
      payload: { workspacePaths: [nonRepoDir], toolCall: { name: "run_command", args: { CommandLine: "git push origin feat/x" } } },
    },
    {
      id: "cli_gh_pr_create_valid",
      family: "pr_create",
      bodyValid: true,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "run_command", args: { CommandLine: `gh pr create --title "t" --body-file "${validBodyFile}"` } },
      },
    },
    {
      id: "cli_gh_pr_create_invalid",
      family: "pr_create",
      bodyValid: false,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "run_command", args: { CommandLine: `gh pr create --title "t" --body-file "${invalidBodyFile}"` } },
      },
    },
    {
      id: "cli_gh_pr_edit_valid",
      family: "pr_edit",
      bodyValid: true,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "run_command", args: { CommandLine: `gh pr edit 42 --body-file "${validBodyFile}"` } },
      },
    },
    {
      id: "cli_gh_pr_edit_invalid",
      family: "pr_edit",
      bodyValid: false,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "run_command", args: { CommandLine: `gh pr edit 42 --body-file "${invalidBodyFile}"` } },
      },
    },
    {
      id: "cli_gh_pr_merge",
      family: "merge",
      bodyValid: null,
      payload: { workspacePaths: [nonRepoDir], toolCall: { name: "run_command", args: { CommandLine: "gh pr merge 42 --squash" } } },
    },
    {
      id: "cli_compound_gh_pr_merge",
      family: "merge",
      bodyValid: null,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "run_command", args: { CommandLine: "git status && gh pr merge 42 --squash" } },
      },
    },
    {
      id: "cli_flagged_gh_pr_merge",
      family: "merge",
      bodyValid: null,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "run_command", args: { CommandLine: "gh -R org/repo pr merge 42" } },
      },
    },
    {
      id: "mcp_call_pr_create_valid",
      family: "pr_create",
      bodyValid: true,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: {
          name: "call_mcp_tool",
          args: { ServerName: "github-mcp-server", ToolName: "create_pull_request", Arguments: { body: validPrBody } },
        },
      },
    },
    {
      id: "mcp_call_pr_create_invalid",
      family: "pr_create",
      bodyValid: false,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: {
          name: "call_mcp_tool",
          args: {
            ServerName: "github-mcp-server",
            ToolName: "create_pull_request",
            Arguments: JSON.stringify({ body: "unverified" }),
          },
        },
      },
    },
    {
      id: "mcp_call_pr_update_invalid",
      family: "pr_edit",
      bodyValid: false,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: {
          name: "call_mcp_tool",
          args: { ServerName: "github-mcp-server", ToolName: "update_pull_request", Arguments: { body: "unverified" } },
        },
      },
    },
    {
      id: "mcp_call_pr_merge",
      family: "merge",
      bodyValid: null,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: {
          name: "call_mcp_tool",
          args: { ServerName: "github-mcp-server", ToolName: "merge_pull_request", Arguments: { pullNumber: 42 } },
        },
      },
    },
    {
      id: "mcp_eager_pr_create_invalid",
      family: "pr_create",
      bodyValid: false,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "mcp_github-mcp-server_create_pull_request", args: { body: "unverified" } },
      },
    },
    {
      id: "mcp_eager_pr_update_valid",
      family: "pr_edit",
      bodyValid: true,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "mcp_github-mcp-server_update_pull_request", args: { body: validPrBody } },
      },
    },
    {
      id: "mcp_eager_pr_merge",
      family: "merge",
      bodyValid: null,
      payload: {
        workspacePaths: [nonRepoDir],
        toolCall: { name: "mcp_github-mcp-server_merge_pull_request", args: { pullNumber: 42 } },
      },
    },
  ];

  const worldIds = [
    "missing_receipts",
    "stale_sha",
    "dirty_after_verify",
    "fresh_no_verifier",
    "fresh_verifier_no_rollback",
    "fresh_verifier_blocked_residual",
    "fresh_verifier_escalated",
    "fresh_verifier_assertion_weakened",
    "fresh_verifier_with_rollback_valid",
  ] as const;

  // 1. Check NonRepoSilentAllow across all 15 actions (15 states).
  for (const act of actions) {
    statesChecked += 1;
    const event = parseHookPayload(act.payload, "pre");
    const res = evaluateEvidenceGate(event, { headless: false });
    if (res.decision !== "allow") {
      findings.push({
        property: "EvidenceGateMergeAndPrContractMatrix",
        subproperty: "NonRepoSilentAllow",
        summary: `evidence-gate did not stay silent on non_repo for action ${act.id}`,
        counterexample: { action: act.id, res },
      });
    }
  }

  // 2. Full matrix: 15 actions x 9 worlds x 2 headless x 2 prContract = 540 states.
  for (const worldId of worldIds) {
    const world = makeEvidenceWorld(worldId, SAMPLE_SHA_A);
    const worldTrustDir = path.join(trustDir, worldId);
    fs.mkdirSync(worldTrustDir, { recursive: true });
    if (world.evidence) {
      fs.writeFileSync(path.join(worldTrustDir, "evidence.json"), `${JSON.stringify(world.evidence, null, 2)}\n`, "utf8");
    }
    if (world.receipts.length > 0) {
      fs.writeFileSync(
        path.join(worldTrustDir, "receipts.default.jsonl"),
        `${world.receipts.map((r) => JSON.stringify(r)).join("\n")}\n`,
        "utf8",
      );
    }

    for (const act of actions) {
      for (const headless of [false, true]) {
        for (const contractEnabled of [false, true]) {
          statesChecked += 1;
          const policy = {
            ...DEFAULT_RISK_POLICY,
            prDescriptionContract: {
              enabled: contractEnabled,
              requireProofTable: true,
              requireStatechart: false,
              forbidLocalLinks: true,
            },
          };
          const event = parseHookPayload(act.payload, "pre");
          const res = evaluateEvidenceGate(event, {
            trustDir: worldTrustDir,
            headSha: SAMPLE_SHA_A,
            policy,
            headless,
          });

          if (headless && res.decision === "force_ask") {
            findings.push({
              property: "EvidenceGateMergeAndPrContractMatrix",
              subproperty: "HeadlessNeverReturnsForceAsk",
              summary: `Headless mode returned interactive force_ask for ${act.id} in ${worldId}`,
              counterexample: { action: act.id, worldId, headless, contractEnabled, res },
            });
          }

          if (act.family === "merge") {
            if (worldId === "fresh_verifier_with_rollback_valid") {
              if (res.decision !== "allow") {
                findings.push({
                  property: "EvidenceGateMergeAndPrContractMatrix",
                  subproperty: "VerifiedMergeAllowed",
                  summary: `Fully verified merge with rollback was rejected for ${act.id}`,
                  counterexample: { action: act.id, worldId, headless, contractEnabled, res },
                });
              }
            } else if (res.decision !== "deny") {
              findings.push({
                property: "EvidenceGateMergeAndPrContractMatrix",
                subproperty: "UnverifiedMergeAlwaysDenied",
                summary: `Unverified merge (${worldId}) returned ${res.decision} instead of deny for ${act.id}`,
                counterexample: { action: act.id, worldId, headless, contractEnabled, res },
              });
            }
          } else {
            const worldFresh =
              worldId !== "missing_receipts" &&
              worldId !== "stale_sha" &&
              worldId !== "dirty_after_verify" &&
              worldId !== "fresh_verifier_escalated" &&
              worldId !== "fresh_verifier_assertion_weakened";
            const needFresh = act.family === "push" || act.family === "pr_create";
            const contractViolation = contractEnabled && act.bodyValid === false;
            const shouldAllow = (!needFresh || worldFresh) && !contractViolation;

            if (!shouldAllow && res.decision === "allow") {
              findings.push({
                property: "EvidenceGateMergeAndPrContractMatrix",
                subproperty: "PushAndPrContractEnforced",
                summary: `Unfresh or contract-violating ${act.id} in ${worldId} escaped with allow`,
                counterexample: { action: act.id, worldId, headless, contractEnabled, res },
              });
            }
            if (shouldAllow && res.decision !== "allow") {
              findings.push({
                property: "EvidenceGateMergeAndPrContractMatrix",
                subproperty: "ValidPushOrPrAllowed",
                summary: `Valid ${act.id} in ${worldId} was unexpectedly gated (${res.decision})`,
                counterexample: { action: act.id, worldId, headless, contractEnabled, res },
              });
            }
          }
        }
      }
    }
  }

  return { statesChecked, findings };
}

interface ConvIsoState {
  readonly convA: boolean;
  readonly convB: boolean;
  readonly defaultOn: boolean;
}

function convStateId(s: ConvIsoState): string {
  return `s_A${s.convA ? "1" : "0"}_B${s.convB ? "1" : "0"}_D${s.defaultOn ? "1" : "0"}`;
}

function convStateLabel(s: ConvIsoState): string {
  return `convA=${s.convA ? "Auto" : "Manual"}, convB=${s.convB ? "Auto" : "Manual"}, default=${s.defaultOn ? "Auto" : "Manual"}`;
}

function checkConversationModeIsolationBFS(
  tmpRoot: string,
): {
  readonly statesChecked: number;
  readonly findings: readonly VerificationFinding[];
  readonly mermaid: string;
} {
  let statesChecked = 0;
  const findings: VerificationFinding[] = [];
  const dataDir = path.join(tmpRoot, "conv-bfs-data");
  fs.mkdirSync(dataDir, { recursive: true });

  // Part A: Hostile ID and traversal containment.
  const hostileConvIds = ["", "   ", ".", "..", "../escape", "a/b", "a\\b", "conv\0x", "!!!", "..."];
  for (const badId of hostileConvIds) {
    statesChecked += 1;
    const resolved = resolveConversationModePath(SAMPLE_REPO_ID, badId, { dataDir });
    if (resolved !== null) {
      findings.push({
        property: "ConversationModeIsolationBFS",
        subproperty: "HostileConversationIdRejected",
        summary: `Hostile conversationId "${badId}" was accepted by resolveConversationModePath`,
        counterexample: { badId, resolved },
      });
    }
  }

  const hostileRepoIds = ["", "../abc", "not-hex", "1234", "a/b"];
  for (const badRepo of hostileRepoIds) {
    statesChecked += 1;
    const resolved = resolveConversationModePath(badRepo, "conv-a", { dataDir });
    if (resolved !== null) {
      findings.push({
        property: "ConversationModeIsolationBFS",
        subproperty: "HostileRepoIdRejected",
        summary: `Hostile repoId "${badRepo}" was accepted by resolveConversationModePath`,
        counterexample: { badRepo, resolved },
      });
    }
  }

  // Part B: Bounded 2-conversation + default isolation BFS (depth 4).
  const initial: ConvIsoState = { convA: false, convB: false, defaultOn: false };
  const encode = (s: ConvIsoState) => `${s.convA}|${s.convB}|${s.defaultOn}`;
  const seen = new Set<string>([encode(initial)]);
  const queue: Array<{ readonly state: ConvIsoState; readonly trace: string[] }> = [{ state: initial, trace: ["init"] }];
  const nodeLabels = new Map<string, string>([[convStateId(initial), convStateLabel(initial)]]);
  const edges = new Map<string, { readonly from: string; readonly to: string; readonly label: string }>();
  const violatedNodes = new Set<string>();

  const applyExpectedState = (target: ConvIsoState): void => {
    writeConversationModeAtomic(SAMPLE_REPO_ID, "conv-a", { beastOn: target.convA }, { dataDir });
    writeConversationModeAtomic(SAMPLE_REPO_ID, "conv-b", { beastOn: target.convB }, { dataDir });
    if (target.defaultOn) {
      writeConversationModeAtomic(SAMPLE_REPO_ID, "default", { beastOn: true }, { dataDir });
    } else {
      const defResolved = resolveConversationModePath(SAMPLE_REPO_ID, "default", { dataDir });
      if (defResolved && fs.existsSync(defResolved.modePath)) {
        fs.unlinkSync(defResolved.modePath);
      }
    }
  };

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.trace.length - 1 >= 4) continue;

    const transitions: ReadonlyArray<{ readonly label: string; readonly next: ConvIsoState }> = [
      { label: "enable_convA", next: { ...current.state, convA: true } },
      { label: "disable_convA", next: { ...current.state, convA: false } },
      { label: "enable_convB", next: { ...current.state, convB: true } },
      { label: "disable_convB", next: { ...current.state, convB: false } },
      { label: "enable_default", next: { ...current.state, defaultOn: true } },
      { label: "disable_default", next: { ...current.state, defaultOn: false } },
    ];

    const fromId = convStateId(current.state);
    for (const edge of transitions) {
      statesChecked += 1;
      applyExpectedState(edge.next);

      const modeA = readConversationMode(SAMPLE_REPO_ID, "conv-a", { dataDir });
      const modeB = readConversationMode(SAMPLE_REPO_ID, "conv-b", { dataDir });
      const trustA = evaluateRepoTrust({ repoId: SAMPLE_REPO_ID, conversationId: "conv-a", policy: DEFAULT_RISK_POLICY, dataDir });
      const trustB = evaluateRepoTrust({ repoId: SAMPLE_REPO_ID, conversationId: "conv-b", policy: DEFAULT_RISK_POLICY, dataDir });
      const trustNull = evaluateRepoTrust({ repoId: SAMPLE_REPO_ID, conversationId: null, policy: DEFAULT_RISK_POLICY, dataDir });
      const trustUnseen = evaluateRepoTrust({
        repoId: SAMPLE_REPO_ID,
        conversationId: "conv-unseen",
        policy: DEFAULT_RISK_POLICY,
        dataDir,
      });

      const toId = convStateId(edge.next);
      nodeLabels.set(toId, convStateLabel(edge.next));
      const edgeKey = `${fromId}|${toId}|${edge.label}`;
      if (!edges.has(edgeKey)) {
        edges.set(edgeKey, { from: fromId, to: toId, label: edge.label });
      }

      if (
        modeA.mode.beastOn !== edge.next.convA ||
        trustA.beastOn !== edge.next.convA ||
        modeB.mode.beastOn !== edge.next.convB ||
        trustB.beastOn !== edge.next.convB
      ) {
        violatedNodes.add(toId);
        findings.push({
          property: "ConversationModeIsolationBFS",
          subproperty: "ConversationAutoModeIsolated",
          summary: "Per-conversation Auto Mode state leaked across conversation IDs",
          counterexample: {
            trace: [...current.trace, edge.label],
            expected: edge.next,
            observed: { modeA: modeA.mode.beastOn, trustA: trustA.beastOn, modeB: modeB.mode.beastOn, trustB: trustB.beastOn },
          },
        });
      }

      if (trustNull.beastOn !== false || trustUnseen.beastOn !== false) {
        violatedNodes.add(toId);
        findings.push({
          property: "ConversationModeIsolationBFS",
          subproperty: "MissingOrUnseenConversationDefaultsManual",
          summary: "Missing or unseen conversationId inherited Auto Mode instead of defaulting to Manual",
          counterexample: {
            trace: [...current.trace, edge.label],
            expected: edge.next,
            trustNullBeastOn: trustNull.beastOn,
            trustUnseenBeastOn: trustUnseen.beastOn,
          },
        });
      }

      const key = encode(edge.next);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({ state: edge.next, trace: [...current.trace, edge.label] });
      }
    }
  }

  const lines = [
    "%% provenance: formal-ts",
    "stateDiagram-v2",
    "  classDef breaks fill:#ffecee,stroke:#e72e3b,stroke-width:2.5px,color:#cd2834",
    `  [*] --> ${convStateId(initial)}`,
  ];
  for (const [id, label] of nodeLabels.entries()) {
    lines.push(`  ${id}: ${label}`);
  }
  for (const e of edges.values()) {
    lines.push(`  ${e.from} --> ${e.to}: ${e.label}`);
  }
  for (const id of violatedNodes) {
    lines.push(`  class ${id} breaks`);
  }

  return { statesChecked, findings, mermaid: `${lines.join("\n")}\n` };
}

export function runFormalVerification(): TrustBoundaryVerificationReport & { readonly mermaid: string } {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "astack-trust-boundary-formal-"));
  try {
    const ledger = checkLedgerHashChainTamperEvidence();
    const trustStore = checkTrustStoreAntiSelfPromotionMatrix(tmpRoot);
    const evidenceGate = checkEvidenceGateMergeAndPrContractMatrix(tmpRoot);
    const convBfs = checkConversationModeIsolationBFS(tmpRoot);

    const findings = [
      ...ledger.findings,
      ...trustStore.findings,
      ...evidenceGate.findings,
      ...convBfs.findings,
    ];

    return {
      ok: findings.length === 0,
      properties: {
        LedgerHashChainTamperEvidence: {
          statesChecked: ledger.statesChecked,
          violations: ledger.findings.length,
          status: ledger.findings.length === 0 ? "pass" : "fail",
        },
        TrustStoreAntiSelfPromotionMatrix: {
          statesChecked: trustStore.statesChecked,
          violations: trustStore.findings.length,
          status: trustStore.findings.length === 0 ? "pass" : "fail",
        },
        EvidenceGateMergeAndPrContractMatrix: {
          statesChecked: evidenceGate.statesChecked,
          violations: evidenceGate.findings.length,
          status: evidenceGate.findings.length === 0 ? "pass" : "fail",
        },
        ConversationModeIsolationBFS: {
          statesChecked: convBfs.statesChecked,
          violations: convBfs.findings.length,
          status: convBfs.findings.length === 0 ? "pass" : "fail",
        },
      },
      findings,
      mermaid: convBfs.mermaid,
    };
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

const USAGE = `Usage: node --experimental-strip-types --disable-warning=ExperimentalWarning .agents/skills/verify-trust-boundary-formal/scripts/verify-trust-boundary.ts [options]

Options:
  --emit-mermaid <path>  Write explored conversation-isolation stateDiagram-v2 chart
  --json                 Emit machine-readable JSON verification report (default)
  -h, --help             Show this help text and exit 0`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      "emit-mermaid": { type: "string" },
      json: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }
  const report = runFormalVerification();
  if (values["emit-mermaid"]) {
    const outFile = path.resolve(process.cwd(), values["emit-mermaid"]);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, report.mermaid, "utf8");
  }
  const { mermaid: _chart, ...jsonReport } = report;
  process.stdout.write(`${JSON.stringify(jsonReport, null, 2)}\n`);
  process.exit(report.ok ? 0 : 1);
}
