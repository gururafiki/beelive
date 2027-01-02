"""What there is to do on GitHub, and what was said about it. This only reads.

    python3 tools/tasks.py       the open issues, by what has to happen next
    python3 tools/tasks.py 8     one issue or pull request with its conversation

Everybody can see this repository, and agents do what they read. So only texts from the owner's account come out.
Agents write in his name too, so their comments begin with "**Claude".
"""

import json
import subprocess
import sys

OWNER, REPOSITORY = "gururafiki", "gururafiki/beelive"


def github(path: str):
    """GitHub's answer. A list comes with all its pages."""
    command = ["gh", "api", "--paginate", "--slurp", f"repos/{REPOSITORY}/{path}"]
    pages = json.loads(subprocess.run(command, check=True, stdout=subprocess.PIPE).stdout)
    return [row for page in pages for row in page] if isinstance(pages[0], list) else pages[0]


def from_owner(text: dict) -> bool:
    return (text["user"] or {}).get("login") == OWNER


def from_agent(text: dict) -> bool:
    """GitHub notes what came through Claude's app. In a terminal, Claude uses the owner's own access, so there its text has to say it."""
    return bool(text.get("performed_via_github_app")) or text["body"].startswith("**Claude")


def answered(number: int) -> bool:
    """The owner has written something since an agent wrote there last."""
    by_agent = [from_agent(comment) for comment in github(f"issues/{number}/comments") if from_owner(comment)]
    return True in by_agent and not by_agent[-1]


def next_step(issue: dict) -> str:
    if OWNER in [person["login"] for person in issue["assignees"]]:
        return "Answered by the owner, so go on" if answered(issue["number"]) else "Waits for the owner"
    if issue["status"]["name"] == "Todo":
        return "Needs another issue first" if issue["issue_dependencies_summary"]["blocked_by"] else "Free"
    return issue["status"]["name"]


def overview() -> list[str]:
    limit = github("interaction-limits")
    # A comment on a pull request reaches the agent that watches it, past this file. So strangers must not be able to write one
    if limit.get("limit") != "collaborators_only":
        return ["STOP, and start nothing. Strangers can write here, and agents would read it. The owner has to switch on:",
                "Settings → Moderation options → Interaction limits → Limit to repository collaborators → 6 months"]
    steps: dict[str, list[str]] = {}
    for issue in github("issues?state=open&per_page=100"):
        if from_owner(issue) and "pull_request" not in issue:
            steps.setdefault(next_step(issue), []).append(f"  #{issue['number']} {issue['title']}")
    ideas = steps.pop("Backlog", [])
    lines = [line for step in sorted(steps) for line in [step, *steps[step]]]
    return [*lines, f"Backlog: {len(ideas)}", f"Strangers can't write here until {limit['expires_at'][:10]}"]


def conversation(number: int) -> list[str]:
    issue = github(f"issues/{number}")
    if not from_owner(issue):
        return [f"#{number} is not from the owner. Leave it alone."]
    texts = github(f"issues/{number}/comments?per_page=100")
    if "pull_request" in issue:
        texts += github(f"pulls/{number}/reviews?per_page=100") + github(f"pulls/{number}/comments?per_page=100")
    lines = [f"#{number} {issue['title']}", issue["body"] or ""]
    for text in sorted(filter(from_owner, texts), key=lambda text: text.get("created_at") or text["submitted_at"]):
        if text["body"]:
            place = f", {text['path']}:{text['line'] or text['original_line']}" if "path" in text else ""
            reply = f", answers {text['in_reply_to_id']}" if "in_reply_to_id" in text else ""
            lines.append(f"\n--- {'Agent' if from_agent(text) else 'Owner'}, comment {text['id']}{place}{reply}\n{text['body']}")
    strangers = len(texts) - len([*filter(from_owner, texts)])
    return [*lines, f"\n{strangers} texts of others are left out"] if strangers else lines


if __name__ == "__main__":
    print("\n".join(conversation(int(sys.argv[1])) if len(sys.argv) > 1 else overview()))
