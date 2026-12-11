import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadCommandCatalog } from "../../sidecars/astack_timeline/command-catalog.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");

const DEFAULT_COMMAND_CATALOG_PATH = path.join(REPO_ROOT, "sidecars", "astack_timeline", "command-catalog.json");
const DEFAULT_SCRIPT_CATALOG_PATH = path.join(REPO_ROOT, "scripts", "catalog.json");
const DEFAULT_NATIVE_COMMANDS_PATH = path.join(REPO_ROOT, "skills", "astack-mode", "references", "native-commands.json");

export const COMMAND_CATALOG_PATHS = Object.freeze([
  DEFAULT_COMMAND_CATALOG_PATH,
  DEFAULT_SCRIPT_CATALOG_PATH,
  DEFAULT_NATIVE_COMMANDS_PATH,
]);

export const DEFAULT_H2_POLICY = Object.freeze({
  autoSkills: "send",
  manualOnlySkills: "copy_only",
  nativeHarness: "send",
});

const ALLOWED_H2_MODES = new Set(["send", "copy_only"]);
let cachedDefaultManualOnlySet = null;

function normalizeH2Policy(h2Policy) {
  return {
    autoSkills: ALLOWED_H2_MODES.has(h2Policy?.autoSkills) ? h2Policy.autoSkills : DEFAULT_H2_POLICY.autoSkills,
    manualOnlySkills: ALLOWED_H2_MODES.has(h2Policy?.manualOnlySkills)
      ? h2Policy.manualOnlySkills
      : DEFAULT_H2_POLICY.manualOnlySkills,
    nativeHarness: ALLOWED_H2_MODES.has(h2Policy?.nativeHarness)
      ? h2Policy.nativeHarness
      : DEFAULT_H2_POLICY.nativeHarness,
  };
}

function getDefaultManualOnlySet() {
  if (cachedDefaultManualOnlySet) return cachedDefaultManualOnlySet;
  const set = new Set();
  if (fs.existsSync(DEFAULT_SCRIPT_CATALOG_PATH)) {
    const raw = JSON.parse(fs.readFileSync(DEFAULT_SCRIPT_CATALOG_PATH, "utf8"));
    for (const name of raw?.manualOnlySkills ?? []) {
      set.add(String(name));
    }
  }
  cachedDefaultManualOnlySet = set;
  return set;
}

function extractSlashCommandRoots(text) {
  const roots = [];
  const re = /(?:^|\s)\/([a-z][a-z0-9_-]*)/gi;
  let match;
  while ((match = re.exec(String(text || ""))) !== null) {
    roots.push(match[1].toLowerCase());
  }
  return roots;
}

const PLACEHOLDER_RE = /<[^>\s][^>]*>/;
const INVOCABLE_KINDS = new Set(["skill", "native", "playbook"]);
const STAGE_IDS = ["setup", "plan", "build", "review", "ship", "anytime"];

const INSTANT_COMMANDS = new Set([
  "/setup-astack",
  "/maintain-verification-skill",
  "/maintain-formal-verification-skill",
  "/astack-help",
  "/recall",
  "/deslop",
  "/no-comments",
  "/control-ui",
  "/control-cli",
  "/design-audit",
  "/benchmark-checklist",
  "/show-me-your-work",
  "/pre-pr",
  "/review-pr",
  "/security-audit",
  "/blast-radius",
  "/audit-architecture",
  "/reflect",
  "/compact",
  "/astack-mode open the pr",
  "/astack-mode babysit",
  "/astack-mode land the stack",
  "/astack-mode release-and-postmortem",
  "/astack-mode prune worktrees",
]);

const EXTRA_STAGE_FALLBACK = {
  "/review-pr": "review",
  "/beast-mode": "setup",
  "/agy-customizations": "anytime",
  "/antigravity-guide": "anytime",
  "/generative_ui": "anytime",
  "/mcp-app-development": "anytime",
  "/plugin": "anytime",
};

/**
 * Maps a 6-stage AStack Workbench stage label or short id to a canonical catalog stage id.
 */
export function mapWorkbenchStageToCatalogId(stage) {
  const s = String(stage ?? "").trim().toLowerCase();
  if (!s) return "build";
  if (s === "setup" || s.includes("setup")) return "setup";
  if (s === "anytime") return "anytime";
  if (s === "ship" || s.startsWith("6.") || s.includes("visual pr") || s.includes("merge")) return "ship";
  if (s === "review" || s.startsWith("5.") || s.includes("live proof") || s.includes("ai review") || s.includes("pre-pr")) {
    return "review";
  }
  if (s === "plan" || s.startsWith("1.") || s.startsWith("2.") || s.includes("understand") || s.includes("plan") || s.includes("investigate")) {
    return "plan";
  }
  if (s === "build" || s.startsWith("3.") || s.startsWith("4.") || s.includes("build") || s.includes("clean") || s.includes("prove")) {
    return "build";
  }
  return "build";
}

