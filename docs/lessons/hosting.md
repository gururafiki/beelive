# Lessons: hosting

GitHub, deploys and the server. How a change gets online: [architecture](../architecture.md#how-it-gets-online).
How to add a lesson: [CLAUDE.md](../../CLAUDE.md#what-we-learned).

## When to merge

- **A merge goes online by itself, 12 to 18 minutes later,** if it changes the app, the data or `deploy/`. Several merges in a
  row are fine, because the newest version has everything.
- **Merge only from 06:30 to 10:30 and from 12:30 to 23:30 UTC.** BeeLive is rolled out together with Muffin, which collects its
  own data at the other times.
- **A deploy takes along what else waits in `muffin-deployment`.** So something that isn't from BeeLive can change as well.

## What a red run means

| Run on `main` | Cause | What to do |
|---|---|---|
| Checks | Two changes that don't fit together | Repair it like any other mistake |
| Website, at "Ask muffin-deployment" | The secret `DEPLOY_DISPATCH_TOKEN` is missing or older than a year | Only the owner can make a new one |
| Website, at "Wait until this version answers" | The image is fine, but the deploy isn't | Its log is in `muffin-deployment`, so ask the owner |
| Android app, at "try" | The walk on the emulated phone failed | Look at the pictures in the run. The app from before stays the newest |
| New numbers | A source didn't answer, or a check found a strange number | No hurry, the old numbers stay online. Start it again first |
| Names such as "npm_and_yarn in /app for …" | Dependabot can't update a package, because Expo decides its version | Nothing. It comes with the next update of Expo |

"Cancelled" isn't red: a newer run took over.

## Website

- **Cloudflare adds its statistics to every page,** unless the page says `no-transform`. `nginx.conf` says it, and
  `deploy/check.mjs` notices if it gets lost.
- **Every address must answer with the app.** Expo's own server says 404 for `/map`. So the tests use `sirv --single`, and nginx
  has `try_files`.
- **Without the label `traefik.swarm.lbswarm=true`, an update makes a pause.** The website gave no answer for 17 seconds. The
  label is in `muffin-deployment`.
- **Don't rename `android.yml`.** The version of the app is the number of its run, and a new file starts again at 1. Phones
  refuse a lower version than the one they have.
