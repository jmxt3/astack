export type TrustCategory =
  | "docs"
  | "tests"
  | "ui"
  | "skills"
  | "tooling"
  | "core"
  | "governance";

export type TrustOutcome =
  | "clean"
  | "plan_accepted"
  | "approved_with_edits"
  | "plan_revised"
  | "follow_up_fix"
  | "human_override"
  | "reverted"
  | "trunk_broken";

export type RiskResidual = "low" | "medium" | "high" | "blocked";

export type PromotionMode = "manual" | "auto";

export type AutonomyActionClass =
  | "local_write"
  | "local_exec"
  | "push_branch"
  | "open_pr"
  | "merge"
  | "deploy"
  | "external_message"
  | "destructive";

export const TRUST_CATEGORIES: readonly TrustCategory[];

export const DEFAULT_RISK_POLICY: Record<string, unknown>;

export const LEVEL_THRESHOLDS: Readonly<Record<1 | 2 | 3, Record<string, number>>>;

export type EnrollmentReason =
  | "missing_policy"
  | "uncommitted_policy"
  | "branch_only_policy"
  | "pending_remote_sync"
  | "invalid_base_policy"
  | "no_base_ref";

export interface EnrollmentDiagnostics {
  readonly reason: EnrollmentReason;
  readonly baseRef: string | null;
  readonly localBaseRef: string | null;
  readonly currentBranch: string | null;
  readonly workingTreePresent: boolean;
  readonly workingTreeError: string | null;
  readonly baseError: string | null;
  readonly hint: string;
}

export type WorkspaceScope =
  | {
      readonly kind: "non_repo";
      readonly repoRoot: null;
      readonly gitDir: null;
      readonly commonDir: null;
      readonly repoId: null;
    }
  | {
      readonly kind: "git_unregistered";
      readonly repoRoot: string;
      readonly gitDir: string;
      readonly commonDir: string;
      readonly repoId: string;
      readonly baseRef?: string | null;
      readonly enrollment?: EnrollmentDiagnostics | null;
    }
  | {
      readonly kind: "enrolled_repo";
      readonly repoRoot: string;
      readonly gitDir: string;
      readonly commonDir: string;
      readonly repoId: string;
      readonly baseRef: string;
    };

export interface ReceiptEntry {
  readonly kind?: string;
  readonly headSha?: string | null;
  readonly paths?: readonly string[];
  readonly ts?: string;
  readonly ok?: boolean;
}

export interface EvidenceSnapshot {
  readonly headSha?: string | null;
  readonly generatedAt?: string | null;
  readonly autoMergeEligible?: boolean;
  readonly autoMerge?: {
    readonly eligible?: boolean;
    readonly mode?: string;
    readonly label?: string;
    readonly reason?: string;
  } | null;
  readonly trustContext?: {
    readonly enrolled?: boolean;
    readonly scopeKind?: string;
    readonly category?: TrustCategory;
    readonly categoryLabel?: string;
    readonly level?: number;
    readonly earnedLevel?: number;
    readonly ceiling?: number;
    readonly maxCeiling?: number;
    readonly score?: number;
    readonly brier?: number;
    readonly clean?: number;
    readonly edited?: number;
    readonly reverted?: number;
    readonly merges?: number;
    readonly totalOutcomes?: number;
    readonly beastOn?: boolean;
    readonly promotionMode?: PromotionMode;
    readonly frozen?: boolean;
    readonly requiredMergeLevel?: number | null;
    readonly minMergesForL3?: number;
    readonly minScoreForL3?: number;
    readonly mergesRemainingForL3?: number | null;
  } | null;
  readonly riskAssessment?: {
    readonly headSha?: string | null;
    readonly category?: string | null;
    readonly score?: number | null;
    readonly predictedAt?: string | null;
  } | null;
}