function loadPolicyContext({ scriptCatalogPath, nativeCommandsPath, h2Policy }) {
  let manualOnlySet;
  if (scriptCatalogPath === DEFAULT_SCRIPT_CATALOG_PATH) {
    manualOnlySet = getDefaultManualOnlySet();
  } else {
    manualOnlySet = new Set();
    if (fs.existsSync(scriptCatalogPath)) {
      const raw = JSON.parse(fs.readFileSync(scriptCatalogPath, "utf8"));
      for (const name of raw?.manualOnlySkills ?? []) {
        manualOnlySet.add(String(name));
      }
    }
  }
  const nativeExamples = new Map();
  if (fs.existsSync(nativeCommandsPath)) {
    const raw = JSON.parse(fs.readFileSync(nativeCommandsPath, "utf8"));
    for (const cmd of raw?.commands ?? []) {
      if (cmd?.command && cmd.backing?.exampleLine) {
        nativeExamples.set(cmd.command, cmd.backing.exampleLine);
      }
    }
  }
  return {
    manualOnlySet,
    nativeExamples,
    h2Policy: normalizeH2Policy(h2Policy),
  };
}

function slugId(prefix, raw) {
  return `${prefix}-${String(raw || "cmd").replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}`;
}

/**
 * Classifies one invocable command or preset into an explicit direct-chat dispatch contract.
 */
export function classifyCommandDispatch(entry, context) {
  if (!entry || entry.invocable === false || !INVOCABLE_KINDS.has(entry.kind)) {
    return null;
  }
  const command = String(entry.command || "").trim();
  if (!command) return null;

  let defaultPrompt = typeof entry.defaultPrompt === "string" ? entry.defaultPrompt : "";
  if (!defaultPrompt) {
    const nativeExample = entry.kind === "native" ? context?.nativeExamples?.get(command) : null;
    if (nativeExample) {
      defaultPrompt = nativeExample;
    } else if (INSTANT_COMMANDS.has(command)) {
      defaultPrompt = command;
    } else {
      defaultPrompt = `${command} `;
    }
  }

  const manualOnlySet =
    context?.manualOnlySet instanceof Set ? context.manualOnlySet : getDefaultManualOnlySet();
  const rootFromToken = (tok) => {
    const trimmed = String(tok || "").trim();
    return (trimmed.startsWith("/") ? trimmed.slice(1).split(/\s+/)[0] : trimmed).toLowerCase();
  };
  const referencedRoots = new Set([
    rootFromToken(command),
    ...(Array.isArray(entry.commands) ? entry.commands.map(rootFromToken) : []),
    ...extractSlashCommandRoots(defaultPrompt),
  ]);
  const manualOnly = [...referencedRoots].some((root) => root && manualOnlySet.has(root));

  const hasPlaceholder = PLACEHOLDER_RE.test(defaultPrompt);
  const normalizedPolicy = normalizeH2Policy(context?.h2Policy);
  const isCopyOnly =
    (manualOnly && normalizedPolicy.manualOnlySkills === "copy_only") ||
    (entry.kind === "native" && normalizedPolicy.nativeHarness === "copy_only") ||
    (!manualOnly && entry.kind !== "native" && normalizedPolicy.autoSkills === "copy_only");

  let dispatchMode;
  if (isCopyOnly) {
    dispatchMode = "copy_only";
  } else if (hasPlaceholder) {
    dispatchMode = "compose";
  } else if (entry.isPreset === true) {
    dispatchMode = "instant";
  } else {
    dispatchMode = INSTANT_COMMANDS.has(command) ? "instant" : "compose";
  }

  return {
    id: entry.id || slugId("cmd", command),
    command,
    label: entry.label || command,
    description: entry.description || "",
    kind: entry.kind,
    manualOnly,
    dispatchMode,
    defaultPrompt,
    hasPlaceholder,
  };
}

function classifyPreset(preset, catalog, policyCtx, prefix) {
  const cmdHint =
    preset.command ||
    (Array.isArray(preset.commands)
      ? preset.commands.find(
          (c) => catalog.commandDocs[c]?.invocable !== false && INVOCABLE_KINDS.has(catalog.commandDocs[c]?.kind),
        )
      : null);
  const docEntry = cmdHint ? catalog.commandDocs[cmdHint] : null;
  if (!cmdHint || !docEntry || docEntry.invocable === false || !INVOCABLE_KINDS.has(docEntry.kind)) {
    return null;
  }
  return classifyCommandDispatch(
    {
      id: `${prefix}-${preset.id || slugId("p", preset.label || cmdHint)}`,
      command: cmdHint,
      commands: Array.isArray(preset.commands) ? preset.commands : undefined,
      label: preset.label || preset.title || cmdHint,
      description: preset.how || preset.summary || preset.condition || docEntry.description || "",
      kind: docEntry.kind,
      invocable: docEntry.invocable,
      docsPath: docEntry.docsPath || null,
      defaultPrompt: preset.prompt || "",
      isPreset: true,
    },
    policyCtx,
  );
}

