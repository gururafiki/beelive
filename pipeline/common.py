"""Paths, config, downloads and the database connection. Shared by every source."""

import functools
import struct
import subprocess
import tempfile
import time
import zipfile
import zlib
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import duckdb
import yaml

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw"  # downloads, exactly as published
WORK = ROOT / "data/work"  # bigger intermediate files, rebuilt when needed
TABLES = ROOT / "tables"  # small results, kept in git
DIST = ROOT / "dist"  # what the app loads


@functools.cache
def config() -> dict:
    return yaml.safe_load((ROOT / "pipeline/config.yaml").read_text())


@functools.cache
def catalogue() -> dict:
    return yaml.safe_load((ROOT / "pipeline/metrics.yaml").read_text())


def curl(*args) -> bytes:
    """The one way to the network, apart from DuckDB. Python's own tools failed on two of our sources."""
    command = ["curl", "-fsSL", "--retry", "4", "--retry-all-errors", "--connect-timeout", "20", "-A", "Mozilla/5.0"]
    return subprocess.run([*command, *args], check=True, stdout=subprocess.PIPE).stdout


def fresh(path: Path, max_age_days: float | None) -> bool:
    """Is the file there, and recent enough? Without a limit, any age is fine."""
    return path.exists() and (max_age_days is None or time.time() - path.stat().st_mtime < max_age_days * 86400)


