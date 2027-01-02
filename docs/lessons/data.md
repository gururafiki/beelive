# Lessons: data

Pipeline, sources and numbers. How it works: [architecture](../architecture.md#the-pipeline). What each source is like:
[data sources](../data-sources.md). How to add a lesson: [CLAUDE.md](../../CLAUDE.md#what-we-learned).

## Sources

- **Load with `fetch` in `common.py`,** which uses `curl`. Python's own tools failed on two sources.
- **Ask for the newest file that exists, not for the one of today.** Some days have no list of schools, and the sales of a new
  year come out weeks after it starts.
- **The London Datastore refuses more than two downloads at once.**
- **A server may ignore that you want only a part of a file,** and send gigabytes. `OnlineZip` refuses that and asks again.
- **A source may never answer.** So the monthly job has a time limit, and the old numbers stay online.

## Numbers

- **Compare a new number with one that somebody else has published.** A sensible range isn't enough: it doesn't notice a wrong
  year or a wrong unit. Examples are in `pipeline/tests/test_data.py`.
- **Look at known places.** If Heathrow comes out quiet or Marylebone has no old homes, the number is wrong, however good the
  average looks.
- **Installed apps read the newest numbers from the website.** If the files are built up differently, old apps break. Then
  `FORMAT` has to go up in `pipeline/build.py` and `app/src/data.ts`, so that they ask for a newer version.

## Tools

- **The commute needs 9 GB of memory and about an hour.** Run nothing heavy next to it. It also keeps a copy of all streets
  outside the project, in `~/.cache/r5py`: 1.3 GB for each version of its files.
