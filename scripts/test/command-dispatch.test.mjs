import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildCommandLauncherPayload,
  classifyCommandDispatch,
  COMMAND_CATALOG_PATHS,
  DEFAULT_H2_POLICY,
  mapWorkbenchStageToCatalogId,
} from "../mcp/command-dispatch.mjs";
import { loadCommandCatalog } from "../../sidecars/astack_timeline/command-catalog.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..", "..");

function collectAllPayloadItems(payload) {
  const items = [];
  for (const stage of payload.stages) {
    items.push(...stage.primary, ...stage.autoSubCommands, ...stage.moreCommands, ...stage.examples);
  }
  items.push(...payload.delegateMenu);
  if (payload.colleagueReview?.primary) items.push(payload.colleagueReview.primary);
  items.push(...(payload.colleagueReview?.presets ?? []), ...(payload.colleagueReview?.manualChecks ?? []));
  return items;
}

test("COMMAND_CATALOG_PATHS exist on disk", () => {
  assert.equal(COMMAND_CATALOG_PATHS.length, 3);
  for (const p of COMMAND_CATALOG_PATHS) {
    assert.equal(fs.existsSync(p), true, `Missing catalog path: ${p}`);
  }
});

test("mapWorkbenchStageToCatalogId maps all 6 Workbench stage labels and defaults cleanly", () => {
  assert.equal(mapWorkbenchStageToCatalogId("1. Understand & Align"), "plan");
  assert.equal(mapWorkbenchStageToCatalogId("2. Implementation Plan"), "plan");
  assert.equal(mapWorkbenchStageToCatalogId("3. Build & Guard"), "build");
  assert.equal(mapWorkbenchStageToCatalogId("4. Clean & Harden"), "build");
  assert.equal(mapWorkbenchStageToCatalogId("5. Live Proof & AI Review"), "review");
  assert.equal(mapWorkbenchStageToCatalogId("6. Visual PR Review & Merge"), "ship");
  assert.equal(mapWorkbenchStageToCatalogId("setup"), "setup");
  assert.equal(mapWorkbenchStageToCatalogId("anytime"), "anytime");
  assert.equal(mapWorkbenchStageToCatalogId(null), "build");
  assert.equal(mapWorkbenchStageToCatalogId("unknown-stage"), "build");
});

test("buildCommandLauncherPayload classifies every invocable catalog entry and excludes non-invocable items", () => {
  const catalog = loadCommandCatalog();
  const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });

  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.activeStageId, "build");
  assert.equal(payload.stages.length, 6);
  assert.deepEqual(DEFAULT_H2_POLICY, {
    autoSkills: "send",
    manualOnlySkills: "copy_only",
    nativeHarness: "send",
  });
  assert.deepEqual(payload.h2Policy, DEFAULT_H2_POLICY);

  const stageCommands = new Set();
  for (const st of payload.stages) {
    for (const item of [...st.primary, ...st.autoSubCommands, ...st.moreCommands]) {
      stageCommands.add(item.command);
    }
  }

  const invocableEntries = Object.entries(catalog.commandDocs).filter(([, d]) => d.invocable !== false);
  const nonInvocableEntries = Object.entries(catalog.commandDocs).filter(([, d]) => d.invocable === false);

  assert.equal(invocableEntries.length, 69);
  for (const [cmd] of invocableEntries) {
    assert.equal(stageCommands.has(cmd), true, `Missing invocable catalog command in stages: ${cmd}`);
  }

  const allItems = collectAllPayloadItems(payload);
  for (const item of allItems) {
    assert.ok(["instant", "compose", "copy_only"].includes(item.dispatchMode), `Invalid dispatchMode for ${item.id}`);
    assert.ok(["skill", "native", "playbook"].includes(item.kind), `Invalid kind for ${item.id}`);
    assert.ok(item.command.startsWith("/"), `Expected slash command for ${item.id}, got ${item.command}`);
    assert.ok(catalog.commandDocs[item.command]?.invocable !== false, `Non-invocable command emitted: ${item.id}`);
  }

  assert.equal(
    allItems.some((i) => i.id === "ex-anytime-subagents"),
    false,
    "Non-invocable concept preset ex-anytime-subagents must be excluded",
  );

  const allCommandNames = new Set(allItems.map((i) => i.command));
  for (const [internalCmd] of nonInvocableEntries) {
    assert.equal(allCommandNames.has(internalCmd), false, `Non-invocable entry leaked: ${internalCmd}`);
  }
  assert.equal(allCommandNames.has("pr-dossier.mjs"), false);
  assert.equal(allCommandNames.has("pr-verifier"), false);
  assert.equal(allCommandNames.has("subagents"), false);
});