export interface LedgerEntry {
  readonly ts: string;
  readonly repoId: string;
  readonly category: TrustCategory;
  readonly headSha: string;
  readonly prNumber: number | null;
  readonly outcome: TrustOutcome;
  readonly y: number;
  readonly predictedR: number;
  readonly source: string;
  readonly note: string;
  readonly prevHash: string;
}

export interface LedgerReadResult {
  readonly ok: boolean;
  readonly chainValid: boolean;
  readonly brokenAtLine: number | null;
  readonly reason: string | null;
  readonly entries: readonly LedgerEntry[];
  readonly ledgerPath: string | null;
}

export function resolveWorkspaceScope(
  workspaceDir: string,
  options?: { readonly baseRef?: string; readonly checkEnrollment?: boolean }
): WorkspaceScope;

export function loadRiskPolicy(
  workspaceDir: string,
  options?: { readonly baseRef?: string }
): {
  readonly present: boolean;
  readonly path: string | null;
  readonly policy: Record<string, unknown>;
  readonly error?: string | null;
};

export function resolveTrustDir(event: {
  readonly workspaceDir?: string;
  readonly artifactDir?: string;
}): string | null;

export function readHeadShaFast(workspaceDir: string): string | null;

export function readMergedReceipts(trustDir: string | null): readonly ReceiptEntry[];

export function readEvidenceSnapshot(
  trustDir: string | null
): EvidenceSnapshot | null;

export function readOutcomeLedger(
  repoId: string,
  options?: { readonly dataDir?: string | null }
): LedgerReadResult;

export function classifyDominantCategory(
  paths: readonly string[]
): TrustCategory;

export function classifyObservedOutcome(args?: {
  readonly reverted?: boolean;
  readonly trunkBroken?: boolean;
  readonly rejected?: boolean;
  readonly followUpFix?: boolean;
  readonly changesRequested?: boolean;
  readonly branchCommitShas?: readonly string[];
  readonly agentReceiptShas?: readonly string[];
}): {
  readonly outcome: TrustOutcome;
  readonly y: number;
  readonly reason: string;
};

export function recordOutcomeWithTrustSync(args: {
  readonly workspaceDir: string;
  readonly scope?: WorkspaceScope;
  readonly policy?: Record<string, unknown>;
  readonly category: TrustCategory;
  readonly outcome: TrustOutcome;
  readonly headSha: string;
  readonly predictedR?: number;
  readonly prNumber?: number | null;
  readonly source?: string;
  readonly note?: string;
  readonly dedupeOutcomes?: readonly TrustOutcome[] | null;
  readonly now?: string;
  readonly dataDir?: string | null;
  readonly conversationId?: string | null;
}): {
  readonly duplicate: boolean;
  readonly entry: LedgerEntry;
  readonly ledgerPath: string;
  readonly entryHash: string | null;
  readonly trust: Record<string, unknown>;
};

export interface ConversationMode {
  readonly schemaVersion: 1;
  readonly conversationId: string | null;
  readonly beastOn: boolean;
  readonly updatedAt: string | null;
}

export function resolveConversationModePath(
  repoId: string,
  conversationId: string | null | undefined,
  options?: { readonly dataDir?: string | null }
): {
  readonly storeDir: string;
  readonly sessionsDir: string;
  readonly safeId: string;
  readonly modePath: string;
} | null;

export function readConversationMode(
  repoId: string,
  conversationId: string | null | undefined,
  options?: { readonly dataDir?: string | null }
): {
  readonly present: boolean;
  readonly parseError: string | null;
  readonly conversationId: string | null;
  readonly modePath: string | null;
  readonly mode: ConversationMode;
};

export function writeConversationModeAtomic(
  repoId: string,
  conversationId: string,
  patch: { readonly beastOn?: boolean },
  options?: {
    readonly dataDir?: string | null;
    readonly now?: string;
    readonly alreadyLocked?: boolean;
  }
): {
  readonly mode: ConversationMode;
  readonly modePath: string;
};

