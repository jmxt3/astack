#!/usr/bin/env node
/**
 * Cross-platform test-pollution locator.
 * Fails fast if the target artifact already exists before any test runs,
 * then isolates the polluting test file via bisect or sequential probing.
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const HELP_TEXT = `Usage: node skills/investigate/scripts/find-polluter.mjs [options] [-- <files...>]

Options:
  --artifact <path>         File or directory created by the polluting test (required)
  --test-cmd <cmd>          Command template to run tests, e.g. "node --test {file}" (required)
  --files <csv>             Comma-separated test files (or repeat --files / pass positional files)
  --mode <bisect|sequential> Search strategy (default: bisect)
  --cwd <dir>               Working directory for command execution and relative paths (default: cwd)
  --json                    Emit machine-readable JSON output
  -h, --help                Show this help message and exit 0`;

/**
 * Splits a command template string into argv tokens without invoking a shell.
 */
export function parseCommandTemplate(command) {
  const tokens = [];
  let current = "";
  let quote = null;

  for (let i = 0; i < command.length; i++) {
    const ch = command[i];
    if (quote) {
      if (ch === "\\" && i + 1 < command.length && command[i + 1] === quote) {
        current += quote;
        i++;
      } else if (ch === quote) {
        quote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }

  if (quote) {
    throw new Error(`Unterminated ${quote} quote in --test-cmd`);
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return tokens;
}

function buildCommandArgs(templateTokens, files) {
  let replaced = false;
  const built = [];

  for (const token of templateTokens) {
    if (token === "{file}") {
      built.push(...files);
      replaced = true;
    } else if (token.includes("{file}")) {
      for (const file of files) {
        built.push(token.replaceAll("{file}", file));
      }
      replaced = true;
    } else {
      built.push(token);
    }
  }

  if (!replaced) {
    built.push(...files);
  }
  return built;
}

function resolveExecutable(bin) {
  if (bin === "node") {
    return process.execPath;
  }
  return bin;
}

class ProbeExecutionError extends Error {
  constructor(message) {
    super(message);
    this.code = "PROBE_EXECUTION_ERROR";
  }
}

function pathExistsOrSymlink(target) {
  try {
    fs.lstatSync(target);
    return true;
  } catch (err) {
    if (err?.code === "ENOENT" || err?.code === "ENOTDIR") {
      return false;
    }
    throw err;
  }
}

function defaultRunProbe(templateTokens, files, cwd) {
  const expanded = buildCommandArgs(templateTokens, files);
  const [rawBin, ...args] = expanded;
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;

  let cmd = resolveExecutable(rawBin);
  let cmdArgs = args;
  if (
    process.platform === "win32" &&
    (/\.(?:cmd|bat)$/i.test(rawBin) || /^(?:npm|npx|pnpm|yarn)$/i.test(rawBin))
  ) {
    const shim = /\.(?:cmd|bat)$/i.test(rawBin) ? rawBin : `${rawBin}.cmd`;
    if ([shim, ...args].some((token) => /[\r\n&|<>^%!]/.test(token))) {
      throw new ProbeExecutionError(`Unsafe shell metacharacter in Windows batch command arguments for "${rawBin}"`);
    }
    cmd = "cmd.exe";
    cmdArgs = ["/d", "/s", "/c", shim, ...args];
  }

  const result = spawnSync(cmd, cmdArgs, {
    cwd,
    env,
    encoding: "utf8",
    shell: false,
  });
  if (result.error) {
    throw new ProbeExecutionError(`Failed to run "${rawBin}": ${result.error.message}`);
  }
  return { status: result.status ?? 1, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function normalizeCandidatePath(file, cwd) {
  const abs = path.isAbsolute(file) ? file : path.resolve(cwd, file);
  const rel = path.relative(cwd, abs);
  return rel.startsWith("..") || path.isAbsolute(rel) ? abs : rel.split(path.sep).join("/");
}

function collectFiles(rawFilesList, positionals, cwd) {
  const items = [];
  for (const entry of rawFilesList) {
    for (const part of entry.split(",")) {
      const trimmed = part.trim();
      if (trimmed) items.push(normalizeCandidatePath(trimmed, cwd));
    }
  }
  for (const pos of positionals) {
    const trimmed = pos.trim();
    if (trimmed) items.push(normalizeCandidatePath(trimmed, cwd));
  }
  return [...new Set(items)];
}

/**
 * Locates a test file that creates `artifact` under `cwd` using `bisect` or `sequential` probes.
 */
export function findPolluter({
  artifact,
  testCmd,
  files,
  mode = "bisect",
  cwd = process.cwd(),
  runProbe = defaultRunProbe,
}) {
  if (!artifact) {
    throw new Error("--artifact is required");
  }
  if (!testCmd) {
    throw new Error("--test-cmd is required");
  }
  if (mode !== "bisect" && mode !== "sequential") {
    throw new Error(`Invalid --mode "${mode}": expected bisect or sequential`);
  }

  const resolvedCwd = path.resolve(cwd);
  const artifactPath = path.isAbsolute(artifact) ? artifact : path.resolve(resolvedCwd, artifact);
  const candidateFiles = collectFiles([], files ?? [], resolvedCwd);
  if (candidateFiles.length === 0) {
    throw new Error("At least one test file is required via --files or positional arguments");
  }

  if (pathExistsOrSymlink(artifactPath)) {
    return {
      ok: false,
      status: "pre_existing_artifact",
      polluter: null,
      artifact: path.relative(resolvedCwd, artifactPath).split(path.sep).join("/") || artifact,
      mode,
      checkedCount: 0,
      runs: 0,
      message: `Artifact already exists before any test ran: ${artifactPath}`,
    };
  }

  const templateTokens = parseCommandTemplate(testCmd);
  if (templateTokens.length === 0) {
    throw new Error("--test-cmd cannot be empty");
  }

  const runs = [];
  const checkedSet = new Set();

  function probe(batch) {
    for (const file of batch) checkedSet.add(file);
    const execResult = runProbe(templateTokens, batch, resolvedCwd);
    const created = pathExistsOrSymlink(artifactPath);
    runs.push({
      files: [...batch],
      created,
      exitCode: execResult.status,
      stderr: (execResult.stderr ?? "").trim(),
    });
    if (created) {
      fs.rmSync(artifactPath, { recursive: true, force: true });
    }
    return created;
  }

  let polluter = null;

  if (mode === "sequential") {
    for (const file of candidateFiles) {
      if (probe([file])) {
        polluter = file;
        break;
      }
    }
  } else {
    let remaining = [...candidateFiles];
    let confirmedSingle = false;

    while (remaining.length > 1) {
      const mid = Math.ceil(remaining.length / 2);
      const left = remaining.slice(0, mid);
      const created = probe(left);
      if (created) {
        remaining = left;
        confirmedSingle = left.length === 1;
      } else {
        remaining = remaining.slice(mid);
        confirmedSingle = false;
      }
    }

    if (remaining.length === 1) {
      if (confirmedSingle || probe([remaining[0]])) {
        polluter = remaining[0];
      }
    }
  }

  const normalizedArtifact = path.relative(resolvedCwd, artifactPath).split(path.sep).join("/") || artifact;
  if (polluter) {
    return {
      ok: true,
      status: "found",
      polluter,
      artifact: normalizedArtifact,
      mode,
      checkedCount: checkedSet.size,
      runs: runs.length,
      message: `Polluting test found: ${polluter} created ${normalizedArtifact}`,
    };
  }

  const allProbesFailed = runs.length > 0 && runs.every((r) => r.exitCode !== 0);
  if (allProbesFailed) {
    const lastRun = runs[runs.length - 1];
    const stderrHint = lastRun.stderr ? `: ${lastRun.stderr.split(/\r?\n/)[0]}` : "";
    return {
      ok: false,
      status: "probe_error",
      polluter: null,
      artifact: normalizedArtifact,
      mode,
      checkedCount: checkedSet.size,
      runs: runs.length,
      message: `Every test probe exited non-zero (last exit ${lastRun.exitCode})${stderrHint}`,
    };
  }

  return {
    ok: true,
    status: "not_found",
    polluter: null,
    artifact: normalizedArtifact,
    mode,
    checkedCount: checkedSet.size,
    runs: runs.length,
    message: `No polluter found across ${checkedSet.size} file(s)`,
  };
}

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        artifact: { type: "string" },
        "test-cmd": { type: "string" },
        files: { type: "string", multiple: true },
        mode: { type: "string", default: "bisect" },
        cwd: { type: "string", default: process.cwd() },
        json: { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
    });
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n${HELP_TEXT}\n`);
    process.exit(2);
  }

  if (parsed.values.help) {
    process.stdout.write(`${HELP_TEXT}\n`);
    return;
  }

  const cwd = path.resolve(parsed.values.cwd);
  const files = collectFiles(parsed.values.files ?? [], parsed.positionals, cwd);

  let report;
  try {
    report = findPolluter({
      artifact: parsed.values.artifact,
      testCmd: parsed.values["test-cmd"],
      files,
      mode: parsed.values.mode,
      cwd,
    });
  } catch (err) {
    const errStatus = err?.code === "PROBE_EXECUTION_ERROR" ? "probe_error" : "invalid_args";
    if (parsed.values.json) {
      process.stdout.write(
        `${JSON.stringify({ ok: false, status: errStatus, error: err.message }, null, 2)}\n`,
      );
    } else {
      process.stderr.write(`Error: ${err.message}\n`);
    }
    process.exit(2);
  }

  if (parsed.values.json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    process.stdout.write(`${report.message} (mode=${report.mode}, runs=${report.runs})\n`);
  }

  if (report.status === "pre_existing_artifact" || report.status === "probe_error") {
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