test("placeholder tokens strictly force compose dispatch mode even on presets", () => {
  const payload = buildCommandLauncherPayload();
  const allItems = collectAllPayloadItems(payload);

  const placeholderItems = allItems.filter((item) => /<[^>\s][^>]*>/.test(item.defaultPrompt));
  assert.ok(placeholderItems.length >= 6, "Expected multiple placeholder presets in catalog");
  for (const item of placeholderItems) {
    assert.equal(item.hasPlaceholder, true, `Expected hasPlaceholder=true for ${item.id}`);
    assert.equal(
      item.dispatchMode,
      item.manualOnly ? "copy_only" : "compose",
      `Expected ${item.manualOnly ? "copy_only" : "compose"} dispatchMode for ${item.id}`,
    );
  }

  const prePr = payload.stages.flatMap((s) => s.primary).find((i) => i.command === "/pre-pr");
  assert.equal(prePr?.manualOnly, true);
  assert.equal(prePr?.dispatchMode, "copy_only");
  assert.equal(prePr?.hasPlaceholder, false);

  const deslop = payload.stages.flatMap((s) => s.autoSubCommands).find((i) => i.command === "/deslop");
  assert.equal(deslop?.manualOnly, false);
  assert.equal(deslop?.dispatchMode, "instant");

  const compact = allItems.find((i) => i.command === "/compact");
  assert.equal(compact?.kind, "native");
  assert.equal(compact?.dispatchMode, "instant");

  const astackMode = payload.stages.flatMap((s) => s.primary).find((i) => i.command === "/astack-mode");
  assert.equal(astackMode?.dispatchMode, "copy_only");
  assert.equal(astackMode?.manualOnly, true);

  const sendAllPayload = buildCommandLauncherPayload({
    h2Policy: { autoSkills: "send", manualOnlySkills: "send", nativeHarness: "send" },
  });
  for (const item of collectAllPayloadItems(sendAllPayload).filter((i) => /<[^>\s][^>]*>/.test(i.defaultPrompt))) {
    assert.equal(item.hasPlaceholder, true);
    assert.equal(item.dispatchMode, "compose", `Expected compose when manualOnlySkills=send for ${item.id}`);
  }
  assert.equal(
    sendAllPayload.stages.flatMap((s) => s.primary).find((i) => i.command === "/pre-pr")?.dispatchMode,
    "instant",
  );
  assert.equal(
    sendAllPayload.stages.flatMap((s) => s.primary).find((i) => i.command === "/astack-mode")?.dispatchMode,
    "compose",
  );

  const fakePresetInput = {
    id: "test-placeholder",
    command: "/astack-mode",
    kind: "skill",
    invocable: true,
    defaultPrompt: "/astack-mode Implement <task> cleanly",
    isPreset: true,
  };
  const fakePresetDefault = classifyCommandDispatch(fakePresetInput, {
    manualOnlySet: new Set(["astack-mode"]),
    nativeExamples: new Map(),
    h2Policy: DEFAULT_H2_POLICY,
  });
  assert.equal(fakePresetDefault.hasPlaceholder, true);
  assert.equal(fakePresetDefault.dispatchMode, "copy_only");

  const fakePresetSend = classifyCommandDispatch(fakePresetInput, {
    manualOnlySet: new Set(["astack-mode"]),
    nativeExamples: new Map(),
    h2Policy: { autoSkills: "send", manualOnlySkills: "send", nativeHarness: "send" },
  });
  assert.equal(fakePresetSend.hasPlaceholder, true);
  assert.equal(fakePresetSend.dispatchMode, "compose");
});