export function appendSettingsAuditEntry(args: {
  readonly repoId: string;
  readonly action: string;
  readonly source?: string;
  readonly detail?: Record<string, unknown>;
  readonly dataDir?: string | null;
  readonly now?: string;
  readonly alreadyLocked?: boolean;
}): {
  readonly entry: Record<string, unknown>;
  readonly auditPath: string;
};

export function rotateBrokenSettingsAudit(args: {
  readonly repoId: string;
  readonly reason?: string;
  readonly dataDir?: string | null;
  readonly now?: string;
  readonly force?: boolean;
}): {
  readonly repaired: boolean;
  readonly chainValid: boolean;
  readonly reason: string | null;
  readonly archivedPath: string | null;
  readonly archivedFile: string | null;
  readonly priorTailHash: string;
  readonly entry: Record<string, unknown> | null;
  readonly auditPath: string;
};

export function applyTrustSettingsAction(args: {
  readonly repoId: string;
  readonly conversationId?: string | null;
  readonly policy?: Record<string, unknown>;
  readonly action: Record<string, unknown>;
  readonly source?: string;
  readonly dataDir?: string | null;
  readonly workspaceDir?: string | null;
  readonly meta?: Record<string, unknown> | null;
  readonly now?: string;
}): {
  readonly settings: Record<string, unknown>;
  readonly settingsPath: string;
  readonly mode?: ConversationMode;
  readonly modePath?: string;
  readonly trust: Record<string, unknown>;
};

export function evaluateRepoTrust(args: {
  readonly repoId: string;
  readonly conversationId?: string | null;
  readonly policy?: Record<string, unknown>;
  readonly dataDir?: string | null;
  readonly includeHistory?: boolean;
  readonly nowMs?: number;
}): {
  readonly conversationId: string | null;
  readonly modePath: string | null;
  readonly chainValid: boolean;
  readonly frozen: boolean;
  readonly beastOn: boolean;
  readonly totalOutcomes: number;
  readonly recurringPatterns?: readonly {
    readonly phrase: string;
    readonly count: number;
    readonly categories: readonly TrustCategory[];
    readonly sampleNotes: readonly string[];
  }[];
  readonly categories: Readonly<
    Record<
      TrustCategory,
      {
        readonly id: TrustCategory;
        readonly level: number;
        readonly earnedLevel: number;
        readonly score: number;
        readonly weeklyDelta: number;
        readonly clean: number;
        readonly edited: number;
        readonly reverted: number;
        readonly lastRevertAt: string | null;
        readonly revertCooldownDaysRemaining: number;
        readonly history?: readonly {
          readonly ts: string;
          readonly outcome: TrustOutcome;
          readonly y: number;
          readonly score: number;
          readonly note: string;
          readonly prNumber: number | null;
        }[];
      }
    >
  >;
};

export function recordReceipt(
  event: Record<string, unknown>,
  options?: {
    readonly trustDir?: string;
    readonly headSha?: string;
    readonly now?: string;
  }
): Record<string, unknown> | null;

export interface CategoryTrustState {
  readonly id: TrustCategory;
  readonly label: string;
  readonly level: number;
  readonly earnedLevel: number;
  readonly ceiling: number;
  readonly maxCeiling: number;
  readonly score: number;
  readonly weeklyDelta: number;
  readonly brier: number;
  readonly clean: number;
  readonly edited: number;
  readonly reverted: number;
  readonly merges: number;
  readonly totalOutcomes: number;
  readonly idleDays: number;
  readonly lastRevertAt: string | null;
  readonly revertCooldownDaysRemaining: number;
  readonly missedAudit: boolean;
  readonly policyReset: boolean;
  readonly promoReady: boolean;
  readonly eligibleNextLevel: number | null;
  readonly frozen: boolean;
  readonly history?: readonly {
    readonly ts: string;
    readonly outcome: TrustOutcome;
    readonly y: number;
    readonly score: number;
    readonly note: string;
    readonly prNumber: number | null;
  }[];
}

