# Receiving Human and External Code Review Feedback

Handle human maintainer, peer, and external PR review comments with technical verification rather than social compliance or defensive argument. Pair this reference with [`bugbot-triage.md`](./bugbot-triage.md) for automated bot comments.

## 1. Anti-sycophancy posture

- **Never open with performative agreement.** Ban filler phrases (`"You're absolutely right!"`, `"Great catch!"`, `"Thanks for pointing that out!"`).
- Verify the technical claim first, then restate the concrete behavior change, reply with code proof, or ask a specific question. The fix or verified technical explanation speaks for itself.

## 2. All-or-nothing clarification gate

If a multi-item review leaves **any** single item unclear, ambiguous, or underspecified:

1. **Stop before editing any file.** Do not implement the "clear" subset while guessing or deferring the unclear items, because partial edits often invalidate each other.
2. Point to the exact unclear items (`file:line` or quoted point) and ask concrete clarifying questions first.
3. Implement only after the full review set is unambiguous.

## 3. Five-point external verification checklist

Before implementing any external reviewer suggestion:

1. **Technically valid for this codebase.** Does the suggested bug, edge case, or API behavior exist in actual code?
2. **Preserves existing behavior and compatibility.** Would applying the change break an intentional caller, public contract, or required platform constraint?
3. **Respects why the current code exists.** Check `git blame`, prior ADRs, and surrounding callers so you do not remove an intentional guard.
4. **Full repository context.** Does the reviewer have visibility across callers and scripts outside the shown hunk?
5. **Honors owner decisions.** If an external reviewer contradicts an explicit requirement or prior owner choice, confirm before flipping behavior.

## 4. YAGNI grep check

Whenever a reviewer asks to "implement properly", generalize an interface, or add configurability/flags:

- Grep the repository (`rg`) for actual callers first.
- If zero real callers need the extra surface, point out the unused surface concisely (`0` callers in repo; keep tight or remove dead wrapper) instead of adding speculative abstractions.

## 5. Ordered execution and verification

1. Resolve any **clarification questions** across all items first.
2. Fix **blocking issues** first (broken behavior, security, failing contracts).
3. Apply verified **simple fixes** next (single-file adjustments, typos, targeted checks).
4. Apply **complex fixes** last (multi-file or design adjustments).
5. Test and verify every single item empirically after its fix before pushing or replying.

## 6. Replies and factual corrections

- Reply inline on the GitHub comment thread (via `gh api` or `add_reply_to_pull_request_comment` with structured JSON inputs, never shell interpolation) citing the exact commit SHA once pushed.
- If you pushed back on a comment and verification later shows the reviewer was right, state the mistake plainly in one factual sentence with the new proof and zero self-deprecation.
