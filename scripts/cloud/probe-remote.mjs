#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SENSITIVE_VAR_RE = /TOKEN|SECRET|KEY|PASS|AUTH|COOKIE|CRED|PRIVATE/i;

/**
 * Masks any sensitive environment variable name while never touching or returning env values.
 */
export function maskEnvVarName(name, index = 0) {
  const raw = String(name ?? "");
  if (SENSITIVE_VAR_RE.test(raw)) {
    return `[MASKED_SENSITIVE_VAR:${index}]`;
  }
  return raw;
}

/**
 * Collects zero-value runtime facts for diagnosing Remote Agents vs local Antigravity sessions.
 */
export function collectRemoteProbe(cwd = process.cwd(), env = process.env) {
  const resolvedCwd = path.resolve(cwd);
  const envJsonPath = path.join(resolvedCwd, ".agents", "environment.json");
  let environmentJsonValid = false;
  if (fs.existsSync(envJsonPath)) {
    try {
      JSON.parse(fs.readFileSync(envJsonPath, "utf8"));
      environmentJsonValid = true;
    } catch {
      environmentJsonValid = false;
    }
  }

  const keys = Object.keys(env || {}).sort();
  let maskedIndex = 0;
  const envVarNames = keys.map((k) => {
    if (SENSITIVE_VAR_RE.test(k)) {
      maskedIndex += 1;
      return maskEnvVarName(k, maskedIndex);
    }
    return k;
  });

  const hookEnvMarkers = keys.filter((k) => /^ASTACK_HOOK/i.test(k));
  return {
    schemaVersion: 1,
    nodeVersion: process.version,
    platform: process.platform,
    arch: process.arch,
    cwd: resolvedCwd,
    hasUploadDir: fs.existsSync("/home/antigravity/upload"),
    hasEnvironmentJson: fs.existsSync(envJsonPath),
    environmentJsonValid,
    hookMarkerDetected: hookEnvMarkers.length > 0,
    hookEnvMarkerCount: hookEnvMarkers.length,
    envVarCount: envVarNames.length,
    maskedSensitiveVarCount: maskedIndex,
    envVarNames,
  };
}

function isDirectCliRun(metaUrl) {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(metaUrl));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(metaUrl);
  }
}

if (isDirectCliRun(import.meta.url)) {
  const report = collectRemoteProbe(process.cwd(), process.env);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
