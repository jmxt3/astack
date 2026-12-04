---
name: deslop
description: "Use when inspecting a branch diff before committing to remove unnecessary helpers, dead compatibility layers, defensive clutter, and scope creep."
---

# Deslop

Before calling any non-trivial change done, step back and audit your own diff like an unforgiving senior staff reviewer (`principle-laziness-protocol`, `principle-subtract-before-you-add`, `principle-minimize-reader-load`).

Pair this pass with [`no-comments`](../no-comments/SKILL.md) (or the `comment-sicko` subagent) for pure comment/type-suppression hygiene, [`unslop`](../unslop/SKILL.md) for prose AI-tell cleanup, and [`audit-architecture`](../audit-architecture/SKILL.md) or [`architect`](../architect/SKILL.md) when a larger module needs structural surgery.

## 1. Inspect the Entire Diff Unfiltered

Run `git status` and inspect the full diff (`git diff` / `git diff --cached` / `git diff origin/main...HEAD`) — never rely on memory of what you touched.

Check **scope boundary** first:
- Did unrelated formatting, lockfile churn, debug scripts, or leftover scratch edits slip in? Revert them.
- Did you accidentally leave two ways to do the same task (`principle-migrate-callers-then-delete-legacy-apis`)? Migrate callers and delete the old way in the same change.

## 2. Cut Slop Line by Line

- **Single-use abstractions & pass-through wrappers**: Inline trivial one-off helpers that hide nothing and add indirection (`skills/architect/references/design-red-flags.md`). Conversely, combine duplicated copy-paste blocks into one shared parameterized helper.
- **Speculative configurability & dead code**: Delete unused parameters, unreachable fallback branches, unused imports/exports, and compatibility shims for callers that no longer exist.
- **Silent failure & defensive clutter**: Replace empty `catch {}`, bogus defaults, and "handle impossible state silently" checks at internal call sites with boundary validation + failing loudly (`principle-boundary-discipline`, `principle-fix-root-causes`).
- **Explanatory / band-aid comments & suppressions**: Delete narrating comments (`// increment counter`), justification comments explaining away hacks (`// fallback just in case`), `@ts-ignore` / `@ts-expect-error` / `eslint-disable` bandaids, and `any` casts (`no-comments`).
- **Short-circuit test weakening**: Check every test diff carefully — never loosen assertions, mock away the code under test, or add permissive fallbacks just to turn red tests green.

## 3. Re-Verify After the Final Edit

A cleanup edit invalidates earlier runs (`principle-prove-it-works`):

1. Run static checks (typecheck, linter, build, `agy plugin validate` if editing a plugin).
2. Re-run the full relevant test suite (`--test`, unit + integration).
3. Re-run empirical runtime proof (`control-ui` / `control-cli` / project `verify-*` skill) if behavior or control flow changed.

Report only checks run **after** your last cleanup edit.
