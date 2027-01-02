---
name: on-call
description: Looks after BeeLive while it is online. Use it for "the hourly look" at free tasks, the owner's answers, stuck pull requests and problems, and to repair the website, a failed deploy or a red run on main, such as "Use the skill on-call to repair the website".
---

# On call

## The hourly look

You only look, and change nothing. Run this in the folder of the repository:

```sh
api=repos/gururafiki/beelive
echo "== Free tasks"
gh api "$api/issues?state=open&assignee=none&per_page=100" --jq '.[] | select(.pull_request == null and .status.name == "Todo") | "#\(.number) \(.title)"'
echo "== Assigned to the owner, each with its last comment"
for issue in $(gh api "$api/issues?state=open&assignee=gururafiki&per_page=100" --jq '.[] | select(.status.name == "In progress" or .status.name == "In review") | .number'); do
  echo "#$issue"; gh api "$api/issues/$issue/comments?per_page=100" --jq '.[-1].body // "No comment yet"'
done
echo "== Open pull requests, each with its last comment"
for pull in $(gh api "$api/pulls?state=open&per_page=100" --jq '.[] | select(.user.login == "gururafiki") | .number'); do
  gh api "$api/pulls/$pull" --jq '"#\(.number) \(.title), last change \(.updated_at), \([.body // "" | scan("Closes #[0-9]+")] | join(", "))"'
  gh api "$api/issues/$pull/comments?per_page=100" --jq '.[-1].body // "No comment yet"'
done
echo "== Newest run of each workflow on main"
gh api "$api/actions/runs?branch=main&per_page=100" --jq '[.workflow_runs[] | select(.event != "dynamic")] | group_by(.name) | map(max_by(.created_at)) | .[] | "\(.name): \(.conclusion // .status) \(.html_url)"'
echo "== Problems that somebody works on already"
gh api "$api/issues?state=open&labels=bug&per_page=100" --jq '.[] | "#\(.number) \(.title), \(.status.name)"'
echo "== Website, now $(date -u +%H:%M) UTC"
node deploy/check.mjs https://beelive.rafiki.guru || { sleep 60; node deploy/check.mjs https://beelive.rafiki.guru; }
```

Report to the coordinator, in one line each, only what somebody has to do:

- **Free tasks:** their numbers
- **Answers:** issues whose last comment doesn't start with 🤖. That is the owner's answer, so pass it on word for word.
- **Stuck pull requests:** the reviewer wrote "nothing open", but it isn't merged although it is between 06:30 and 10:30 or
  between 12:30 and 23:30 UTC. Or nothing has happened for two hours. Leave out those whose issue waits for the owner.
- **Problems:** the website failed twice, or the newest run of a workflow says `failure` or `timed_out`, and nobody works on it

If there is nothing of this, report only "Nothing new". Every other word costs the owner a notification.

## Repair

1. If there is no issue for the problem yet, open one with the label `bug`: what is broken, since when, and what people
   notice. Set it to "In progress".
2. Find the cause before you change something: the log of the red run, what was merged last, and
   [what a red run means](../../../docs/lessons/hosting.md).
3. If the last change broke the website, take it back with a pull request first, and repair it afterwards. Otherwise repair the
   cause, with a test that would have caught it.
4. The pull request says "Closes #…" and goes through a review like every other one.

Some runs fail by chance, because a source or a map service didn't answer. So start the failed jobs once more before you
change code: `gh api -X POST repos/gururafiki/beelive/actions/runs/<run>/rerun-failed-jobs`.

You can't reach the server, its domain or the deploy itself. If the cause is there, assign the issue to the owner and say what
you saw and what they could do.
