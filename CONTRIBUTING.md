# Contributing to AStack

Pull requests, bug reports, verification improvements, and documentation updates are welcome for `jmxt3/astack`, including AI-assisted PRs backed by real command output. See [README.md](./README.md#credits) for attribution and [LICENSE](./LICENSE) for license terms.

## Repository layout

- [`plugin.json`](./plugin.json) defines the Antigravity plugin manifest, version, and suggested prompts.
- [`skills/`](./skills) contains `70` Antigravity skills (`SKILL.md` entrypoints, playbooks, references, and Node 22+ helper scripts).
- [`agents/`](./agents) defines the `6` custom agents (`astack-engineer`, `astack-agent`, `comment-sicko`, `pr-verifier`, `design-critic`, and `security-auditor`).
- [`rules/`](./rules) holds optional routing rules ([`astack-orchestration.md`](./rules/astack-orchestration.md)).
- [`hooks.json`](./hooks.json) and [`scripts/hooks/`](./scripts/hooks) provide `10` `SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, and `Stop` lifecycle hooks (`4` enabled by default and `6` opt-in).
- [`mcp_config.json`](./mcp_config.json) and [`scripts/mcp/`](./scripts/mcp) implement the local `astack_trust` stdio server, the `9` unified MCP App views, standalone static HTML templates, and the local UI dev host (`dev-host.mjs`).
- [`scripts/trust/`](./scripts/trust/index.mjs) exports the zero-dependency trust core, canonical outcome ledger verification, payload builders, and PR dossier compiler.
- [`scripts/cloud/`](./scripts/cloud/probe-remote.mjs) and [`scripts/build-cloud-skill.mjs`](./scripts/build-cloud-skill.mjs) build and probe the portable Cloud Skill Pack for Remote Agents sessions.
- [`sidecars/astack_timeline/`](./sidecars/astack_timeline/sidecar.json) serves the optional observe-only AStack Timeline panel.
- [`scripts/`](./scripts) holds [`validate-astack.mjs`](./scripts/validate-astack.mjs), [`catalog.mjs`](./scripts/catalog.mjs), [`catalog.json`](./scripts/catalog.json), [`upstream-watch.mjs`](./scripts/upstream-watch.mjs), [`upstream-watch.json`](./scripts/upstream-watch.json), and test suites under [`scripts/test/`](./scripts/test).
- [`docs/`](./docs) holds [the user guide](./docs/user-guide.md), [the 10-part course](./docs/guide/README.md), [hands-on tutorials](./docs/tutorials/README.md), [architecture reference](./docs/architecture-and-swarm.md), [MCP Apps and cloud reference](./docs/mcp-apps-and-cloud.md), and automation templates.
- [`.agents/skills/verify-astack/`](./.agents/skills/verify-astack/SKILL.md) documents project-local runtime checks for driving AStack CLIs and hooks against scratch fixtures.

## Antigravity plugin invariants

[`scripts/validate-astack.mjs`](./scripts/validate-astack.mjs) and `agy plugin validate --strict` check seven invariants on every change.

1. **Skill frontmatter.** Every `skills/<name>/SKILL.md` allows only official keys (`name`, `description`, boolean `disable-model-invocation`, `license`, `compatibility`), matches `name` to the folder name, and keeps the body at or below `24,000` bytes. Manual-only skills (`51` total, comprising `24` `principle-*` skills and `27` explicit entrypoints in [`scripts/catalog.json`](./scripts/catalog.json)) set `disable-model-invocation: true`, and `19` workflow skills remain auto-invocable.
2. **Agent frontmatter.** Every `agents/<name>.md` allows only Antigravity agent keys (`name`, `description`, `mainAgent`, `subagent`, `model`, `tools`, `commandExecutionPolicy`, `skills`, `inheritMcp`, `inheritCustomizations`) and matches `name` to the filename stem. Permanent subagents set `mainAgent: false`, `subagent: true`, and `model: inherit`.
3. **Never shadow native commands or built-in skills.** Never add a skill folder matching any of the `18` native slash commands or `15` built-in reserved names in `RESERVED_SKILL_NAMES` inside [`catalog.mjs`](./scripts/catalog.mjs). Keep slice fan-out in [`skills/fanout/`](./skills/fanout/SKILL.md). Update [`native-commands.json`](./skills/astack-mode/references/native-commands.json) and run `node scripts/validate-astack.mjs --write-native-commands` if Antigravity's command list changes.
4. **Cross-platform Node 22+ scripts.** Bundled CLIs and hooks run with `node` (`>= 22.6`, `22.18+` or `23.6+` for unflagged TypeScript stripping) on Windows, macOS, and Linux.
5. **No broken links or prohibited leaks.** Relative links in Markdown files must resolve to existing files, and content must pass `CURSOR_LEAK_PATTERNS` in [`scripts/validate-astack.mjs`](./scripts/validate-astack.mjs).
6. **Plan-inclusive model guidance.** Do not hardcode paid-tier model IDs in default rules or skills. Leave subagent model selection on `inherit` unless a skill (such as `/arena` or high-volume read sweeps) states otherwise.
7. **Zero-runtime-dependency MCP UI bundles.** After `npm ci` (dev-only `esbuild` and `@modelcontextprotocol/ext-apps`), run `node --run build:mcp-ui` to rebuild committed bundles under `scripts/mcp/ui/` and `node --run check:mcp-ui` to verify bundle determinism, size budgets, and zero `node_modules` inputs in view modules and static templates.

## Read-only upstream watch and frontmatter policy

Run [`scripts/upstream-watch.mjs`](./scripts/upstream-watch.mjs) to inspect upstream diffs in an OS temp cache without writing inside the repository, or reapply the `manualOnlySkills` policy from [`scripts/catalog.json`](./scripts/catalog.json):

```bash
node scripts/upstream-watch.mjs --source-id all --fetch --json
node scripts/validate-astack.mjs --apply-frontmatter-policy
```

[`upstream-watch.mjs`](./scripts/upstream-watch.mjs) exits with code `2` if you pass an `--out` path inside the AStack repository.

## Verify your changes locally

Install dev dependencies once for UI bundling, run structural validation, build or verify UI and cloud packs, and run the full [`package.json`](./package.json) test matrix (`test:plugin`, `test:sidecar`, `test:trust`, `test:helpers`, `test:watch-pr`, `test:statechart`, `test:security-audit`, `test:eval`, `test:mcp`, and `test:cli`):

```bash
npm ci
node --run validate
node --run build:mcp-ui
node --run check:mcp-ui
node --run build:cloud-skill
node --run test
node --run dev:mcp-ui
agy plugin validate --strict --json .
node scripts/validate-astack.mjs --write-native-commands
```

If `agy` is unavailable in your shell, run `node --run validate -- --no-agy` for structural, link, and leak checks.

## Pull request guidelines

- Open focused PRs with **Why**, **What changed**, **Scope**, **Blast Radius**, and the compiled AStack proof block (`pr-dossier.mjs --format github`).
- Run `/deslop`, `/no-comments`, `/unslop`, and `/pre-pr` before requesting review.
- Keep commits scoped to the issue and follow [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
