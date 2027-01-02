# Review

First read the issue with its plan, and then the pull request: `python3 tools/tasks.py 8`, then the same with 52. Check the
change against them.

## Important: has to be solved before the merge

- **Missing:** something that the issue asks for isn't there, or a line under "Done when" has no test.
- **Extra:** something that the issue doesn't ask for. If people would notice it, ask the owner if it stays. Everything else
  that is extra goes out.
- **Own code for something that a library does.** Name the library, and say why it fits.
- **A new library** that hardly anybody uses or looks after, or without a licence that allows our use.
- **More complicated than it has to be.** Show the simpler way in a few lines.
- **Hard to read or to change:** unclear names, long functions, the same rule in two places, unused code. If a design pattern
  would make it simpler, name it and show how.
- **Wrong numbers:** a new or changed number without a comparison with a figure from outside BeeLive, or a test that would also
  pass without the change.
- **Broken elsewhere:** other places that use the changed code, the twin of a `.web.tsx` file, phones, or computers from a width
  of 1,024 pixels on.
- **Must not be public:** a key, a private note, homes for sale in the normal build, or a new source without its licence and its
  credit line in `pipeline/metrics.yaml` and `docs/data-sources.md`.
- **Not neutral:** origin or religion look good or bad.
- **No longer true:** docs that the change makes wrong.

## Nit: five at most

What would make the code a little better.

## Leave out

What the checks find anyway, such as types and formatting. Also `tables/` and the lock files.

## Every point

Say what goes wrong and for whom, how you know, and what would solve it. If you couldn't check something, say so. An open
security problem never goes into the pull request. Tell only the owner, in your session.