export function resolveEffectiveAutonomy(
  policy?: Record<string, unknown>,
  settings?: Record<string, unknown> | null
): {
  readonly promotionMode: PromotionMode;
  readonly promotionLockedByPolicy: boolean;
  readonly ceilings: Readonly<Record<TrustCategory, number>>;
  readonly maxCeilings: Readonly<Record<TrustCategory, number>>;
  readonly maxBrierScore: number;
  readonly auditSampleRate: number;
};

export function evaluateCategoryState(args?: {
  readonly category: TrustCategory;
  readonly entries?: readonly (Partial<LedgerEntry> & {
    readonly sampledAudit?: boolean;
    readonly auditCompleted?: boolean | null;
  })[];
  readonly ceiling?: number;
  readonly maxCeiling?: number;
  readonly promotionMode?: PromotionMode;
  readonly confirmedLevel?: number;
  readonly maxBrierScore?: number;
  readonly policyReset?: boolean;
  readonly policyResetAtTs?: string | number | null;
  readonly chainValid?: boolean;
  readonly includeHistory?: boolean;
  readonly nowMs?: number;
}): CategoryTrustState;

export function evaluateDecisionTable(args?: {
  readonly action: AutonomyActionClass | string;
  readonly residual: RiskResidual;
  readonly trustLevel: number;
  readonly category: TrustCategory;
  readonly trustScore?: number;
  readonly riskScore?: number;
  readonly signals?: readonly unknown[];
  readonly beastOn?: boolean;
  readonly policy?: Record<string, unknown>;
  readonly headless?: boolean;
  readonly isOwnRevert?: boolean;
}): {
  readonly decision: "auto_approve" | "allow" | "ask" | "force_ask" | "deny";
  readonly requiredLevel: number | null;
  readonly reason: string | null;
  readonly viaLegacyShim: boolean;
};

export interface DossierViewModel {
  readonly header: {
    readonly riskTier: number;
    readonly riskLabel: string;
    readonly freshness: string;
    readonly freshnessTone: "ok" | "warn" | "err";
    readonly shortHead: string;
    readonly reviewRound: number;
    readonly maxReviewRounds: number;
    readonly roundState: string;
  };
  readonly decision: {
    readonly mode: "defect_blocked" | "stale_evidence" | "ready_to_ship" | "policy_gate";
    readonly tone: "ok" | "warn" | "err";
    readonly badge: string;
    readonly headline: string;
    readonly why: string;
    readonly next: string;
    readonly inherentScore: number;
    readonly residualScore: number;
    readonly residual: string;
    readonly primaryAction: { readonly id: string; readonly label: string };
  };
  readonly trustSummary?: Record<string, unknown> | null;
  readonly intentStrip: {
    readonly declared: boolean;
    readonly goal: string | null;
    readonly inScope: boolean | null;
    readonly driftedCount: number;
    readonly rollbackPlan: string;
  };
  readonly assertionSummary: {
    readonly added: number;
    readonly removed: number;
    readonly net: number;
    readonly weakeningRatio: number;
    readonly maxAllowedRatio: number;
    readonly flagged: boolean;
    readonly flaggedFiles: readonly { readonly path: string; readonly line: number; readonly uri: string | null }[];
  };
  readonly signals: readonly Record<string, unknown>[];
  readonly guardrails: readonly Record<string, unknown>[];
  readonly reading: {
    readonly totalFiles: number;
    readonly totalAdditions: number;
    readonly totalDeletions: number;
    readonly reviewFirst: readonly Record<string, unknown>[];
    readonly remainingClusters: readonly Record<string, unknown>[];
    readonly remainingFileCount: number;
  };
  readonly verifier: Record<string, unknown>;
  readonly proveTest: Record<string, unknown>;
  readonly critic: Record<string, unknown>;
  readonly security: Record<string, unknown>;
  readonly reviewSummary: {
    readonly attachedAxesCount: number;
    readonly blockingCount: number;
    readonly advisoryCount: number;
    readonly totalCount: number;
    readonly hasStaleAxis: boolean;
    readonly axes: Record<string, Record<string, unknown>>;
    readonly items: readonly Record<string, unknown>[];
  };
  readonly backPressure: {
    readonly factoryEnabled: boolean;
    readonly pendingHumanReviews: number | null;
    readonly maxPendingHumanReviews: number;
    readonly queueFull: boolean;
  };
  readonly actions: Record<string, unknown>;
}

