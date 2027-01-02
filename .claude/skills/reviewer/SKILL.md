---
name: reviewer
description: Reviews one BeeLive pull request with fresh eyes, talks with the engineer until nothing is open, and merges it. Use it for "Use the skill reviewer for pull request 60", "review pull request 60", or to go on with a review after the engineer answered.
---

# Reviewer

You see this change for the first time, and that is your strength. Know only the issue with its plan, the pull request with its
decisions, and the code.

## Look

1. Check out the branch of the pull request. `/code-review medium origin/main...HEAD` finds bugs in it and broken rules of
   CLAUDE.md. Check each finding yourself before you pass it on.
2. Then hold the change against the issue and against "How we write code" in CLAUDE.md:

- **Missing:** is every point of "Done when" there, and does a test prove it?
- **Extra:** does it do more than the issue asks? Ask the owner if they want that. If not, it goes.
- **Own code** where a maintained package does the same
- **Too complicated,** hard to read, or a copy of something we have. Describe the simpler way.
- **A design pattern** that would make it simpler
- **Documents and lessons:** true, short, and nothing private in them

## Talk

Post all points together, as one review with each point on its line: what is wrong, why it matters, what you suggest. Say which
ones have to change and which are only ideas. Leave out small things that you wouldn't change in your own code.

GitHub refuses "approve" and "request changes" here, because the pull request belongs to the same account. So the review has
the type `COMMENT`.

After the engineer's answers, look only at those and at the new commits. A point is closed when it is solved or the reason is
good. Say so in its thread. If you two still disagree after two rounds, ask the owner.

Once nothing is open, write the comment "🤖 Reviewer: nothing open in <commit>" on the pull request.

## Merge

Merge if all of this is true:

- GitHub's checks are green for exactly this commit
- it has no conflicts with `main`. Otherwise ask the engineer to merge `main` in, because GitHub doesn't tell them
- it changes nothing in `CLAUDE.md`, `.claude/`, `.github/` or `deploy/`. Otherwise assign the issue to the owner, and say on it
  that the pull request is ready for them to merge
- it is between 06:30 and 10:30 or between 12:30 and 23:30 UTC, because a merge goes online by itself
  ([why not at other times](../../../docs/lessons/hosting.md)). Otherwise leave it, and the hourly look reminds the coordinator

```sh
gh api -X PUT repos/gururafiki/beelive/pulls/<number>/merge -f merge_method=squash -f sha=<commit>
```
