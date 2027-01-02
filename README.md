# BeeLive

Find a lovely place to live in and around London, with the trade-offs in plain sight.

You describe your home, your way home and what you would love nearby. A picture of a street changes with every choice.
Then a map shows which of 1,194 wards and 62 boroughs have it all, and what you would give up in the others. All
numbers come from open data about prices, commute, schools, crime, noise and people.

**Try it: [beelive.rafiki.guru](https://beelive.rafiki.guru)**, or
[get the app for Android](https://github.com/gururafiki/beelive/releases/latest/download/beelive.apk).
On an iPhone, put the website on your Home Screen.

| Folder | Content |
|---|---|
| `app/` | The app: one code for the website and for phones |
| `pipeline/`, `tables/` | The data, from open sources to the files that the app loads |
| `tools/` | A simple preview of all filters on a map, to check new data |
| `deploy/`, `.github/` | How a change gets [online](docs/architecture.md#how-it-gets-online) |
| `docs/` | How it works, where the data comes from, and what we learned |
| `CLAUDE.md`, `.claude/` | How agents plan, build and review a change |

## Start the app

You need [uv](https://docs.astral.sh/uv/) for the data and [Node](https://nodejs.org) 24 for the app. With
[nvm](https://github.com/nvm-sh/nvm), `nvm install` in the folder `app` gets the right version.

```sh
uv run beelive build      # once, and after the data changed: turn the tables in git into dist/, the files the app loads
cd app
npm install               # once
npm start                 # opens http://localhost:8081
```

Before you commit a change of the app:

```sh
npm run check             # types
npm test                  # the rules behind the search and the picture
npm run test:screens      # builds the website and walks through it in Chrome, as on a phone and on a computer
```

GitHub does the same for every pull request. Once it is merged, the change goes online by itself.

## Work on the data

```sh
uv run beelive preview    # all filters on a map, with every number of an area
uv run pytest             # check the data
```

GitHub loads new numbers by itself on the 12th of every month. By hand, each source downloads what it needs into `data/`:

```sh
# changes every month, about 5 minutes
uv run beelive data prices rents crime schools places streets heritage floods plans

uv run beelive data                            # everything except the two below
uv run --group noise beelive data noise        # once per edition of the noise maps
uv run --group commute beelive data commute    # needs Java 21 and 16 GB of memory, about an hour
```

Java 21 can be any installation that `JAVA_HOME` points to, or one unpacked into `data/tools/jdk-21`
([download](https://adoptium.net/temurin/releases/?version=21)).

## Homes for sale on your own computer

Load all postcodes and streets once, a download of about 700 MB. After that the preview lists homes for sale. The app lists
them too while the second command runs next to `npm start`:

```sh
uv run beelive data areas streets
uv run beelive homes
```

The homes come from GetMovely and are for your own use only, see [homes for sale](docs/data-sources.md#homes-for-sale).

## Read more

- [How it works](docs/architecture.md), including how to add a filter
- [Data sources](docs/data-sources.md), their limits and what is missing
- [Lessons](docs/lessons), what we learned about the app, data, design, hosting and law
- [Tasks](https://github.com/gururafiki/beelive/issues). Agents work on them by [these rules](CLAUDE.md), and the owner decides
