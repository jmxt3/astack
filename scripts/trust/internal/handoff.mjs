import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isHeadless, sanitizeConversationId } from "./envelope.mjs";
import {
  evaluateIntentScope,
  readIntentCard,
} from "./intent.mjs";
import { detectSessionTestRegression } from "./risk.mjs";
import {
  classifyCommandCategory,
  computeFreshness,
  findLatestFreshProveTestReceipt,
  readConversationReceipts,
  readEvidenceSnapshot,
  readHeadShaFast,
  resolveTrustDir,
} from "./ledger.mjs";
import { classifyActionClass, resolveResidual } from "./mitigation.mjs";
import {
  isProtectedTrustStorePath,
  readConversationMode,
  readTrustSettings,
  resolvePluginDataDir,
  resolveRealPathBestEffort,
} from "./outcomes.mjs";
import {
  collectLeafSegments,
  evaluateDecisionTable,
  extractCommandSubstitutions,
  isTestFilePath,
  loadBoundaries,
  loadRiskPolicy,
  resolveEnrolledWorkspaceScope,
  resolvePendingHumanReviews,
  resolveUnattended,
  scanBacktickSubstitution,
  scanBalancedSubshell,
  splitShellPipelines,
  stripPowerShellBackticks,
  stripTransparentWrappers,
  tokenizeSimpleWords,
  unwrapShellInvocation,
} from "./policy.mjs";
import { assessChange, classifyDominantCategory } from "./risk.mjs";
import { validateCritiqueDocument, validateFindingsDocument } from "./dossier.mjs";
import { evaluateRepoTrust } from "./trust-level.mjs";

const READ_ONLY_VERBS = new Set([
  "cat",
  "type",
  "get-content",
  "gc",
  "head",
  "tail",
  "ls",
  "dir",
  "get-childitem",
  "gci",
  "rg",
  "ripgrep",
  "grep",
  "select-string",
  "sls",
  "findstr",
  "stat",
  "wc",
]);

const MUTATING_TRUST_CLI_CMDS = new Set([
  "auto",
  "beast",
  "promotion",
  "ceiling",
  "promote",
  "undo",
  "record-outcome",
  "repair-audit",
]);

const TRUST_CLI_VALUE_FLAGS = new Set([
  "--cwd",
  "--data-dir",
  "--base",
  "--repo",
  "--reason",
  "--conversation",
  "--sha",
  "--risk",
  "--pr",
  "--note",
]);

const SHELL_WRITE_OPERATOR_RE = /(?:>>?|\|\s*tee\b|\bSet-Content\b|\bAdd-Content\b|\bOut-File\b)/i;
const TRUST_STORE_HINT_RE =
  /(?:plugin[-_]data[\\/]+astack[\\/]+trust|(?:\$\{?(?:env:)?|%|\$env:)(?:ASTACK_PLUGIN_DATA|ANTIGRAVITY_PLUGIN_DATA|PLUGIN_DATA)[}%]?[\\/]+trust)/i;

const INTERPRETER_VERBS = new Set([
  "node",
  "deno",
  "bun",
  "python",
  "python3",
  "py",
  "perl",
  "ruby",
]);
const SHELL_AND_INTERPRETER_VERBS = new Set([
  "sh",
  "bash",
  "zsh",
  "dash",
  "pwsh",
  "powershell",
  "cmd",
  "xargs",
  "source",
  ".",
  ...INTERPRETER_VERBS,
]);
const PWSH_ENCODED_FLAG_RE =
  /^[-/](?:e|en|enc|enco|encod|encode|encoded|encodedc|encodedco|encodedcom|encodedcomm|encodedcomma|encodedcomman|encodedcommand)(?::.*)?$/i;
const PROTECTED_INLINE_CODE_RE =
  /(?:plugin[-_]data[\\/]astack[\\/]trust|scripts[\\/]trust|\bsettings\.json\b|\bledger\.jsonl\b|\bsettings-audit\.jsonl\b|\bcli\.mjs\b|\bserver\.mjs\b|\bapplyTrustSettingsAction\b|\bappendOutcome\b|\bwriteTrustSettingsAtomic\b|\bwriteConversationModeAtomic\b)/i;
const PROTECTED_INLINE_PARTS_RE =
  /\bscripts\b[^;\n]{0,40}\btrust\b|\bplugin[-_]data\b[^;\n]{0,40}\btrust\b/i;
const TAINTED_VAR_VALUE_RE =
  /(?:trust|plugin[-_]data|settings\.json|ledger\.jsonl|cli\.mjs|ASTACK_PLUGIN_DATA|ANTIGRAVITY_PLUGIN_DATA|PLUGIN_DATA)/i;
const PLUGIN_DATA_DIR_HINT_RE = /(?:ASTACK_PLUGIN_DATA|ANTIGRAVITY_PLUGIN_DATA|PLUGIN_DATA|plugin[-_]data[\\/]astack)/i;
const B64_TOKEN_RE = /^[A-Za-z0-9+/=]{16,}$/;
const HEX_TOKEN_RE = /^[0-9a-fA-F]{16,}$/;
const XARGS_VALUE_FLAGS = new Set([
  "-n", "-L", "-P", "-I", "-i", "-d", "-s", "-a", "-E", "-e",
  "--max-args", "--max-lines", "--max-procs", "--replace", "--delimiter", "--max-chars", "--arg-file", "--eof",
]);