def fetch(url: str, name: str, max_age_days: float | None = None) -> Path:
    """Download `url` to data/raw/<name>, unless we already have it, and return the path.

    Files are kept exactly as published, so fixing our own logic never needs a new download.
    """
    path = RAW / name
    if not fresh(path, max_age_days):
        print(f"  downloading {name}", flush=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(path.name + ".part")
        curl("-o", part, url)
        part.rename(path)
    return path


def fetch_rows(con: duckdb.DuckDBPyConnection, query: str, name: str, max_age_days: float | None = None) -> Path:
    """Like fetch, for national files that are too big to keep: read them online, save only the rows we need."""
    path = RAW / name
    if not fresh(path, max_age_days):
        print(f"  reading {name}", flush=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(path.name + ".part")
        con.execute(f"COPY ({query}) TO '{part}' (FORMAT parquet, COMPRESSION zstd)")
        part.rename(path)
    return path


class OnlineZip:
    """A huge zip on the web. Only its list of members, and the members you read, are transferred."""

    def __init__(self, url: str):
        with tempfile.NamedTemporaryFile() as end:  # the list is at the end of the zip
            # Once in a while a server ignores the range and sends everything. Refuse that, so that curl asks again.
            limit = ("-r", "-4000000", "--max-filesize", "5000000")
            final = curl(*limit, "-o", end.name, "-w", "%{url_effective} %header{content-range}", url)
            self.url, _, sent = final.decode().split()  # sent = "<first byte>-<last byte>/<size>"
            self.first = int(sent.split("-")[0])
            self.members = {member.filename: member for member in zipfile.ZipFile(end.name).infolist()}

    def read(self, name: str) -> bytes:
        member = self.members[name]
        start = self.first + member.header_offset
        data = curl("-r", f"{start}-{start + member.compress_size + 1000}", self.url)
        content = 30 + sum(struct.unpack_from("<HH", data, 26))  # skip the header and the names in it
        return zlib.decompress(data[content : content + member.compress_size], wbits=-15)

    def read_csv(self, con: duckdb.DuckDBPyConnection, names: list[str], table: str, query: Callable[[str], str]):
        """Read CSV members and add what `query` selects from each to `table`."""

        def load(name):
            with tempfile.NamedTemporaryFile(suffix=".csv") as file:
                file.write(self.read(name))
                file.flush()
                con.cursor().execute(f"INSERT INTO {table} " + query(f"read_csv('{file.name}', all_varchar = true)"))

        with ThreadPoolExecutor(2) as pool:  # the London Datastore refuses more at once
            list(pool.map(load, names))


def db() -> duckdb.DuckDBPyConnection:
    """A fresh in-memory database that already knows our districts, areas and postcodes."""
    con = duckdb.connect()
    con.execute(f"""
        INSTALL spatial; LOAD spatial;
        INSTALL httpfs; LOAD httpfs;                -- read files online
        INSTALL excel; LOAD excel;
        INSTALL zipfs FROM community; LOAD zipfs;   -- read files inside zips: 'zip://a.zip/b.csv'
        SET geometry_always_xy = true;              -- coordinates are always longitude, latitude
        SET memory_limit = '6GB';
        SET temp_directory = '{WORK}/tmp';
        CREATE TABLE districts (borough VARCHAR, borough_name VARCHAR);
    """)
    con.executemany("INSERT INTO districts VALUES (?, ?)", list(config()["districts"].items()))
    for name, path in {"areas": TABLES / "areas.parquet", "postcodes": WORK / "postcodes.parquet"}.items():
        if path.exists():
            con.execute(f"CREATE VIEW {name} AS FROM '{path}'")
    if (TABLES / "areas.parquet").exists():
        con.execute("""
            CREATE VIEW member AS  -- the ward and the borough that each neighbourhood belongs to
            SELECT 'ward' AS level, ward AS area, lsoa, households FROM areas
            UNION ALL SELECT 'borough', borough, lsoa, households FROM areas
        """)
    return con


def homes_near(points: str, metres: int) -> str:
    """SQL for every pair of a postcode with homes and a point (with x and y) within `metres`, in a straight line."""
    # To avoid comparing everything with everything, both sides are put on a grid of squares as wide
    # as the distance. Only points in the square of a home, or in the eight around it, can be near.
    return f"""
        SELECT home.lsoa, home.postcode, home.households, point.* EXCLUDE (x, y, column_, row_),
               sqrt((home.x - point.x) ** 2 + (home.y - point.y) ** 2) AS distance
        FROM (SELECT *, x // {metres} + i AS column_, y // {metres} + j AS row_
              FROM postcodes, (SELECT unnest([-1, 0, 1]) AS i), (SELECT unnest([-1, 0, 1]) AS j) WHERE households > 0) home
        JOIN (SELECT *, x::INT // {metres} AS column_, y::INT // {metres} AS row_ FROM ({points})) point USING (column_, row_)
        WHERE distance <= {metres}
    """


def homes_with(metric: str, points: str, metres: int) -> str:
    """SQL for the number of homes per neighbourhood that have at least one of these points within `metres`.

    If users can ask for more than one (`at_least` in metrics.yaml), every number is a metric, like "pubs_3".
    """
    numbers = {f"{metric}_{n}": n for n in catalogue()["metrics"][metric].get("at_least", [])} or {metric: 1}
    homes = ", ".join(f"sum(households * (n >= {n})::INT)" for n in numbers.values())
    return f"""
        SELECT lsoa, unnest({list(numbers)}) AS metric, unnest([{homes}])::INT AS num, sum(households)::INT AS den
        FROM (SELECT lsoa, households, coalesce(n, 0) AS n FROM postcodes
              LEFT JOIN (SELECT postcode, count(*) AS n FROM ({homes_near(points, metres)}) GROUP BY postcode) USING (postcode)
              WHERE households > 0)
        GROUP BY lsoa
    """


def save(con: duckdb.DuckDBPyConnection, query: str, path: Path) -> None:
    """Write a query to Parquet, sorted, so that unchanged data gives an unchanged file in git."""
    path.parent.mkdir(parents=True, exist_ok=True)
    con.execute(f"COPY (FROM ({query}) ORDER BY ALL) TO '{path}' (FORMAT parquet, COMPRESSION zstd)")
    rows = con.execute(f"SELECT count(*) FROM '{path}'").fetchone()[0]
    print(f"  {path.relative_to(ROOT)}: {rows:,} rows")