test("h2Policy overrides downgrade targeted command classes to copy_only cleanly", () => {
  const baseline = buildCommandLauncherPayload();
  const baselineItems = collectAllPayloadItems(baseline);
  for (const item of baselineItems) {
    if (item.manualOnly) {
      assert.equal(item.dispatchMode, "copy_only", `Expected default manualOnly item ${item.command} to be copy_only`);
    } else {
      assert.notEqual(item.dispatchMode, "copy_only", `Expected default active item ${item.command} not to be copy_only`);
    }
  }

  const delBoost = baseline.delegateMenu.find((i) => i.id === "del-boost");
  assert.equal(delBoost?.manualOnly, true);
  assert.equal(delBoost?.dispatchMode, "copy_only");

  const delSwarm = baseline.delegateMenu.find((i) => i.id === "del-swarm");
  assert.equal(delSwarm?.manualOnly, false);
  assert.equal(delSwarm?.dispatchMode, "compose");

  const planExamples = baseline.stages.find((s) => s.id === "plan")?.examples ?? [];
  assert.equal(planExamples.find((i) => i.id === "ex-plan-plan-first")?.manualOnly, true);
  assert.equal(planExamples.find((i) => i.id === "ex-plan-plan-first")?.dispatchMode, "copy_only");
  assert.equal(planExamples.find((i) => i.id === "ex-plan-clarify-idea")?.manualOnly, true);
  assert.equal(planExamples.find((i) => i.id === "ex-plan-clarify-idea")?.dispatchMode, "copy_only");

  const directManual = classifyCommandDispatch({
    id: "direct-manual",
    command: "/audit-architecture",
    kind: "skill",
    invocable: true,
  });
  assert.equal(directManual?.manualOnly, true);
  assert.equal(directManual?.dispatchMode, "copy_only");

  const invalidPolicyPayload = buildCommandLauncherPayload({
    h2Policy: { autoSkills: "send", manualOnlySkills: "typo", nativeHarness: "send" },
  });
  assert.equal(invalidPolicyPayload.h2Policy.manualOnlySkills, "copy_only");
  assert.equal(
    collectAllPayloadItems(invalidPolicyPayload).find((i) => i.command === "/audit-architecture")?.dispatchMode,
    "copy_only",
  );

  const manualOnlySent = buildCommandLauncherPayload({
    h2Policy: { autoSkills: "send", manualOnlySkills: "send", nativeHarness: "send" },
  });
  const sentItems = collectAllPayloadItems(manualOnlySent);
  for (let i = 0; i < baselineItems.length; i += 1) {
    const item = sentItems[i];
    if (item.manualOnly) {
      assert.notEqual(item.dispatchMode, "copy_only", `Expected manualOnly item ${item.command} to restore send mode`);
    } else {
      assert.equal(item.dispatchMode, baselineItems[i].dispatchMode, `Non-manual item ${item.command} changed unexpectedly`);
    }
  }

  const nativeDowngraded = buildCommandLauncherPayload({
    h2Policy: { autoSkills: "send", manualOnlySkills: "copy_only", nativeHarness: "copy_only" },
  });
  for (const item of collectAllPayloadItems(nativeDowngraded)) {
    if (item.kind === "native") {
      assert.equal(item.dispatchMode, "copy_only", `Expected native item ${item.command} to be copy_only`);
    }
  }
});

test("serialized buildCommandLauncherPayload stays strictly below 64 KB", () => {
  const payload = buildCommandLauncherPayload({ stage: "3. Build & Guard" });
  const bytes = Buffer.byteLength(JSON.stringify(payload), "utf8");
  assert.ok(bytes > 2000 && bytes < 64 * 1024, `Expected payload size < 64 KB, got ${bytes} bytes`);
  assert.ok(fs.existsSync(path.join(REPO_ROOT, "scripts", "mcp", "command-dispatch.mjs")));
});

test("underscore slash roots (/generative_ui) and combined nativeHarness copy_only precedence resolve cleanly", () => {
  const genUi = classifyCommandDispatch(
    {
      id: "gen-ui-test",
      command: "/generative_ui",
      kind: "native",
      invocable: true,
      defaultPrompt: "/generative_ui Show an interactive chart",
    },
    {
      manualOnlySet: new Set(["audit-architecture"]),
      nativeExamples: new Map(),
      h2Policy: { autoSkills: "send", manualOnlySkills: "send", nativeHarness: "copy_only" },
    },
  );
  assert.equal(genUi?.dispatchMode, "copy_only");

  const payload = buildCommandLauncherPayload({
    h2Policy: { autoSkills: "send", manualOnlySkills: "send", nativeHarness: "copy_only" },
  });
  const delBoost = payload.delegateMenu.find((i) => i.id === "del-boost");
  assert.equal(delBoost?.kind, "native");
  assert.equal(delBoost?.manualOnly, true);
  assert.equal(delBoost?.dispatchMode, "copy_only");
});
