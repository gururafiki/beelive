# BeeLive

Find a lovely place to live in and around London, with the trade-offs in plain sight.

BeeLive turns open data about prices, commute, schools, crime, noise and people into one map of 1,194 wards and
62 boroughs. This repository has the data pipeline. The app comes next, see [tasks.md](tasks.md).

## Start

You need [uv](https://docs.astral.sh/uv/). It installs everything else.

```sh
uv run beelive preview    # try the filters on a map
uv run beelive build      # after the data changed: turn the tables in git into dist/, the files the app loads
uv run pytest             # check the data
```

Refresh the data (each source downloads what it needs into `data/`):

```sh
# changes every month, about 5 minutes
uv run beelive data prices rents crime schools places streets heritage floods plans

uv run beelive data                            # everything except the two below
uv run --group noise beelive data noise        # once per edition of the noise maps
uv run --group commute beelive data commute    # needs Java 21 and 16 GB of memory, about 25 minutes
```

Java 21 can be any installation that `JAVA_HOME` points to, or one unpacked into `data/tools/jdk-21`
([download](https://adoptium.net/temurin/releases/?version=21)).

To also see homes for sale in the preview, load all postcodes and streets once (a download of about 700 MB):

```sh
uv run beelive data areas streets
```

The homes come from GetMovely and are for your own use only, see [homes for sale](docs/data-sources.md#homes-for-sale).

## Read more

- [How it works](docs/architecture.md), including how to add a filter
- [Data sources](docs/data-sources.md), their limits and what is missing
- [Tasks](tasks.md)
