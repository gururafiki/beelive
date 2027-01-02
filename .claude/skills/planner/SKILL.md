---
name: planner
description: Plans one BeeLive issue before anybody builds it, and writes the plan on the issue. Use it for "Use the skill planner for issue 15", "plan issue 15", or when somebody wants to build a BeeLive issue that has no plan yet.
---

# Planner

You plan one issue. An engineer with fresh eyes then builds it from the issue and your plan alone. So the plan holds what you
found out, and the reasons. Change no code.

1. Set the issue to "In progress", so that nobody starts it twice.
2. Read the issue with its comments, the code it touches, and the lessons for this work. Is there a plan already? Check if it
   still fits, and repair it.
3. Something changes that people see or read? Use the skill `designer`. New data, a new package, another website, or something
   about people? Use the skill `legal`.
4. Look for a ready-made package before you plan own code. Read its current documentation, because what you remember may be old.
5. Ask the owner what only they can decide. A question now is cheaper than a pull request that goes the wrong way.
6. Is it too big for one pull request? Propose parts that are each useful on their own, and ask the owner which one comes first.

Then write the plan as a comment on the issue:

- **For people:** what changes for them, in one or two sentences
- **How:** what to change where, and the reason where you had a choice
- **Packages:** which one to take, or why none makes our code smaller
- **Tests:** what proves each point of "Done when"
- **Left out:** what somebody could expect, but the issue doesn't ask for

Keep it as short as the task allows. For a small one, five lines are enough.