function normalizePosixLower(value) {
  return String(value ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

function normalizeShellTokenPath(tok) {
  const unquoted = String(tok ?? "").replace(/["'`\u2018-\u201d]/g, "").replace(/\\/g, "/").replace(/\/+$/, "");
  if (!unquoted) return "";
  return path.posix.normalize(unquoted).toLowerCase();
}

function normalizeInlinePayload(text) {
  let collapsed = String(text ?? "")
    .replace(/\$\{[^}]{0,24}\}/g, "")
    .replace(/\[((?:\s*["'`][^"'`]+["'`]\s*,?)+)\]\s*\.join\(\s*(?:""|''|``)\s*\)/g, (_, items) =>
      items.replace(/["'`\s,]+/g, ""),
    );
  for (let pass = 0; pass < 3; pass++) {
    const next = collapsed.replace(/["'`\u2018-\u201d]\s*(?:[+.]\s*)?["'`\u2018-\u201d]/g, "");
    if (next === collapsed) break;
    collapsed = next;
  }
  return collapsed.replace(/["'`\u2018-\u201d]/g, "");
}

function decodeEscapeSequences(text) {
  return String(text ?? "")
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(Number.parseInt(hex, 16)))
    .replace(/\\0([0-7]{1,3})/g, (_, oct) => String.fromCharCode(Number.parseInt(oct, 8)))
    .replace(/\\([1-7][0-7]{0,2})/g, (_, oct) => String.fromCharCode(Number.parseInt(oct, 8)));
}

function expandHomeDirInPath(target) {
  const cleaned = String(target ?? "").replace(/["'`\u2018-\u201d]/g, "").trim();
  if (!cleaned) return "";
  const home = os.homedir().replace(/\\/g, "/");
  return cleaned
    .replace(/^(?:~|\$(?:HOME|\{HOME\}|env:USERPROFILE)|%USERPROFILE%)(?=[\\/]|$)/i, home);
}

function matchesProtectedInlinePayload(text, resolvedTrustRoot) {
  const raw = String(text ?? "");
  const normalized = normalizeInlinePayload(raw);
  for (const candidate of [raw, normalized]) {
    if (
      PROTECTED_INLINE_CODE_RE.test(candidate) ||
      PROTECTED_INLINE_PARTS_RE.test(candidate) ||
      TRUST_STORE_HINT_RE.test(candidate) ||
      (resolvedTrustRoot && normalizePosixLower(candidate).includes(resolvedTrustRoot))
    ) {
      return true;
    }
  }
  return false;
}

function getLeadingVerb(tokens) {
  return stripTransparentWrappers(tokens).verb;
}

function hasMutatingTrustCliSubcommand(tokens, scriptIdx) {
  for (let j = scriptIdx + 1; j < tokens.length; j++) {
    const arg = String(tokens[j] ?? "").replace(/["'`\u2018-\u201d\\]/g, "").toLowerCase();
    if (!arg) continue;
    if (TRUST_CLI_VALUE_FLAGS.has(arg)) {
      j += 1;
      continue;
    }
    if (arg.startsWith("-")) continue;
    return MUTATING_TRUST_CLI_CMDS.has(arg);
  }
  return false;
}

function isHelpOnlyMcpInvocation(tokens, scriptIdx) {
  let sawHelp = false;
  for (let j = scriptIdx + 1; j < tokens.length; j++) {
    const arg = String(tokens[j] ?? "").replace(/["'`\u2018-\u201d\\]/g, "").toLowerCase();
    if (!arg) continue;
    if (arg === "--help" || arg === "-h") {
      sawHelp = true;
      continue;
    }
    return false;
  }
  return sawHelp;
}

function extractXargsTargetCommand(stage) {
  let tokens = tokenizeSimpleWords(stage);
  let wrapped = stripTransparentWrappers(tokens);
  if (wrapped.splitCommands.length > 0) {
    tokens = tokenizeSimpleWords(wrapped.splitCommands[0]);
    wrapped = stripTransparentWrappers(tokens);
  }
  if (wrapped.verb !== "xargs") return { targetTokens: [], replaceStr: null };
  const rest = wrapped.rest;
  let replaceStr = null;
  let j = 0;
  while (j < rest.length) {
    const opt = rest[j];
    if (opt === "--") {
      j++;
      break;
    }
    if (opt === "-I" && j + 1 < rest.length) {
      replaceStr = rest[j + 1];
      j += 2;
      continue;
    }
    const attachedI = opt.match(/^-[Ii](.+)$/);
    if (attachedI) {
      replaceStr = attachedI[1];
      j++;
      continue;
    }
    const eqReplace = opt.match(/^--replace=(.+)$/i);
    if (eqReplace) {
      replaceStr = eqReplace[1];
      j++;
      continue;
    }
    if (opt === "--replace" || opt === "-i") {
      replaceStr = "{}";
      j++;
      continue;
    }
    if (XARGS_VALUE_FLAGS.has(opt) && j + 1 < rest.length) {
      j += 2;
      continue;
    }
    if (opt.startsWith("-")) {
      j++;
      continue;
    }
    break;
  }
  return { targetTokens: rest.slice(j), replaceStr };
}

function extractProcessSubAndHereStrings(segment) {
  const extracted = [];
  const hereIdx = segment.indexOf("<<<");
  if (hereIdx !== -1) {
    const rhs = segment.slice(hereIdx + 3).trim();
    if (rhs) extracted.push(rhs);
    for (const sub of extractCommandSubstitutions(rhs)) {
      if (sub) extracted.push(sub);
    }
    for (const tok of tokenizeSimpleWords(rhs)) {
      if (tok) extracted.push(tok);
    }
  }
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < segment.length - 1; i++) {
    const ch = segment[i];
    const next = segment[i + 1];
    if (inSingle) {
      if (ch === "'") inSingle = false;
      continue;
    }
    if (ch === "\\") {
      i++;
      continue;
    }
    if (ch === "$" && next === "(") {
      const sub = scanBalancedSubshell(segment, i + 1);
      if (sub.closed) {
        i = sub.closeIdx;
        continue;
      }
    }
    if (ch === "`") {
      const tick = scanBacktickSubstitution(segment, i);
      if (tick.closed) {
        i = tick.closeIdx;
        continue;
      }
    }
    if (!inDouble && ch === "$" && next === "'") {
      i += 2;
      while (i < segment.length) {
        if (segment[i] === "\\" && i + 1 < segment.length) {
          i += 2;
          continue;
        }
        if (segment[i] === "'") break;
        i++;
      }
      continue;
    }
    if (!inDouble && ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = !inDouble;
      continue;
    }
    if (!inDouble && (ch === "<" || ch === ">") && next === "(") {
      const sub = scanBalancedSubshell(segment, i + 1);
      const inner = sub.inner.trim();
      if (inner) extracted.push(inner);
      i = sub.closed ? sub.closeIdx : segment.length - 1;
    }
  }
  return extracted;
}

function checkPipedShellInputs(raw, resolvedTrustRoot, options, depth) {
  for (const stages of splitShellPipelines(raw)) {
    if (stages.length < 2) continue;
    for (let k = 1; k < stages.length; k++) {
      const sinkVerb = getLeadingVerb(tokenizeSimpleWords(stages[k]));
      if (!SHELL_AND_INTERPRETER_VERBS.has(sinkVerb)) continue;
      const upstreams = stages.slice(0, k);
      const hasBase64Stage = upstreams.some((u) => /\b(?:base64|FromBase64String)\b/i.test(u));
      const hasRevStage = upstreams.some((u) => getLeadingVerb(tokenizeSimpleWords(u)) === "rev");
      const hasHexStage = upstreams.some((u) => /\bxxd\b/i.test(u));
      const xargsInfo = sinkVerb === "xargs" ? extractXargsTargetCommand(stages[k]) : { targetTokens: [], replaceStr: null };

      for (const upstream of upstreams) {
        if (matchesProtectedInlinePayload(upstream, resolvedTrustRoot)) {
          return true;
        }
        const upTokens = tokenizeSimpleWords(upstream);
        const upVerb = getLeadingVerb(upTokens);

        if (upVerb === "printf" || upVerb === "echo") {
          const escDecodedUp = decodeEscapeSequences(upstream);
          if (
            escDecodedUp !== upstream &&
            (matchesProtectedInlinePayload(escDecodedUp, resolvedTrustRoot) ||
              upTokens.some((tok) => {
                const decTok = decodeEscapeSequences(tok);
                return decTok !== tok && depth < 2 && isProtectedTrustShellCommand(decTok, options, depth + 1);
              }))
          ) {
            return true;
          }
        }

        if (xargsInfo.targetTokens.length > 0 && depth < 2) {
          const upArgs =
            READ_ONLY_VERBS.has(upVerb) || upVerb === "echo" || upVerb === "printf" ? upTokens.slice(1) : upTokens;
          const upArgJoined = upArgs.join(" ");
          const substitutedTarget = xargsInfo.replaceStr
            ? xargsInfo.targetTokens.map((t) => (t.includes(xargsInfo.replaceStr) ? t.replaceAll(xargsInfo.replaceStr, upArgJoined) : t))
            : null;
          const candidates = [
            ...(substitutedTarget ? [substitutedTarget.join(" ")] : []),
            [...xargsInfo.targetTokens, ...upArgs].join(" "),
            [...xargsInfo.targetTokens, ...upTokens].join(" "),
          ];
          for (const candidate of candidates) {
            if (candidate && isProtectedTrustShellCommand(candidate, options, depth + 1)) {
              return true;
            }
          }
        }

        if (depth < 2) {
          for (const tok of upTokens) {
            if (!tok || tok.startsWith("-")) continue;
            if (isProtectedTrustShellCommand(tok, options, depth + 1)) {
              return true;
            }
          }
        }
        if (hasRevStage) {
          for (const tok of [upstream, ...upTokens]) {
            if (!tok || tok.length < 4) continue;
            const reversed = [...tok].reverse().join("");
            if (
              matchesProtectedInlinePayload(reversed, resolvedTrustRoot) ||
              (depth < 2 && isProtectedTrustShellCommand(reversed, options, depth + 1))
            ) {
              return true;
            }
          }
        }
        if (hasHexStage) {
          const hexInputs = [];
          for (const tok of upTokens) {
            if (HEX_TOKEN_RE.test(tok) && tok.length % 2 === 0) {
              hexInputs.push(tok);
            }
            if (hasRevStage && tok.length >= 16 && tok.length % 2 === 0) {
              const revTok = [...tok].reverse().join("");
              if (revTok !== tok && HEX_TOKEN_RE.test(revTok)) {
                hexInputs.push(revTok);
              }
            }
          }
          for (const hexTok of hexInputs) {
            try {
              const hexDecoded = Buffer.from(hexTok, "hex").toString("utf8");
              const candidates = hasRevStage ? [hexDecoded, [...hexDecoded].reverse().join("")] : [hexDecoded];
              for (const decoded of candidates) {
                if (
                  matchesProtectedInlinePayload(decoded, resolvedTrustRoot) ||
                  (depth < 2 && isProtectedTrustShellCommand(decoded, options, depth + 1))
                ) {
                  return true;
                }
              }
            } catch {
            }
          }
        }
        if (hasBase64Stage) {
          const b64Inputs = [];
          for (const tok of upTokens) {
            if (B64_TOKEN_RE.test(tok)) {
              b64Inputs.push(tok);
            }
            if (hasRevStage && tok.length >= 16) {
              const revTok = [...tok].reverse().join("");
              if (revTok !== tok && B64_TOKEN_RE.test(revTok)) {
                b64Inputs.push(revTok);
              }
            }
          }
          for (const b64Tok of b64Inputs) {
            try {
              const b64Decoded = Buffer.from(b64Tok, "base64").toString("utf8");
              const candidates = hasRevStage ? [b64Decoded, [...b64Decoded].reverse().join("")] : [b64Decoded];
              for (const decoded of candidates) {
                if (
                  matchesProtectedInlinePayload(decoded, resolvedTrustRoot) ||
                  (depth < 2 && isProtectedTrustShellCommand(decoded, options, depth + 1))
                ) {
                  return true;
                }
              }
            } catch {
            }
          }
        }
      }
    }
  }
  return false;
}

function advanceCdState(curLexDir, curRealDir, dirArg, options, resolvedTrustRoot, trustParents) {
  const expanded = expandHomeDirInPath(dirArg);
  const cleanExpanded = expanded.replace(/^['"]+|['"]+$/g, "");
  const normTarget = normalizeShellTokenPath(cleanExpanded);
  const nextLexDir =
    normTarget.startsWith("/") || /^[a-z]:\//i.test(normTarget) || !curLexDir
      ? normTarget
      : path.posix.normalize(`${curLexDir}/${normTarget}`);
  const realBase = curRealDir || options.workspaceDir || process.cwd();
  const nextRealRaw = cleanExpanded
    ? resolveRealPathBestEffort(cleanExpanded, { baseDir: realBase })
    : curRealDir;
  const nextRealNorm = nextRealRaw ? normalizePosixLower(nextRealRaw) : "";
  const isProtectedDir =
    PLUGIN_DATA_DIR_HINT_RE.test(dirArg) ||
    PLUGIN_DATA_DIR_HINT_RE.test(nextLexDir) ||
    PLUGIN_DATA_DIR_HINT_RE.test(nextRealNorm) ||
    isProtectedTrustStorePath(cleanExpanded, { dataDir: options.dataDir, workspaceDir: realBase }) ||
    isProtectedTrustStorePath(nextRealRaw, { dataDir: options.dataDir, workspaceDir: realBase }) ||
    trustParents.has(nextLexDir) ||
    trustParents.has(nextRealNorm) ||
    (Boolean(resolvedTrustRoot) &&
      (normalizePosixLower(cleanExpanded).includes(resolvedTrustRoot) ||
        nextLexDir.includes(resolvedTrustRoot) ||
        nextRealNorm.includes(resolvedTrustRoot)));
  return { nextLexDir, nextRealDir: nextRealRaw, isProtectedDir };
}

/**
 * Returns true when a shell command attempts to modify `${PLUGIN_DATA}/trust/**` or run mutating `scripts/trust/cli.mjs` commands.
 */
export function isProtectedTrustShellCommand(command, options = {}, _depth = 0) {
  const raw = String(command ?? "").trim();
  if (!raw) return false;

  const pluginTrustDir = path.join(resolvePluginDataDir(options), "trust");
  const resolvedTrustRoot = normalizePosixLower(path.resolve(pluginTrustDir));
  const resolvedTrustReal = normalizePosixLower(resolveRealPathBestEffort(pluginTrustDir));
  const trustParents = new Set(
    [resolvedTrustRoot, resolvedTrustReal].filter(Boolean).map((p) => path.posix.dirname(p)),
  );
  if (checkPipedShellInputs(raw, resolvedTrustRoot, options, _depth)) {
    return true;
  }
  if (_depth < 3 && raw.includes("`")) {
    const psView = stripPowerShellBackticks(raw);
    if (psView !== raw && isProtectedTrustShellCommand(psView, options, _depth + 1)) {
      return true;
    }
  }

  const initialWorkspaceReal =
    typeof options.workspaceDir === "string" && options.workspaceDir.trim()
      ? resolveRealPathBestEffort(options.workspaceDir)
      : "";
  let cdDir = typeof options._cdDir === "string" ? options._cdDir : "";
  let cdRealDir =
    typeof options._cdRealDir === "string" ? options._cdRealDir : initialWorkspaceReal;
  let cdIntoPluginData = Boolean(options._cdIntoPluginData);
  const taintedVars = new Set(options._taintedVars ?? []);

  if (_depth < 4 && /(?:^|[^<])<<-?(?!<)/.test(raw) && raw.includes("\n")) {
    const rawLines = raw.split(/\r?\n/);
    let heredocCdDir = cdDir;
    let heredocCdRealDir = cdRealDir;
    const heredocTaintedVars = new Set(taintedVars);

    for (let lineIdx = 0; lineIdx < rawLines.length - 1; lineIdx++) {
      const headerLine = rawLines[lineIdx];
      const heredocMatches = [
        ...headerLine.matchAll(
          /(?:^|[^<])(<<-?)(?!<)\s*(?:\\?(["'])([^\r\n]*?)\2|\\?([^\s'"`;&|<>()]+))/g,
        ),
      ];
      if (heredocMatches.length === 0) {
        for (const seg of splitShellPipelines(headerLine).flat()) {
          const hToks = tokenizeSimpleWords(seg);
          if (hToks.length === 0) continue;
          const hWrap = stripTransparentWrappers(hToks);
          for (const dArg of hWrap.chdirDirs) {
            const next = advanceCdState(heredocCdDir, heredocCdRealDir, dArg, options, resolvedTrustRoot, trustParents);
            heredocCdDir = next.nextLexDir;
            heredocCdRealDir = next.nextRealDir;
          }
          for (const tok of hToks) {
            const assign = tok.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.+)$/);
            if (assign) {
              const valNorm = assign[2].replace(/["'`]/g, "").replace(/\\/g, "/").toLowerCase();
              if (TAINTED_VAR_VALUE_RE.test(valNorm) || (resolvedTrustRoot && valNorm.includes(resolvedTrustRoot))) {
                heredocTaintedVars.add(assign[1]);
              }
            }
          }
          const psAssign = seg.match(
            /^(?:\[[A-Za-z0-9_.\[\]]+\]\s*)?\$(?:(?:script|global|local|private):)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/i,
          );
          if (psAssign) {
            const valNorm = psAssign[2].replace(/["'`]/g, "").replace(/\\/g, "/").toLowerCase();
            if (TAINTED_VAR_VALUE_RE.test(valNorm) || (resolvedTrustRoot && valNorm.includes(resolvedTrustRoot))) {
              heredocTaintedVars.add(psAssign[1]);
            }
          }
          if (hWrap.verb === "cd" || hWrap.verb === "set-location" || hWrap.verb === "sl" || hWrap.verb === "pushd") {
            const targetArg = hWrap.rest.find((t) => !t.startsWith("-") && t.toLowerCase() !== "/d");
            if (targetArg) {
              const next = advanceCdState(heredocCdDir, heredocCdRealDir, targetArg, options, resolvedTrustRoot, trustParents);
              heredocCdDir = next.nextLexDir;
              heredocCdRealDir = next.nextRealDir;
            }
          }
        }
        continue;
      }

      let bodyCursor = lineIdx + 1;
      const pipelinesOnHeader = splitShellPipelines(headerLine);
      for (const hm of heredocMatches) {
        const op = hm[1];
        const delim = hm[3] !== undefined ? hm[3] : (hm[4] ?? "");
        if (bodyCursor >= rawLines.length) break;
        const remainingLines = rawLines.slice(bodyCursor);
        const endLineIdx = remainingLines.findIndex((l) =>
          op === "<<-" ? l.replace(/^\t+/, "") === delim : l === delim,
        );
        const bodyLines = endLineIdx !== -1 ? remainingLines.slice(0, endLineIdx) : remainingLines;
        bodyCursor += endLineIdx !== -1 ? endLineIdx + 1 : remainingLines.length;
        const body = bodyLines.join("\n");
        if (!body.trim()) continue;

        const heredocOpts = {
          ...options,
          _cdDir: heredocCdDir,
          _cdRealDir: heredocCdRealDir,
          _taintedVars: heredocTaintedVars,
        };
        const targetPipes = pipelinesOnHeader.filter((stages) =>
          stages.some((st) => st.includes(op) && (delim === "" || st.includes(delim))),
        );
        const pipelinesToCheck = targetPipes.length > 0 ? targetPipes : pipelinesOnHeader;
        for (const stages of pipelinesToCheck) {
          const stageVerbs = stages.map((seg) => getLeadingVerb(tokenizeSimpleWords(seg))).filter(Boolean);
          const hasShellSink = stageVerbs.some((v) =>
            ["sh", "bash", "zsh", "dash", "pwsh", "powershell", "cmd"].includes(v),
          );
          const hasAnySink = hasShellSink || stageVerbs.some((v) => SHELL_AND_INTERPRETER_VERBS.has(v));
          if (!hasAnySink) continue;

          if (matchesProtectedInlinePayload(body, resolvedTrustRoot)) {
            return true;
          }
          if (hasShellSink && isProtectedTrustShellCommand(body, heredocOpts, _depth + 1)) {
            return true;
          }
          const stageIdx = stages.findIndex((st) => st.includes(op) && (delim === "" || st.includes(delim)));
          if (stageIdx !== -1) {
            const rawStage = stages[stageIdx];
            const cleanedStage = rawStage
              .replace(/(?:^|[^<])<<-?(?!<)\s*(?:\\?(["'])[^\r\n]*?\1|\\?[^\s'"`;&|<>()]+)/g, "")
              .trim();
            const stageVerb = cleanedStage ? getLeadingVerb(tokenizeSimpleWords(cleanedStage)) : "";
            const tailStages = stages.slice(stageIdx + 1);
            const hasDecoder =
              /\b(?:base64|FromBase64String|rev|xxd)\b/i.test(cleanedStage) ||
              tailStages.some((st) => /\b(?:base64|FromBase64String|rev|xxd)\b/i.test(st));
            if (hasDecoder) {
              const trimmedLines = bodyLines.map((l) => l.trim().replace(/'/g, "")).filter(Boolean);
              const singleLineBody = trimmedLines.join("");
              const candidates =
                singleLineBody && !trimmedLines.includes(singleLineBody)
                  ? [...trimmedLines, singleLineBody]
                  : trimmedLines;
              for (const tok of candidates) {
                const rebuiltStages =
                  !cleanedStage || stageVerb === "cat"
                    ? [...stages.slice(0, stageIdx), `echo '${tok}'`, ...tailStages]
                    : [...stages.slice(0, stageIdx), `echo '${tok}'`, cleanedStage, ...tailStages];
                const rebuilt = rebuiltStages.join(" | ");
                if (checkPipedShellInputs(rebuilt, resolvedTrustRoot, heredocOpts, _depth + 1)) {
                  return true;
                }
              }
            }
          }
        }
      }
      if (bodyCursor - 1 > lineIdx) {
        lineIdx = bodyCursor - 1;
      }
    }
  }

  for (const segment of splitShellPipelines(raw).flat()) {
    const tokens = tokenizeSimpleWords(segment);
    if (tokens.length === 0) continue;

    const wrapped = stripTransparentWrappers(tokens);
    let segCdDir = cdDir;
    let segCdRealDir = cdRealDir;
    let segCdIntoPluginData = cdIntoPluginData;
    for (const dirArg of wrapped.chdirDirs) {
      const next = advanceCdState(segCdDir, segCdRealDir, dirArg, options, resolvedTrustRoot, trustParents);
      segCdDir = next.nextLexDir;
      segCdRealDir = next.nextRealDir;
      if (next.isProtectedDir) segCdIntoPluginData = true;
    }

    const childOpts = {
      ...options,
      _cdDir: segCdDir,
      _cdRealDir: segCdRealDir,
      _cdIntoPluginData: segCdIntoPluginData,
      _taintedVars: taintedVars,
    };

    const unwrapped = unwrapShellInvocation(segment);
    if (Array.isArray(unwrapped) && unwrapped.length > 0 && _depth < 4) {
      for (const sub of unwrapped) {
        if (isProtectedTrustShellCommand(sub, childOpts, _depth + 1)) {
          return true;
        }
      }
    }

    const substitutions = extractCommandSubstitutions(segment);
    if (substitutions.length > 0 && _depth < 4) {
      for (const sub of substitutions) {
        if (isProtectedTrustShellCommand(sub, childOpts, _depth + 1)) {
          return true;
        }
      }
    }

    if (segment.includes("<<<") || /[<>]\(/.test(segment)) {
      if (matchesProtectedInlinePayload(segment, resolvedTrustRoot)) {
        return true;
      }
      if (_depth < 4) {
        for (const inner of extractProcessSubAndHereStrings(segment)) {
          if (isProtectedTrustShellCommand(inner, childOpts, _depth + 1)) {
            return true;
          }
          for (const innerStages of splitShellPipelines(inner)) {
            const innerPipe = innerStages.join(" | ");
            if (innerPipe && checkPipedShellInputs(`${innerPipe} | sh`, resolvedTrustRoot, childOpts, _depth + 1)) {
              return true;
            }
          }
        }
      }
    }

    const verb = wrapped.verb;
    const isSymlinkCreateCmd =
      verb === "ln" ||
      verb === "mklink" ||
      ((verb === "new-item" || verb === "ni") && /(?:symboliclink|junction|hardlink)/i.test(segment)) ||
      (verb === "cp" && tokens.some((t) => /^-[a-zA-Z]*s[a-zA-Z]*$|^--symbolic-link$/i.test(t)));
    if (isSymlinkCreateCmd) {
      const normSegLower = normalizePosixLower(segment.replace(/["'`\u2018-\u201d]/g, ""));
      const hitsParentInText = Array.from(trustParents).some((tp) => tp && normSegLower.includes(tp));
      if (
        PLUGIN_DATA_DIR_HINT_RE.test(segment) ||
        TRUST_STORE_HINT_RE.test(segment) ||
        (resolvedTrustRoot && normSegLower.includes(resolvedTrustRoot)) ||
        hitsParentInText ||
        tokens.some((tok) => {
          const tokClean = tok.replace(/["'`\u2018-\u201d]/g, "");
          if (!tokClean || tokClean.startsWith("-")) return false;
          const tokReal = normalizePosixLower(
            resolveRealPathBestEffort(tokClean, { baseDir: segCdRealDir || options.workspaceDir }),
          );
          const inTrustParent = Array.from(trustParents).some(
            (tp) => tp && (tokReal === tp || tokReal.startsWith(`${tp}/`)),
          );
          return (
            PLUGIN_DATA_DIR_HINT_RE.test(tokClean) ||
            PLUGIN_DATA_DIR_HINT_RE.test(tokReal) ||
            inTrustParent ||
            isProtectedTrustStorePath(tokClean, {
              dataDir: options.dataDir,
              workspaceDir: segCdRealDir || options.workspaceDir,
            })
          );
        })
      ) {
        return true;
      }
    }

    const pureRead =
      READ_ONLY_VERBS.has(verb) &&
      !SHELL_WRITE_OPERATOR_RE.test(segment) &&
      substitutions.length === 0;

    for (const tok of tokens) {
      const assign = tok.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.+)$/);
      if (assign) {
        const valNorm = assign[2].replace(/["'`]/g, "").replace(/\\/g, "/").toLowerCase();
        if (TAINTED_VAR_VALUE_RE.test(valNorm) || (resolvedTrustRoot && valNorm.includes(resolvedTrustRoot))) {
          taintedVars.add(assign[1]);
        }
      }
    }
    const psAssign = segment.match(
      /^(?:\[[A-Za-z0-9_.\[\]]+\]\s*)?\$(?:(?:script|global|local|private):)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.+)$/i,
    );
    if (psAssign) {
      const valNorm = psAssign[2].replace(/["'`]/g, "").replace(/\\/g, "/").toLowerCase();
      if (TAINTED_VAR_VALUE_RE.test(valNorm) || (resolvedTrustRoot && valNorm.includes(resolvedTrustRoot))) {
        taintedVars.add(psAssign[1]);
      }
    }

    if ((verb === "pwsh" || verb === "powershell") && tokens.some((t) => PWSH_ENCODED_FLAG_RE.test(t))) {
      return true;
    }

    const isInlineInterpreterCall =
      INTERPRETER_VERBS.has(verb) &&
      (tokens.some(
        (t) =>
          /^-(?:e|p|c|-eval|-print)$/i.test(t) ||
          /^--(?:eval|print)=/i.test(t) ||
          (/^(?:node|bun)$/.test(verb) && /^-[a-z]*[ep][a-z]*$/i.test(t)) ||
          (/^(?:perl|ruby)$/.test(verb) && /^-[a-zA-Z]*[ep]/i.test(t)) ||
          (/^(?:python|python3|py)$/.test(verb) && /^-[a-zA-Z]*c/.test(t)),
      ) ||
        (verb === "deno" && tokens.some((t) => t.toLowerCase() === "eval")) ||
        (verb === "node" && tokens.some((t) => /^(?:--import|--loader|--require|-r)(?:=|$)/i.test(t))));

    if (isInlineInterpreterCall) {
      if (matchesProtectedInlinePayload(segment, resolvedTrustRoot)) {
        return true;
      }
    }

    if (!pureRead && taintedVars.size > 0) {
      const unquotedSeg = segment.replace(/["'`]/g, "");
      for (const v of taintedVars) {
        const varRefRe = new RegExp(`(?:\\$\\{?${v}\\}?|\\$env:${v}\\b|%${v}%)`, "i");
        if (varRefRe.test(unquotedSeg)) {
          return true;
        }
      }
    }

    if (verb === "cd" || verb === "set-location" || verb === "sl" || verb === "pushd") {
      const targetArg = wrapped.rest.find((t) => !t.startsWith("-") && t.toLowerCase() !== "/d");
      if (targetArg) {
        const next = advanceCdState(cdDir, cdRealDir, targetArg, options, resolvedTrustRoot, trustParents);
        cdDir = next.nextLexDir;
        cdRealDir = next.nextRealDir;
        cdIntoPluginData = next.isProtectedDir;
        segCdDir = cdDir;
        segCdRealDir = cdRealDir;
        segCdIntoPluginData = cdIntoPluginData;
      }
    }

    for (let i = 0; i < tokens.length; i++) {
      const cleanTok = normalizeShellTokenPath(tokens[i]);
      const joinedTok = segCdDir && !cleanTok.startsWith("/") ? path.posix.normalize(`${segCdDir}/${cleanTok}`) : cleanTok;
      const realTok = segCdRealDir
        ? normalizePosixLower(
            resolveRealPathBestEffort(tokens[i].replace(/["'`\u2018-\u201d]/g, ""), { baseDir: segCdRealDir }),
          )
        : "";
      const isTrustCli =
        cleanTok.endsWith("scripts/trust/cli.mjs") ||
        cleanTok.endsWith("/trust/cli.mjs") ||
        cleanTok === "trust/cli.mjs" ||
        joinedTok.endsWith("scripts/trust/cli.mjs") ||
        joinedTok.endsWith("/trust/cli.mjs") ||
        realTok.endsWith("scripts/trust/cli.mjs") ||
        realTok.endsWith("/trust/cli.mjs");
      if (isTrustCli && hasMutatingTrustCliSubcommand(tokens, i)) {
        return true;
      }
      const isMcpServer =
        cleanTok.endsWith("scripts/mcp/server.mjs") ||
        cleanTok.endsWith("/mcp/server.mjs") ||
        cleanTok === "mcp/server.mjs" ||
        joinedTok.endsWith("scripts/mcp/server.mjs") ||
        joinedTok.endsWith("/mcp/server.mjs") ||
        realTok.endsWith("scripts/mcp/server.mjs") ||
        realTok.endsWith("/mcp/server.mjs");
      if (isMcpServer && !isHelpOnlyMcpInvocation(tokens, i)) {
        return true;
      }
    }

    const unquotedNormSeg = normalizePosixLower(segment.replace(/["'`\u2018-\u201d]/g, ""));
    const touchesResolvedDir = Boolean(resolvedTrustRoot && unquotedNormSeg.includes(resolvedTrustRoot));
    const touchesHint =
      TRUST_STORE_HINT_RE.test(segment) || TRUST_STORE_HINT_RE.test(segment.replace(/["'`\u2018-\u201d]/g, ""));
    const touchesCdPluginTrust =
      segCdIntoPluginData && /(?:^|[\s"'/`\\])trust(?:[\\/]|$)|settings\.json|ledger\.jsonl/i.test(segment);
    const touchesTokenPath = tokens.some((tok) => {
      const clean = normalizeShellTokenPath(tok);
      const joinedClean = segCdDir && !clean.startsWith("/") ? path.posix.normalize(`${segCdDir}/${clean}`) : clean;
      const resolvedTokHit = Boolean(resolvedTrustRoot && joinedClean.includes(resolvedTrustRoot));
      const tokPath = tok
        .replace(/["'`\u2018-\u201d]/g, "")
        .replace(/^(?:[0-9&]*>>?|[0-9]*<[<>]?)/, "")
        .trim();
      const shiftedFromWs = Boolean(segCdRealDir && segCdRealDir !== initialWorkspaceReal);
      return (
        resolvedTokHit ||
        (Boolean(tokPath) &&
          !tokPath.startsWith("-") &&
          (clean.includes("/") || tok.includes("\\") || shiftedFromWs || Boolean(options.workspaceDir)) &&
          isProtectedTrustStorePath(tokPath, {
            dataDir: options.dataDir,
            workspaceDir: segCdRealDir || options.workspaceDir,
          }))
      );
    });

    if (touchesResolvedDir || touchesHint || touchesCdPluginTrust || touchesTokenPath) {
      if (!pureRead) {
        return true;
      }
    }
  }

  return false;
}

const PURE_VERIFY_NAV_VERBS = new Set(["cd", "set-location", "sl", "pushd", "true"]);

function isPureVerificationCommand(command) {
  const leaves = collectLeafSegments(String(command ?? ""));
  if (leaves.length === 0) return false;
  let hasVerifyLeaf = false;
  for (const leaf of leaves) {
    const cat = classifyCommandCategory(leaf);
    if (cat === "test" || cat === "verify" || cat === "lint") {
      hasVerifyLeaf = true;
      continue;
    }
    if (classifyActionClass({ kind: "tool-command", command: leaf }) === "read") {
      continue;
    }
    const leadVerb = getLeadingVerb(tokenizeSimpleWords(leaf));
    if (PURE_VERIFY_NAV_VERBS.has(leadVerb) && !SHELL_WRITE_OPERATOR_RE.test(leaf)) {
      continue;
    }
    return false;
  }
  return hasVerifyLeaf;
}

function readAxisDocs(trustDir, evidence) {
  let critique = null;
  let securityFindings = null;
  const malformedCritiqueStub = (reason) => ({
    attached: true,
    stale: true,
    malformed: true,
    position: "oppose",
    strongestObjection: reason,
    headSha: null,
  });
  const malformedSecurityStub = {
    attached: true,
    stale: true,
    malformed: true,
    verdict: "FAIL",
    importantCount: 1,
    headSha: null,
  };
  if (trustDir) {
    const critPath = path.join(trustDir, "critique.json");
    if (fs.existsSync(critPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(critPath, "utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || validateCritiqueDocument(parsed).length > 0) {
          critique = malformedCritiqueStub("Schema-invalid critique.json in trustDir");
        } else {
          critique = parsed;
        }
      } catch {
        critique = malformedCritiqueStub("Malformed critique.json in trustDir");
      }
    }
    const secPath = path.join(trustDir, "security-findings.json");
    if (fs.existsSync(secPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(secPath, "utf8"));
        if (
          !parsed ||
          typeof parsed !== "object" ||
          Array.isArray(parsed) ||
          validateFindingsDocument(parsed).length > 0 ||
          typeof parsed.headSha !== "string" ||
          !parsed.headSha.trim()
        ) {
          securityFindings = malformedSecurityStub;
        } else {
          securityFindings = parsed;
        }
      } catch {
        securityFindings = malformedSecurityStub;
      }
    }
  }
  if (!critique && evidence?.critic?.attached) {
    critique = evidence.critic;
  }
  if (!securityFindings && evidence?.security?.attached) {
    securityFindings = evidence.security;
  }
  return { critique, securityFindings };
}

function countSecurityImportant(doc) {
  if (!doc) return 0;
  if (Array.isArray(doc.findings)) {
    return doc.findings.filter((f) => f?.severity === "important").length;
  }
  return Number(doc.importantCount ?? 0);
}

function buildPendingWriteAssessment({
  event,
  scope,
  policy,
  receipts,
  evidence,
  intent,
  headSha,
  unattended = false,
  pendingHumanReviews = null,
}) {
  const absPath = path.resolve(scope.repoRoot, event.filePath);
  const relPath = path
    .relative(path.resolve(scope.repoRoot), absPath)
    .split(path.sep)
    .join("/");
  const cleanRel = relPath.startsWith("..") ? event.filePath.replace(/\\/g, "/") : relPath;
  const fileExists = fs.existsSync(absPath);
  const chunkLines = (Array.isArray(event.chunks) ? event.chunks : []).join("\n").split(/\r?\n/);
  const addedDiff = chunkLines.map((line) => `+${line}`).join("\n");
  const fromHeader = fileExists ? `--- a/${cleanRel}` : "--- /dev/null";
  const diffText = `diff --git a/${cleanRel} b/${cleanRel}\n${fromHeader}\n+++ b/${cleanRel}\n@@ -1,0 +1,${chunkLines.length} @@\n${addedDiff}\n`;
  const numstat = `${chunkLines.length}\t0\t${cleanRel}\n`;
  const boundaries = loadBoundaries(scope.repoRoot).boundaries;
  const raw = assessChange({
    diffText,
    numstat,
    statusText: ` M ${cleanRel}\n`,
    policy,
    receipts,
    boundaries,
    intent,
    unattended,
    pendingHumanReviews,
    action: "local_write",
    headSha,
  });
  return resolveResidual(raw, receipts, {
    headSha,
    priorEvidence: evidence,
    intent,
    policy,
  });
}

function synthesizeSessionAssessment({
  action,
  policy,
  receipts,
  evidence,
  intent,
  headSha,
  changedFiles,
  unattended = false,
  pendingHumanReviews = null,
  critique = null,
  securityFindings = null,
}) {
  const statusText = changedFiles.map((f) => ` M ${f}`).join("\n");
  const raw = assessChange({
    diffText: "",
    numstat: "",
    statusText,
    policy,
    receipts,
    intent,
    critique,
    securityFindings,
    priorEvidence: evidence,
    unattended,
    pendingHumanReviews,
    action,
    headSha,
  });
  if (changedFiles.length === 0) {
    raw.category = intent?.category ?? "core";
  }
  return resolveResidual(raw, receipts, {
    headSha,
    priorEvidence: evidence,
    intent,
    critique,
    securityFindings,
    policy,
  });
}

function hasFreshEvidenceRisk(evidence, headSha, receipts = []) {
  if (!evidence?.riskAssessment) return false;
  const normHead = typeof headSha === "string" && headSha.trim() ? headSha.trim().toLowerCase() : null;
  const topHead = typeof evidence.headSha === "string" && evidence.headSha.trim() ? evidence.headSha.trim().toLowerCase() : null;
  const innerHead =
    typeof evidence.riskAssessment.headSha === "string" && evidence.riskAssessment.headSha.trim()
      ? evidence.riskAssessment.headSha.trim().toLowerCase()
      : null;
  if (normHead) {
    if (!topHead && !innerHead) return false;
    if (topHead && topHead !== normHead) return false;
    if (innerHead && innerHead !== normHead) return false;
  }
  const evidenceTs = evidence.generatedAt || evidence.riskAssessment.predictedAt || null;
  if (evidenceTs && Array.isArray(receipts)) {
    const hasNewerWrite = receipts.some(
      (r) => r?.kind === "file_write" && r.ts && String(r.ts) > String(evidenceTs),
    );
    if (hasNewerWrite) return false;
  }
  return true;
}

function resolveEvidenceOrSessionAssessment({
  action,
  policy,
  receipts,
  evidence,
  intent,
  headSha,
  changedFiles,
  requireChanges = false,
  unattended = false,
  pendingHumanReviews = null,
  trustDir = null,
}) {
  const { critique, securityFindings } = readAxisDocs(trustDir, evidence);
  if (hasFreshEvidenceRisk(evidence, headSha, receipts)) {
    const base = structuredClone(evidence.riskAssessment);
    base.action = action;
    if (policy?.factory?.enabled && unattended && base.unattended !== true) {
      if (
        policy.factory.testsAreLoadBearing !== false &&
        !(base.signals ?? []).some((s) => s.id === "deletes_assertions")
      ) {
        const modifiedTestSet = new Set(changedFiles.filter((f) => isTestFilePath(f)));
        if (Array.isArray(evidence?.clusters)) {
          for (const cl of evidence.clusters) {
            for (const [rel, stat] of Object.entries(cl?.fileStats ?? {})) {
              if (isTestFilePath(rel) && Number(stat?.deletions ?? 0) > 0) {
                modifiedTestSet.add(rel);
              }
            }
          }
        }
        const modifiedTests = [...modifiedTestSet];
        if (modifiedTests.length > 0) {
          base.signals = [
            ...(base.signals ?? []),
            {
              id: "deletes_assertions",
              severity: 3,
              weight: policy?.risk?.weights?.deletes_assertions ?? 0.6,
              evidence: `TESTS_ARE_LOAD_BEARING: pre-existing test modified in unattended run (${modifiedTests.slice(0, 4).join(", ")})`,
            },
          ];
        }
      }
      if (
        !(base.signals ?? []).some((s) => s.id === "large_diff") &&
        Array.isArray(evidence?.clusters)
      ) {
        const seenFiles = new Set();
        let nonExemptLines = 0;
        for (const cl of evidence.clusters) {
          for (const [rel, stat] of Object.entries(cl?.fileStats ?? {})) {
            if (seenFiles.has(rel)) continue;
            seenFiles.add(rel);
            const isExempt =
              /(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i.test(rel) ||
              isTestFilePath(rel) ||
              /\.md$|\.txt$|^docs\//i.test(rel);
            if (!isExempt) {
              nonExemptLines += Number(stat?.additions ?? 0) + Number(stat?.deletions ?? 0);
            }
          }
        }
        const maxUnattendedLines = Number(policy.factory.maxUnattendedChangedLines ?? 400);
        if (nonExemptLines > maxUnattendedLines) {
          base.signals = [
            ...(base.signals ?? []),
            {
              id: "large_diff",
              severity: 2,
              weight: policy?.risk?.weights?.large_diff ?? 0.22,
              evidence: `${nonExemptLines} non-lockfile lines changed exceeds factory unattended cap (${maxUnattendedLines})`,
            },
          ];
        }
      }
      base.unattended = true;
    }
    const reg = detectSessionTestRegression(receipts, { headSha });
    if (!reg.regressed) {
      base.signals = (base.signals ?? []).filter((s) => s.id !== "test_regression");
    } else if (!(base.signals ?? []).some((s) => s.id === "test_regression")) {
      base.signals = [
        ...(base.signals ?? []),
        {
          id: "test_regression",
          severity: 3,
          weight: policy?.risk?.weights?.test_regression ?? 0.65,
          evidence: `regressed test(s): ${reg.commands.slice(0, 2).join(", ")}`,
        },
      ];
    }
    const latestProve = findLatestFreshProveTestReceipt(receipts, { headSha, priorEvidence: evidence });
    if (latestProve?.status === "PROVEN") {
      base.signals = (base.signals ?? []).filter((s) => s.id !== "prove_test_failed");
    } else if (latestProve?.status === "FAILED" && !(base.signals ?? []).some((s) => s.id === "prove_test_failed")) {
      base.signals = [
        ...(base.signals ?? []),
        {
          id: "prove_test_failed",
          severity: 3,
          weight: policy?.risk?.weights?.prove_test_failed ?? 0.7,
          evidence: latestProve.reason || latestProve.summary || "prove-test FAILED",
        },
      ];
    }
    const matchesActiveHead = (docHeadSha) =>
      !headSha ||
      docHeadSha === headSha ||
      (evidence?.freshness === "fresh_rebase_patch_id" &&
        Boolean(evidence?.headSha) &&
        docHeadSha === evidence.headSha);
    if (critique && (critique.malformed === true || matchesActiveHead(critique.headSha))) {
      if (critique.position !== "oppose") {
        base.signals = (base.signals ?? []).filter((s) => s.id !== "critic_opposed");
      } else if (!(base.signals ?? []).some((s) => s.id === "critic_opposed")) {
        base.signals = [
          ...(base.signals ?? []),
          {
            id: "critic_opposed",
            severity: 3,
            weight: policy?.risk?.weights?.critic_opposed ?? 0.65,
            evidence: `design-critic oppose: ${String(critique.strongestObjection ?? "structural objection").slice(0, 140)}`,
          },
        ];
      }
    }
    if (
      securityFindings &&
      (securityFindings.malformed === true || matchesActiveHead(securityFindings.headSha))
    ) {
      if (securityFindings.verdict !== "FAIL" && countSecurityImportant(securityFindings) === 0) {
        base.signals = (base.signals ?? []).filter((s) => s.id !== "security_failed");
      } else if (!(base.signals ?? []).some((s) => s.id === "security_failed")) {
        const firstImp = Array.isArray(securityFindings.findings)
          ? securityFindings.findings.find((f) => f?.severity === "important")
          : null;
        base.signals = [
          ...(base.signals ?? []),
          {
            id: "security_failed",
            severity: 3,
            weight: policy?.risk?.weights?.security_failed ?? 0.7,
            evidence: `security-auditor ${securityFindings.verdict ?? "FAIL"}: ${String(firstImp?.summary ?? securityFindings.summary ?? "important security finding").slice(0, 140)}`,
          },
        ];
      }
    }
    if (intent && changedFiles.length > 0 && !evaluateIntentScope(intent, changedFiles).inScope) {
      if (!(base.signals ?? []).some((s) => s.id === "scope_drift")) {
        base.signals = [
          ...(base.signals ?? []),
          {
            id: "scope_drift",
            severity: 3,
            weight: policy?.risk?.weights?.scope_drift ?? 0.55,
            evidence: `outside intent scope: ${evaluateIntentScope(intent, changedFiles).driftedFiles.slice(0, 4).join(", ")}`,
          },
        ];
      }
    }
    if (
      policy?.factory?.enabled &&
      typeof pendingHumanReviews === "number" &&
      Number.isFinite(pendingHumanReviews)
    ) {
      const maxPending = Number(policy.factory.maxPendingHumanReviews ?? 3);
      if (pendingHumanReviews < maxPending) {
        base.signals = (base.signals ?? []).filter((s) => s.id !== "review_queue_full");
      } else if (!(base.signals ?? []).some((s) => s.id === "review_queue_full")) {
        base.signals = [
          ...(base.signals ?? []),
          {
            id: "review_queue_full",
            severity: 3,
            weight: policy?.risk?.weights?.review_queue_full ?? 0.55,
            evidence: `pending human reviews (${pendingHumanReviews}) reached factory cap (${maxPending})`,
          },
        ];
      }
    }
    return resolveResidual(base, receipts, {
      headSha,
      priorEvidence: evidence,
      intent,
      critique,
      securityFindings,
      policy,
    });
  }
  if (requireChanges && changedFiles.length === 0) {
    return null;
  }
  return synthesizeSessionAssessment({
    action,
    policy,
    receipts,
    evidence,
    intent,
    headSha,
    changedFiles,
    unattended,
    pendingHumanReviews,
    critique,
    securityFindings,
  });
}

function buildActionAssessment({
  event,
  action,
  scope,
  policy,
  receipts,
  evidence,
  intent,
  headSha,
  unattended = false,
  pendingHumanReviews = null,
  trustDir = null,
}) {
  if (event.kind === "tool-write" && event.filePath) {
    return buildPendingWriteAssessment({
      event,
      scope,
      policy,
      receipts,
      evidence,
      intent,
      headSha,
      unattended,
      pendingHumanReviews,
    });
  }
  const changedFiles = collectReceiptPaths(receipts);
  return resolveEvidenceOrSessionAssessment({
    action,
    policy,
    receipts,
    evidence,
    intent,
    headSha,
    changedFiles,
    requireChanges: false,
    unattended,
    pendingHumanReviews,
    trustDir,
  });
}

function loadHookTrustContext(event, options = {}) {
  const scope =
    options.scope ?? resolveEnrolledWorkspaceScope(event.workspaceDir, { baseRef: options.baseRef });
  if (!scope || scope.kind !== "enrolled_repo" || !scope.repoId) {
    return null;
  }

  const policyLoaded = options.policy
    ? { policy: options.policy, error: null }
    : loadRiskPolicy(scope.repoRoot, { baseRef: scope.baseRef });
  if (policyLoaded.error) {
    return null;
  }
  const policy = policyLoaded.policy;

  const settingsRes = readTrustSettings(scope.repoId, { dataDir: options.dataDir });
  if (settingsRes.parseError) {
    return null;
  }

  if (event.conversationId) {
    const convModeRes = readConversationMode(scope.repoId, event.conversationId, { dataDir: options.dataDir });
    if (convModeRes.parseError) {
      return null;
    }
  }

  const trust =
    options.trust ??
    evaluateRepoTrust({
      repoId: scope.repoId,
      conversationId: event.conversationId || null,
      policy,
      dataDir: options.dataDir,
      nowMs: options.nowMs,
    });
  if (!trust || trust.frozen || !trust.chainValid) {
    return null;
  }

  return { scope, policy, trust };
}

function loadHookSessionEvidence(event, scope, options = {}) {
  const trustDir = options.trustDir ?? resolveTrustDir(event);
  const headSha = options.headSha ?? readHeadShaFast(scope.repoRoot);
  const evidence = options.evidence !== undefined ? options.evidence : readEvidenceSnapshot(trustDir);
  const receipts =
    options.receipts !== undefined
      ? options.receipts
      : readConversationReceipts({
          trustDir,
          conversationId: event.conversationId,
          workspaceDir: event.workspaceDir,
          artifactDir: event.artifactDir,
          headSha,
        });
  const intent =
    options.intent !== undefined
      ? options.intent
      : readIntentCard(trustDir, event.conversationId || "default");
  return { trustDir, headSha, evidence, receipts, intent };
}

/**
 * Evaluates `PreToolUse` autonomy decisions strictly on enrolled repos while denying agent mutations to `${PLUGIN_DATA}/trust/**`.
 */
export function evaluateTrustGate(event, options = {}) {
  if (!event || (event.kind !== "tool-write" && event.kind !== "tool-command" && event.kind !== "tool-mcp")) {
    return { decision: "allow" };
  }

  try {
    if (
      event.kind === "tool-write" &&
      isProtectedTrustStorePath(event.filePath, {
        dataDir: options.dataDir,
        workspaceDir: event.workspaceDir,
      })
    ) {
      return {
        decision: "deny",
        reason: "AStack trust-gate: agent writes to protected trust ledger or human settings are forbidden.",
      };
    }
    if (
      event.kind === "tool-command" &&
      isProtectedTrustShellCommand(event.command, {
        dataDir: options.dataDir,
        workspaceDir: event.workspaceDir,
      })
    ) {
      return {
        decision: "deny",
        reason: "AStack trust-gate: shell commands modifying protected trust ledger or human settings are forbidden.",
      };
    }
    if (
      event.kind === "tool-mcp" &&
      /(?:^|_)(?:apply_trust_settings|record_trust_outcome)$/i.test(String(event.toolName ?? ""))
    ) {
      return {
        decision: "deny",
        reason: "AStack trust-gate: agent calls to Control Tower trust mutation tools are forbidden.",
      };
    }
  } catch {
    return {
      decision: "deny",
      reason: "AStack trust-gate: failed closed while checking protected trust store boundary.",
    };
  }

  try {
    const ctx = loadHookTrustContext(event, options);
    if (!ctx) {
      return { decision: "allow" };
    }
    const { scope, policy, trust } = ctx;

    const action = options.action ?? classifyActionClass(event);
    if (action === "read") {
      return { decision: "allow" };
    }

    const { trustDir, headSha, evidence, receipts, intent } = loadHookSessionEvidence(event, scope, options);
    const headless = options.headless ?? isHeadless();
    const unattended = resolveUnattended({ unattended: options.unattended, headless, trust });
    const pendingHumanReviews = resolvePendingHumanReviews(options.pendingHumanReviews);

    if (policy?.factory?.enabled) {
      const maxPending = Number(policy.factory.maxPendingHumanReviews ?? 3);
      if (
        pendingHumanReviews !== null &&
        pendingHumanReviews >= maxPending &&
        (action === "local_write" || action === "push_branch" || action === "open_pr" || action === "merge")
      ) {
        return {
          decision: headless ? "deny" : "force_ask",
          reason: `STOP_IF back-pressure: pending human reviews (${pendingHumanReviews}) reached factory.maxPendingHumanReviews (${maxPending}). Drain the human review queue before queuing more work.`,
        };
      }
      if (
        unattended &&
        policy.factory.testsAreLoadBearing !== false &&
        event.kind === "tool-write" &&
        event.filePath
      ) {
        const absTarget = path.resolve(scope.repoRoot, event.filePath);
        const realRepoRoot = resolveRealPathBestEffort(scope.repoRoot);
        const realTarget = resolveRealPathBestEffort(absTarget);
        const relTarget = path.relative(realRepoRoot, realTarget).split(path.sep).join("/");
        if (fs.existsSync(absTarget) && isTestFilePath(relTarget)) {
          return {
            decision: headless ? "deny" : "force_ask",
            reason: `TESTS_ARE_LOAD_BEARING: modifying pre-existing test file ${relTarget} in an unattended factory run requires human approval.`,
          };
        }
      }
    }

    const assessment =
      options.assessment ??
      buildActionAssessment({
        event,
        action,
        scope,
        policy,
        receipts,
        evidence,
        intent,
        headSha,
        unattended,
        pendingHumanReviews,
        trustDir,
      });

    if (
      action === "local_exec" &&
      isPureVerificationCommand(event.command)
    ) {
      const nonRegBlockers = (assessment.signals ?? []).filter(
        (s) => s.id !== "test_regression" && s.severity === 3,
      );
      if (assessment.residual === "blocked" && nonRegBlockers.length === 0) {
        return { decision: "allow" };
      }
    }

    const category = assessment.category ?? "core";
    const catState = trust.categories?.[category] ?? { level: 0, score: 0 };

    if (
      action === "local_write" &&
      trust.beastOn &&
      !intent &&
      (catState.level <= 1 || assessment.residual !== "low")
    ) {
      const askDecision = headless ? "deny" : "force_ask";
      const verb = headless ? "Blocked" : "Paused";
      return {
        decision: askDecision,
        reason: `${verb}. Local write needs an Intent Card (declare_intent) before editing ${category} at L${catState.level} (T ${catState.score.toFixed(2)}). Residual ${assessment.residual} (R ${Number(assessment.score ?? 0).toFixed(2)}).`,
      };
    }

    const result = evaluateDecisionTable({
      action,
      residual: assessment.residual,
      trustLevel: catState.level,
      category,
      trustScore: catState.score,
      riskScore: assessment.score,
      signals: assessment.signals,
      beastOn: trust.beastOn,
      policy,
      headless,
      isOwnRevert: Boolean(options.isOwnRevert),
    });

    if (result.decision === "deny" && result.reason) {
      const sigIds = new Set((assessment.signals ?? []).map((s) => s.id));
      if (sigIds.has("scope_drift") || sigIds.has("test_regression")) {
        return {
          decision: "deny",
          reason: `${result.reason} Escalate with the 2+ failed hypotheses tried or amend the Intent Card.`,
        };
      }
    }

    return result.reason ? { decision: result.decision, reason: result.reason } : { decision: result.decision };
  } catch {
    return { decision: "allow" };
  }
}

function handoffStatePath(trustDir, conversationId = "default") {
  return path.join(trustDir, `handoff.${sanitizeConversationId(conversationId)}.json`);
}

function readHandoffState(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return { transitions: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return parsed && typeof parsed === "object" && parsed.transitions
      ? parsed
      : { transitions: {} };
  } catch {
    return { transitions: {} };
  }
}

function writeHandoffStateAtomic(filePath, state) {
  if (!filePath) return;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2, 8)}`;
  fs.writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, filePath);
}

function collectReceiptPaths(receipts = []) {
  const paths = new Set();
  for (const r of receipts) {
    if (r?.kind === "file_write" && Array.isArray(r.paths)) {
      for (const p of r.paths) {
        if (typeof p === "string" && p.trim()) paths.add(p.replace(/\\/g, "/"));
      }
    }
  }
  return [...paths];
}

function hasFreshVerifierPass({ receipts, evidence, headSha }) {
  const hasReceipt = receipts.some(
    (r) =>
      r?.kind === "verifier" &&
      r.ok &&
      (r.verdict === "PASS" || r.verdict === "PASS_WITH_NOTES") &&
      (!headSha || !r.headSha || r.headSha === headSha),
  );
  const verifier = evidence?.verifier ?? null;
  const hasEvidence = Boolean(
    verifier &&
      !verifier.stale &&
      (verifier.verdict === "PASS" || verifier.verdict === "PASS_WITH_NOTES") &&
      (verifier.importantCount ?? 0) === 0 &&
      (verifier.reviewViolationCount ?? 0) === 0 &&
      (!headSha || verifier.headSha === headSha),
  );
  return hasReceipt || hasEvidence;
}

function hasMergeCompleted(receipts = []) {
  return receipts.some(
    (r) =>
      r?.ok &&
      ((r.kind === "mcp" && /merge_pull_request/i.test(String(r.toolName ?? ""))) ||
        (r.kind === "command" && /\bgh\s+pr\s+merge\b/i.test(String(r.summary ?? "")))),
  );
}

function hasRollbackReady({ receipts, evidence, intent, headSha }) {
  if (receipts.some((r) => r?.kind === "rollback" && r.ok && (!headSha || !r.headSha || r.headSha === headSha))) {
    return true;
  }
  const rb = hasFreshEvidenceRisk(evidence, headSha, receipts) ? evidence?.riskAssessment?.rollback : null;
  if (rb && rb.kind && rb.kind !== "none" && typeof rb.plan === "string" && rb.plan.trim() && !/^manual rollback/i.test(rb.plan)) {
    return true;
  }
  return Boolean(intent?.rollbackPlan && String(intent.rollbackPlan).trim());
}

/**
 * Evaluates Beast Mode stage-to-stage `Stop` continuation with strict idle, receipt, breaker, human-gate, and transition-cap guards.
 */
export function evaluateStageHandoff(event, options = {}) {
  if (!event || event.kind !== "stop") return { decision: "allow" };
  if (event.fullyIdle !== true || event.terminationReason !== "model_stop") {
    return { decision: "allow" };
  }
  if (event.continuationActive === true) return { decision: "allow" };
  if (typeof event.executionNum === "number" && event.executionNum > 2) {
    return { decision: "allow" };
  }

  try {
    const ctx = loadHookTrustContext(event, options);
    if (!ctx || !ctx.trust.beastOn) {
      return { decision: "allow" };
    }
    const { scope, policy, trust } = ctx;
    const { trustDir, headSha, evidence, receipts, intent } = loadHookSessionEvidence(event, scope, options);
    const headless = options.headless ?? isHeadless();
    const unattended = resolveUnattended({ unattended: options.unattended, headless, trust });
    const pendingHumanReviews = resolvePendingHumanReviews(options.pendingHumanReviews);

    if (
      policy?.factory?.enabled &&
      pendingHumanReviews !== null &&
      pendingHumanReviews >= Number(policy.factory.maxPendingHumanReviews ?? 3)
    ) {
      return { decision: "allow" };
    }

    if (hasMergeCompleted(receipts)) {
      return { decision: "allow" };
    }

    const maxRounds = evidence?.maxReviewRounds ?? policy.maxReviewRounds ?? 3;
    const escalated =
      evidence?.roundState === "escalated" ||
      evidence?.verifier?.verdict === "ESCALATE_HUMAN" ||
      ((evidence?.reviewRound ?? 0) >= maxRounds && evidence?.verifier?.verdict === "FAIL");
    if (escalated) return { decision: "allow" };
    if (evidence?.assertionDelta?.flagged) return { decision: "allow" };
    if (detectSessionTestRegression(receipts, { headSha }).regressed) return { decision: "allow" };
    const latestProve = findLatestFreshProveTestReceipt(receipts, { headSha, priorEvidence: evidence });
    if (latestProve?.status === "FAILED") return { decision: "allow" };
    if (!latestProve && evidence?.proveTest?.attached && (evidence.proveTest.status === "FAILED" || evidence.proveTest.stale)) {
      return { decision: "allow" };
    }
    const isAxisDocStale = (doc) =>
      Boolean(doc?.stale || doc?.malformed) ||
      Boolean(
        headSha &&
          (!doc?.headSha ||
            (doc.headSha !== headSha &&
              !(evidence?.freshness === "fresh_rebase_patch_id" && evidence?.headSha && doc.headSha === evidence.headSha))),
      );
    const axisDocs = readAxisDocs(trustDir, evidence);
    if (axisDocs.critique && (axisDocs.critique.position === "oppose" || isAxisDocStale(axisDocs.critique))) {
      return { decision: "allow" };
    }
    if (
      axisDocs.securityFindings &&
      (axisDocs.securityFindings.verdict === "FAIL" ||
        countSecurityImportant(axisDocs.securityFindings) > 0 ||
        isAxisDocStale(axisDocs.securityFindings))
    ) {
      return { decision: "allow" };
    }

    const changedFiles = collectReceiptPaths(receipts);
    if (intent && changedFiles.length > 0 && !evaluateIntentScope(intent, changedFiles).inScope) {
      return { decision: "allow" };
    }

    const freshness = computeFreshness({ receipts, headSha, priorEvidence: evidence });
    const fresh = freshness === "fresh" || freshness === "fresh_rebase_patch_id";
    const verifiedPass = hasFreshVerifierPass({ receipts, evidence, headSha });

    const riskAssessment = resolveEvidenceOrSessionAssessment({
      action: fresh && verifiedPass ? "merge" : "open_pr",
      policy,
      receipts,
      evidence,
      intent,
      headSha,
      changedFiles,
      requireChanges: true,
      unattended,
      pendingHumanReviews,
      trustDir,
    });
    if (riskAssessment?.residual === "blocked") {
      return { decision: "allow" };
    }

    const category =
      riskAssessment?.category ??
      intent?.category ??
      (changedFiles.length > 0 ? classifyDominantCategory(changedFiles) : "core");
    const catState = trust.categories?.[category] ?? { level: 0, score: 0 };
    const residual = riskAssessment?.residual ?? "low";
    const riskScore = riskAssessment?.score ?? 0;
    const signals = riskAssessment?.signals ?? [];

    let transitionId = null;
    let prompt = null;

    if (fresh && verifiedPass) {
      const mergeRes = evaluateDecisionTable({
        action: "merge",
        residual,
        trustLevel: catState.level,
        category,
        trustScore: catState.score,
        riskScore,
        signals,
        beastOn: trust.beastOn,
        policy,
        headless: false,
      });
      if (mergeRes.decision === "auto_approve" && hasRollbackReady({ receipts, evidence, intent, headSha })) {
        transitionId = "stage3_to_stage4";
        prompt = `Auto Mode Stage 3 -> Stage 4 (Ship): HEAD ${(headSha ?? "").slice(0, 7)} passed isolated pr-verifier with ${residual} residual risk (${category} L${catState.level}). Merge the verified PR, record the rollback receipt, and schedule post-merge watch.`;
      } else {
        return { decision: "allow" };
      }
    } else if (fresh && changedFiles.length > 0) {
      const prRes = evaluateDecisionTable({
        action: "open_pr",
        residual,
        trustLevel: catState.level,
        category,
        trustScore: catState.score,
        riskScore,
        signals,
        beastOn: trust.beastOn,
        policy,
        headless: false,
      });
      if (prRes.decision === "auto_approve") {
        transitionId = "stage2_to_stage3";
        prompt = `Auto Mode Stage 2 -> Stage 3 (Pre-PR Check): HEAD ${(headSha ?? "").slice(0, 7)} verification receipts are fresh (${category} L${catState.level}, residual ${residual}). Run isolated pr-verifier and compile the PR dossier (pr-dossier.mjs --format github) before opening or updating the PR.`;
      } else {
        return { decision: "allow" };
      }
    } else if (intent && intent.approved === true && changedFiles.length === 0) {
      const writeRes = evaluateDecisionTable({
        action: "local_write",
        residual,
        trustLevel: catState.level,
        category,
        trustScore: catState.score,
        riskScore,
        signals,
        beastOn: trust.beastOn,
        policy,
        headless: false,
      });
      if (writeRes.decision === "auto_approve") {
        transitionId = "stage1_to_stage2";
        prompt = `Auto Mode Stage 1 -> Stage 2 (Build & Verify): Intent Card is approved for ${category} (L${catState.level}). Implement the declared scope, run targeted tests on HEAD, and collect fresh verification receipts.`;
      } else {
        return { decision: "allow" };
      }
    }

    if (!transitionId || !prompt) {
      return { decision: "allow" };
    }

    const maxPerStage = options.maxTransitionsPerStage ?? 2;
    const stateFile = trustDir ? handoffStatePath(trustDir, event.conversationId) : null;
    const state = readHandoffState(stateFile);
    const stageKey = `${headSha ?? "none"}:${transitionId}`;
    const priorCount = Number(state.transitions?.[stageKey] ?? 0);
    if (priorCount >= maxPerStage) {
      return { decision: "allow" };
    }

    state.transitions[stageKey] = priorCount + 1;
    state.lastTransition = {
      transitionId,
      headSha: headSha ?? null,
      ts: new Date().toISOString(),
    };
    writeHandoffStateAtomic(stateFile, state);

    return {
      decision: "continue",
      reason: prompt,
    };
  } catch {
    return { decision: "allow" };
  }
}

/**
 * Injects one compact `PreInvocation` `ephemeralMessage` naming active stage, category level, residual risk, and missing receipts when Auto Mode is On.
 */
export function evaluateStageContext(event, options = {}) {
  if (!event || event.kind !== "pre-invocation") return {};

  try {
    const ctx = loadHookTrustContext(event, options);
    if (!ctx || !ctx.trust.beastOn) {
      return {};
    }
    const { scope, policy, trust } = ctx;
    const { trustDir, headSha, evidence, receipts, intent } = loadHookSessionEvidence(event, scope, options);

    const changedFiles = collectReceiptPaths(receipts);
    const freshness = computeFreshness({ receipts, headSha, priorEvidence: evidence });
    const fresh = freshness === "fresh" || freshness === "fresh_rebase_patch_id";
    const verifiedPass = hasFreshVerifierPass({ receipts, evidence, headSha });
    const merged = hasMergeCompleted(receipts);
    const headless = options.headless ?? isHeadless();
    const unattended = resolveUnattended({ unattended: options.unattended, headless, trust });
    const pendingHumanReviews = resolvePendingHumanReviews(options.pendingHumanReviews);

    const stage = merged
      ? "4. Ship"
      : verifiedPass && fresh
        ? "3. Pre-PR Check (ready)"
        : changedFiles.length > 0
          ? "2. Build & Verify"
          : "1. Investigate & Plan";

    const riskAssessment = resolveEvidenceOrSessionAssessment({
      action: verifiedPass && fresh ? "merge" : "open_pr",
      policy,
      receipts,
      evidence,
      intent,
      headSha,
      changedFiles,
      requireChanges: true,
      unattended,
      pendingHumanReviews,
      trustDir,
    });
    const category =
      riskAssessment?.category ??
      intent?.category ??
      (changedFiles.length > 0 ? classifyDominantCategory(changedFiles) : "core");
    const catState = trust.categories?.[category] ?? { level: 0, score: 0, ceiling: 2 };
    const residual = riskAssessment?.residual ?? "low";
    const riskScore = Number(riskAssessment?.score ?? 0).toFixed(2);
    const satisfiedIds = new Set((riskAssessment?.satisfied ?? []).map((s) => s.id));
    const missing = (riskAssessment?.requiredMitigations ?? []).filter((id) => !satisfiedIds.has(id));

    const hintParts = [];
    if (!intent && (catState.level <= 1 || residual !== "low")) {
      hintParts.push("declare Intent Card via declare_intent before writes");
    }
    if (missing.length > 0) {
      hintParts.push(`missing mitigations: ${missing.join(", ")}`);
    } else if (!fresh && changedFiles.length > 0) {
      hintParts.push(`HEAD freshness=${freshness}`);
    } else {
      hintParts.push(`ceiling L${catState.ceiling}, promotion=${trust.promotionMode}`);
    }

    const ephemeralMessage = `AStack Auto Mode active (stage=${stage}, category=${category}, L${catState.level} T=${catState.score.toFixed(2)}, residual=${residual} R=${riskScore}; ${hintParts.join("; ")}).`;
    return {
      injectSteps: [{ ephemeralMessage }],
    };
  } catch {
    return {};
  }
}