export function validateCritiqueDocument(doc: unknown): readonly string[];

export function buildDossierViewModel(args: {
  readonly evidence: Record<string, unknown>;
  readonly findingsDoc?: Record<string, unknown> | null;
  readonly critiqueDoc?: Record<string, unknown> | null;
  readonly securityFindingsDoc?: Record<string, unknown> | null;
  readonly prReviewUri?: string | null;
}): DossierViewModel | null;

export function buildEnrichedDossierViewModel(args?: {
  readonly workspaceDir?: string;
  readonly result?: Record<string, unknown> | null;
  readonly findingsDoc?: Record<string, unknown> | null;
  readonly critiqueDoc?: Record<string, unknown> | null;
  readonly securityFindingsDoc?: Record<string, unknown> | null;
  readonly artifactDir?: string | null;
}): {
  readonly evidence: Record<string, unknown>;
  readonly findingsDoc: Record<string, unknown> | null;
  readonly critiqueDoc: Record<string, unknown> | null;
  readonly securityFindingsDoc: Record<string, unknown> | null;
  readonly prReviewUri: string | null;
  readonly viewModel: DossierViewModel | null;
};

export function isTestFilePath(relPath: string): boolean;

export function findLatestFreshProveTestReceipt(
  receipts?: readonly Record<string, unknown>[],
  options?: {
    readonly headSha?: string | null;
    readonly priorEvidence?: Record<string, unknown> | null;
  },
): Record<string, unknown> | null;

export type ProveTestStatus = "PROVEN" | "FAILED" | "INCONCLUSIVE" | "MISCONFIGURED";

export interface ProveTestOptions {
  readonly cwd?: string;
  readonly baseRef?: string | null;
  readonly headRef?: string;
  readonly testPaths?: readonly string[];
  readonly command: readonly string[] | string;
  readonly timeoutMs?: number;
}

export interface ProveTestResult {
  readonly status: ProveTestStatus;
  readonly exitCode: 0 | 1 | 2 | 3;
  readonly baseRef: string | null;
  readonly baseSha: string | null;
  readonly headSha: string | null;
  readonly implPaths: readonly string[];
  readonly testPaths: readonly string[];
  readonly revertedNewFiles: readonly string[];
  readonly command: readonly string[];
  readonly testExitCode: number | null;
  readonly reason: string;
  readonly stdout: string;
  readonly stderr: string;
  readonly durationMs: number;
  readonly checkedAt: string;
}

export function classifyTestPaths(
  changedPaths?: readonly string[],
  explicitTestPaths?: readonly string[],
): {
  readonly testPaths: readonly string[];
  readonly implPaths: readonly string[];
};

export function classifyRevertFailure(args?: {
  readonly exitCode: number;
  readonly stdout?: string;
  readonly stderr?: string;
  readonly revertedNewFiles?: readonly string[];
}): {
  readonly status: "PROVEN" | "FAILED" | "INCONCLUSIVE";
  readonly reason: string;
};

export function runProveTest(options?: ProveTestOptions): ProveTestResult;

export function recordProveTestReceipt(args?: {
  readonly trustDir: string;
  readonly conversationId?: string;
  readonly result: ProveTestResult;
  readonly now?: string;
}): Record<string, unknown> | null;

export function writeEvidenceSnapshotAtomic(
  trustDir: string,
  snapshot: Record<string, unknown>
): string;
