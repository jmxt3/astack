# Authoring a Skill

Every new or edited skill follows three gates before landing in AStack.

## 1. Frontmatter and discovery contract

- **Manual-only by default.** List every user-invoked or workflow-heavy skill in `manualOnlySkills` inside `scripts/catalog.json` (`disable-model-invocation: true`), keeping its `description:` as a crisp one-line summary for humans.
- **Trigger-only auto-invoke descriptions.** Every auto-invocable skill must stay `<= 260` bytes and include an explicit trigger clause (`Use when...`, `Use for...`, or `Use /slug...`, ideally at the start) matching `AUTO_INVOKE_TRIGGER_REGEX` in `scripts/catalog.mjs`. Describe **when** to invoke, never internal workflow steps, so the agent does not shortcut the skill body from its description alone.
- **Size ceiling.** Keep every `SKILL.md` well below Antigravity's `24,000`-byte per-file truncation cap (`MAX_ANTIGRAVITY_BYTES`). Move detailed rubrics, checklists, and examples into `references/` or `scripts/` via relative Markdown links.

## 2. Match the form to the failure

Choose the prompt shape that matches how agents actually fail when running the skill.

| Failure type | Symptom under pressure | Required form |
| --- | --- | --- |
| **Discipline failure** | Agent skips a hard step when rushed or near completion | Explicit prohibition plus an anti-rationalization table naming each excuse |
| **Shaping failure** | Agent complies superficially but produces the wrong structure or weak quality | Positive recipe and concrete output contract (prohibitions alone backfire under competing incentives) |
| **Omission failure** | Agent drops a required evidence field, check, or tradeoff section | Required template slot or table column validated before completion |
| **Conditional rule** | Rule applies only in specific contexts | Observable binary predicate (zero vague nuance clauses or "use judgment" escapes) |

## 3. Wording micro-tests before full eval

Before running a full blinded comparison in [eval.md](./eval.md), test risky wording edits with quick micro-tests.

1. Run **5+ fresh-context reps** on a tiny synthetic task against a **no-guidance control**. Stop immediately if the control already passes; only optimize rules that close a real failure gap.
2. Inspect every flagged hit manually. Do not extrapolate from aggregate counts alone.
3. Measure pass/fail variance across reps. If variance stays high, sharpen the predicate or convert a vague prohibition into a positive output contract before promoting the edit to `playbooks/eval.md`.

## 4. Information hierarchy and pruning

- **Context load vs cognitive load.** Context load is total loaded tokens; cognitive load is competing constraints held active at once. Defer heavyweight reference material behind short context pointers (`references/*.md`) so only active rules occupy working attention.
- **Leading words over negation.** Place positive action directives at the start of rules (`Always verify...`, `Report...`). Avoid burying rules inside triple negatives.
- **Defend against premature completion.** Agents routinely treat passing a partial check or seeing a summary prompt as done. Sharpen explicit completion criteria before adding post-completion steps across a real context boundary (or a dedicated verifier subagent).
- **Prune no-ops and sediment.** Delete instructions that merely restate base model habits (**no-ops**) and legacy instructions contradicted by newer rules (**sediment**) on every revision.

## 5. Deterministic validation

Run both validators after any skill or playbook edit:

```bash
node scripts/validate-astack.mjs
agy plugin validate --strict .
```