/**
 * Builds the canonical AStack Workbench command launcher payload from the single validated command catalog.
 */
export function buildCommandLauncherPayload({
  stage = null,
  h2Policy = DEFAULT_H2_POLICY,
  catalogPath = DEFAULT_COMMAND_CATALOG_PATH,
  scriptCatalogPath = DEFAULT_SCRIPT_CATALOG_PATH,
  nativeCommandsPath = DEFAULT_NATIVE_COMMANDS_PATH,
} = {}) {
  const catalog = loadCommandCatalog(catalogPath);
  const policyCtx = loadPolicyContext({ scriptCatalogPath, nativeCommandsPath, h2Policy });

  const classifyByName = (cmdName, prefix) => {
    const doc = catalog.commandDocs[cmdName];
    if (!doc) return null;
    return classifyCommandDispatch(
      {
        id: slugId(prefix, cmdName),
        command: cmdName,
        label: cmdName,
        description: doc.description,
        kind: doc.kind,
        invocable: doc.invocable,
        docsPath: doc.docsPath,
      },
      policyCtx,
    );
  };

  const stageGuideById = new Map((catalog.delegateGuide?.stages ?? []).map((s) => [s.id, s]));
  const placedCommands = new Set();

  const stages = STAGE_IDS.map((stageId) => {
    const guide = stageGuideById.get(stageId) || { id: stageId, title: stageId, commands: [], examples: [] };
    const cat = catalog.stageCatalog?.[stageId] || { autoSubCommands: [], moreCommands: [] };
    const seenInStage = new Set();

    const addList = (names, bucket, { dedupe = false } = {}) => {
      const seenHere = new Set();
      const list = [];
      for (const name of names ?? []) {
        if (seenHere.has(name) || (dedupe && seenInStage.has(name))) continue;
        const item = classifyByName(name, `${stageId}-${bucket}`);
        if (!item) continue;
        seenHere.add(name);
        seenInStage.add(name);
        placedCommands.add(name);
        list.push(item);
      }
      return list;
    };

    const primary = addList(guide.commands, "pri");
    const autoSubCommands = addList(cat.autoSubCommands, "auto");
    const extraReview =
      stageId === "review" ? stageGuideById.get("colleague-pr")?.commands ?? [] : [];
    const moreCommands = addList([...(cat.moreCommands ?? []), ...extraReview], "more", { dedupe: true });
    const examples = [];
    for (const ex of guide.examples ?? []) {
      const item = classifyPreset(ex, catalog, policyCtx, `ex-${stageId}`);
      if (item) examples.push(item);
    }

    return {
      id: stageId,
      title: guide.title || stageId,
      primary,
      autoSubCommands,
      moreCommands,
      examples,
    };
  });

  const stageById = new Map(stages.map((s) => [s.id, s]));
  for (const [cmdName, doc] of Object.entries(catalog.commandDocs)) {
    if (doc.invocable === false || !INVOCABLE_KINDS.has(doc.kind) || placedCommands.has(cmdName)) {
      continue;
    }
    const targetStageId = EXTRA_STAGE_FALLBACK[cmdName] || "anytime";
    const targetStage = stageById.get(targetStageId) || stageById.get("anytime");
    const item = classifyByName(cmdName, `${targetStage.id}-more`);
    if (item) {
      targetStage.moreCommands.push(item);
      placedCommands.add(cmdName);
    }
  }

  const delegateMenu = [];
  for (const preset of catalog.delegateGuide?.delegateMenu ?? []) {
    const item = classifyPreset(
      { id: preset.id, command: preset.command, label: preset.command, summary: preset.summary, prompt: preset.prompt },
      catalog,
      policyCtx,
      "del",
    );
    if (item) delegateMenu.push(item);
  }

  const cr = catalog.colleagueReviewGuide || {};
  const primaryCr = cr.primary
    ? classifyPreset(
        {
          id: "colleague-primary",
          command: cr.primary.command || "/review-pr",
          label: cr.primary.title || "Smart PR Review",
          summary: cr.primary.subtitle || "",
          prompt: cr.primary.prompt || "/review-pr",
        },
        catalog,
        policyCtx,
        "cr",
      )
    : null;

  const crPresets = [];
  for (const p of cr.primary?.presets ?? []) {
    const item = classifyPreset(
      { id: p.id, command: cr.primary?.command || "/review-pr", label: p.label, summary: p.label, prompt: p.prompt },
      catalog,
      policyCtx,
      "cr-pre",
    );
    if (item) crPresets.push(item);
  }

  const manualChecks = [];
  for (const m of cr.manualChecks ?? []) {
    const item = classifyPreset(m, catalog, policyCtx, "cr-man");
    if (item) manualChecks.push(item);
  }

  return {
    schemaVersion: 1,
    h2Policy: { ...policyCtx.h2Policy },
    activeStageId: mapWorkbenchStageToCatalogId(stage),
    stages,
    delegateMenu,
    colleagueReview: {
      primary: primaryCr,
      presets: crPresets,
      manualChecks,
    },
  };
}
