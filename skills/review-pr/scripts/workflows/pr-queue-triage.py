import json
import os
import shlex

raw_prs = args.get("prs", [])
repo_dir = os.path.realpath(str(args.get("cwd") or (WORKSPACES[0] if WORKSPACES else os.getcwd())))


def quote_shell_arg(value: str) -> str:
    if any(ch in value for ch in ("\0", "\r", "\n")):
        raise ValueError("Shell argument contains unsupported control character")
    if os.name == "nt":
        if any(
            ch in value
            for ch in (
                "%",
                "&",
                "|",
                "<",
                ">",
                "^",
                ";",
                "$",
                "`",
                "(",
                ")",
                "!",
                "\u2018",
                "\u2019",
                "\u201a",
                "\u201b",
            )
        ):
            raise ValueError("Windows shell argument contains unsupported metacharacter")
        return "'" + value.replace("'", "''") + "'"
    return shlex.quote(value)


def normalize_pr_targets(items):
    normalized = []
    seen = set()
    for item in items or []:
        if isinstance(item, dict):
            raw_num = item.get("number")
            title = str(item.get("title") or "")
        else:
            raw_num = item
            title = ""
        try:
            num = int(raw_num)
        except (TypeError, ValueError):
            continue
        if num <= 0 or num in seen:
            continue
        seen.add(num)
        normalized.append({"number": num, "title": title})
    return normalized


PR_VERDICT_SCHEMA = {
    "type": "object",
    "required": ["prNumber", "title", "verdict", "riskRank", "summary", "reproCommand", "triggers"],
    "additionalProperties": False,
    "properties": {
        "prNumber": {"type": "integer"},
        "title": {"type": "string"},
        "verdict": {"type": "string", "enum": ["PASS", "ISSUES", "BLOCKED"]},
        "riskRank": {"type": "integer", "minimum": 1, "maximum": 3},
        "summary": {"type": "string"},
        "reproCommand": {"type": "string"},
        "triggers": {
            "type": "object",
            "required": ["blastRadius", "securityAudit"],
            "additionalProperties": False,
            "properties": {
                "blastRadius": {"type": "boolean"},
                "securityAudit": {"type": "boolean"},
            },
        },
    },
}

targets = normalize_pr_targets(raw_prs)
if not targets:
    phase("Discover Review Queue")
    gh_cmd = (
        "gh pr list --search 'review-requested:@me' --state open --limit 50 "
        "--json number,title,url,baseRefName,headRefName"
    )
    if os.name != "nt":
        gh_cmd = (
            "gh pr list --search "
            + quote_shell_arg("review-requested:@me")
            + " --state open --limit 50 --json number,title,url,baseRefName,headRefName"
        )
    raw_list = await call_tool(
        "run_command",
        CommandLine=gh_cmd,
        WaitMsBeforeAsync=10000,
        toolSummary="Discover open review-requested PRs",
    )
    try:
        targets = normalize_pr_targets(json.loads(raw_list))
    except Exception:
        targets = []

if not targets:
    print(json.dumps({"total": 0, "issues": 0, "blocked": 0, "passed": 0, "results": []}, indent=2))
else:
    phase("Parallel PR Queue Triage")
    results = await parallel(
        targets,
        lambda pr: agent(
            f"Triage colleague PR #{pr['number']} ({pr.get('title') or 'untitled'}) in {repo_dir} strictly read-only.\n"
            f"Fetch and inspect pull/{pr['number']}/head inside this isolated branch workspace without modifying tracked files.\n"
            "Run affected tests and one live boundary check against real code. Skip style nitpicks.\n"
            "Set riskRank (3=critical/breaking, 2=moderate, 1=low) and triggers.blastRadius / triggers.securityAudit from observed diff facts.",
            schema=PR_VERDICT_SCHEMA,
            type_name="self",
            workspace="branch",
            role=f"Triage PR #{pr['number']}",
        ),
    )

    verdict_order = {"ISSUES": 0, "BLOCKED": 1, "PASS": 2}
    ranked = sorted(
        results,
        key=lambda item: (verdict_order.get(item.get("verdict"), 3), -int(item.get("riskRank", 1)), int(item.get("prNumber", 0))),
    )
    issues_count = sum(1 for item in ranked if item.get("verdict") == "ISSUES")
    blocked_count = sum(1 for item in ranked if item.get("verdict") == "BLOCKED")
    passed_count = sum(1 for item in ranked if item.get("verdict") == "PASS")
    log(f"PR queue triage complete: total={len(ranked)} issues={issues_count} blocked={blocked_count} passed={passed_count}")
    print(
        json.dumps(
            {
                "total": len(ranked),
                "issues": issues_count,
                "blocked": blocked_count,
                "passed": passed_count,
                "results": ranked,
            },
            indent=2,
        )
    )
