import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const probePath = path.resolve(here, "../cloud/probe-remote.mjs");

test("probe-remote.mjs lists all env var names, masks sensitive names, and never prints env values", () => {
  const sensitiveValues = [
    "val_super_secret_token_991",
    "val_api_key_882",
    "val_db_password_773",
    "val_oauth_cookie_664",
    "val_private_cred_555",
  ];
  const normalVal = "val_normal_flag_visible_name_only";

  const env = {
    ...process.env,
    ASTACK_TEST_TOKEN: sensitiveValues[0],
    GITHUB_API_KEY: sensitiveValues[1],
    DB_PASSWORD: sensitiveValues[2],
    SESSION_AUTH_COOKIE: sensitiveValues[3],
    PRIVATE_CREDENTIAL: sensitiveValues[4],
    ASTACK_PROBE_NORMAL_VAR: normalVal,
  };

  const res = spawnSync(process.execPath, [probePath], { encoding: "utf8", env });
  assert.equal(res.status, 0, res.stderr);

  for (const forbiddenVal of [...sensitiveValues, normalVal]) {
    assert.equal(res.stdout.includes(forbiddenVal), false, `probe leaked env value: ${forbiddenVal}`);
  }
  for (const sensitiveName of ["ASTACK_TEST_TOKEN", "GITHUB_API_KEY", "DB_PASSWORD", "SESSION_AUTH_COOKIE", "PRIVATE_CREDENTIAL"]) {
    assert.equal(res.stdout.includes(sensitiveName), false, `probe failed to mask sensitive var name: ${sensitiveName}`);
  }

  const parsed = JSON.parse(res.stdout);
  assert.equal(parsed.nodeVersion, process.version);
  assert.ok(parsed.envVarNames.includes("ASTACK_PROBE_NORMAL_VAR"));
  assert.ok(parsed.maskedSensitiveVarCount >= 5);
  assert.ok(parsed.envVarNames.some((n) => n.startsWith("[MASKED_SENSITIVE_VAR:")));
});
