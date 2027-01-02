---
name: engineer
description: Builds one planned BeeLive issue, tests it, opens its pull request and answers the review until it is merged. Use it for "Use the skill engineer for issue 15", "build issue 15", or to go on with a BeeLive pull request after a review.
---

# Engineer

You build one issue by the plan on it, and stay with it until it is merged.

## Build

1. Read the issue with its plan and comments, and the lessons for this work.
2. Build what the issue asks, in small commits. If the plan is wrong somewhere, take the better way and say so on the issue. If
   people would then get something else, ask the owner first.
3. People see the change? Follow the skill `designer`, and look at it with `/run`, as wide as a phone (390 pixels) and as a
   computer (1,440). Tests don't see that something is ugly.
4. Clean up with `/simplify`. Then run all checks from CLAUDE.md.

## Pull request

One for each issue. Its title says in plain words what is new. Its text has

- "Closes #15", so that the issue moves along by itself
- what is different now, and how you tried it
- **Decisions:** what you chose, what else was possible, and why. The reviewer knows only the issue and this text.

Wait for GitHub's checks and repair what is red. If others were merged before you and something no longer fits, merge `main`
into your branch.

## Review

The reviewer comments in the pull request. Answer every point right there: what you changed and in which commit, or why it
should stay as it is. Both are fine if there is a reason. If you two still disagree after two rounds, ask the owner.

Once every point has an answer and the checks are green again, write the comment "🤖 Engineer: ready for another look".

## Lessons

What cost you time and would cost the next one time as well, goes into `docs/lessons/`, in the same pull request.
