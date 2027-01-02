"""Roll everything up to wards and boroughs and write dist/, the files the app loads."""

import json
import shutil

from pipeline.common import DIST, TABLES, catalogue, db
from pipeline.sources.prices import AGES, PRICE_STEP, SIZE_STEP, SIZES_YEARS, TYPES

# How the files are built up. It goes up when an app that is already installed couldn't read them any more, because that app
# then asks for a newer one. The app has the same number in app/src/data.ts.
FORMAT = 1

# unit: (multiply by, decimals to keep). More decimals would only look precise.
UNITS = {
    "homes": (100, 0),  # percent of homes
    "percent": (100, 1),
    "better_than": (100, 0),  # percent of neighbourhoods in England that do worse
    "change": (100, 0),  # percent, shown with + or -
    "per_1000": (1000, 1),  # per 1,000 residents
    "points": (1, 1),
    "score": (100, 0),  # out of 100
    "energy": (100, 0),  # points on energy certificates, shown with their letter
    "number": (1, 0),
    "pounds": (1, -3),
    "pounds_per_m2": (1, -1),
    "pounds_per_year": (1, 0),
    "pounds_per_month": (1, -1),
    "extra": (100, 0),  # percent more than there are today
    "rise": (100, 1),  # points of a percentage
}


def numbers() -> dict[str, dict]:
    """All lists of numbers: one per metric, or one per choice for "at least 2 schools", "over 5 years" or "3 bedrooms"."""
    return {
        f"{name}_{choice}" if choice else name: metric
        for name, metric in catalogue()["metrics"].items()
        for choice in metric.get("at_least") or metric.get("years") or metric.get("bedrooms") or [None]
    }


def build():
    con = db()
    con.execute("CREATE TABLE metrics (metric VARCHAR, multiply INT, decimals INT)")
    con.executemany("INSERT INTO metrics VALUES (?, ?, ?)", [(name, *UNITS[metric["unit"]]) for name, metric in numbers().items()])
    con.execute(f"""
        CREATE TABLE place AS
        SELECT level, area, any_value(if(level = 'ward', ward_name, borough_name)) AS name,
               any_value(borough) AS borough, any_value(borough_name) AS borough_name, sum(residents)::INT AS residents, sum(member.households)::INT AS households
        FROM member JOIN areas USING (lsoa) GROUP BY ALL;

        -- A share or an average for an area is the sum of the tops divided by the sum of the bottoms.
        CREATE TABLE result AS
        SELECT level, area, metric, sum(num) / sum(den) AS value
        FROM '{TABLES}/neighbourhood/*.parquet' JOIN member USING (lsoa)
        GROUP BY ALL HAVING sum(den) > 0
        -- Middle prices and the like can't be added up, so their source worked them out per area.
        UNION ALL SELECT level, area, metric, value FROM '{TABLES}/area/*.parquet';

        -- Where a ward has no figure of its own, it shows the one of its borough.
        CREATE TABLE filled AS
        SELECT p.level, p.area, metric, round(coalesce(own.value, b.value) * multiply, decimals) AS value,
               own.value IS NULL AND b.value IS NOT NULL AS from_borough
        FROM place p CROSS JOIN metrics
        LEFT JOIN result own USING (level, area, metric)
        LEFT JOIN result b ON b.level = 'borough' AND b.area = p.borough AND b.metric = metrics.metric;

        CREATE TABLE ward AS SELECT area AS ward, row_number() OVER (ORDER BY area) - 1 AS position FROM place WHERE level = 'ward';
    """)

    shutil.rmtree(DIST, ignore_errors=True)  # so that nothing old stays behind
    dates = json.loads((TABLES / "dates.json").read_text())
    # The share of each part of a whole in all areas together. The middle wards of all parts would not add up to 100%.
    everywhere = dict(con.execute(f"""
        SELECT metric, round(sum(num) / sum(den) * any_value(multiply), any_value(decimals))
        FROM '{TABLES}/neighbourhood/*.parquet' JOIN areas USING (lsoa) JOIN metrics USING (metric) GROUP BY metric
    """).fetchall())
    parts = {part for whole in catalogue()["wholes"].values() for part in whole["parts"]}
    write("metrics.json", catalogue() | {
        "format": FORMAT,
        "sources": {name: source | {"date": dates[name]} for name, source in catalogue()["sources"].items()},
        "metrics": {name: metric | ({"average": everywhere[name]} if name in parts else {}) for name, metric in catalogue()["metrics"].items()}})
    for level in ("ward", "borough"):
        # Every list has the same order as "id". A null means there is no data.
        columns = {"id": "area", "name": "name", "borough": "borough_name", "residents": "residents", "households": "households"}
        lists = ", ".join(f"'{key}': list({column} ORDER BY area)" for key, column in columns.items())
        content = con.execute(f"SELECT {{{lists}}} FROM place WHERE level = '{level}'").fetchone()[0]
        values = {metric: (value, wards) for metric, value, wards in con.execute(f"""
            SELECT metric, list(value ORDER BY area), list(area ORDER BY area) FILTER (from_borough)
            FROM filled WHERE level = '{level}' GROUP BY metric
        """).fetchall()}
        content["values"] = {name: values[name][0] for name in numbers()}
        if level == "ward":
            content["from_borough"] = {name: values[name][1] for name in numbers() if values[name][1]}
            content["district"] = [district for _, district in con.execute(f"""
                SELECT ward, arg_max(district, households) FROM '{TABLES}/districts.parquet' GROUP BY ward ORDER BY ward
            """).fetchall()]
        # A point inside each area, for its picture on the map
        content["centre"] = [list(point) for point in con.execute(f"""
            SELECT round(ST_X(point), 4), round(ST_Y(point), 4)
            FROM (SELECT area, ST_PointOnSurface(ST_GeomFromGeoJSON(shape)) AS point FROM '{TABLES}/shapes.parquet' WHERE level = '{level}')
            ORDER BY area
        """).fetchall()]
        write(f"{level}s.json", content)

        shapes = con.execute(f"SELECT area, shape FROM '{TABLES}/shapes.parquet' WHERE level = '{level}'").fetchall()
        write(f"{level}s.geojson", {"type": "FeatureCollection", "features": [
            {"type": "Feature", "properties": {"id": area}, "geometry": json.loads(shape)} for area, shape in shapes
        ]})

    # Sold homes: how many (n) per ward, type, age, number of rooms, price step and size step. Wards, types and ages are
    # positions in the lists of wards.json, "types" and "ages".
    parts = ("ward", "type", "age", "rooms", "price", "size")
    lists = ", ".join(f"'{key}': list({key} ORDER BY {', '.join(parts)})" for key in (*parts, "n"))
    write("sold_homes.json", con.execute(f"""
        SELECT {{'types': map_values({TYPES}), 'ages': {list(AGES)}, 'years': {SIZES_YEARS}, 'price_step': {PRICE_STEP}, 'size_step': {SIZE_STEP}, {lists}}}
        FROM (SELECT * REPLACE (position AS ward, list_position(map_values({TYPES}), type) - 1 AS type, list_position({list(AGES)}, age) - 1 AS age)
              FROM '{TABLES}/sold_homes.parquet' JOIN ward USING (ward))
    """).fetchone()[0])
    # Schools, each with the wards around it, and how many of 100 homes there are close to it
    schools = con.execute(f"""
        SELECT school.*, map(list(position ORDER BY position), list(round(share * 100)::INT ORDER BY position)) AS near
        FROM '{TABLES}/schools.parquet' school JOIN '{TABLES}/schools_near.parquet' USING (urn, phase) JOIN ward USING (ward)
        GROUP BY ALL ORDER BY urn, phase
    """)
    names = [column[0] for column in schools.description]
    write("schools.json", [dict(zip(names, row)) for row in schools.fetchall()])
    commute(con)


def commute(con):
    """One small file per station: minutes to every ward and borough, for the fastest way, with at most one change, and direct.

    A null means that there is no such way within two hours.
    """
    stations = con.execute(f"SELECT id, name, lat, lon FROM '{TABLES}/stations.parquet' ORDER BY name").fetchall()
    write("stations.json", [dict(zip(("id", "name", "lat", "lon"), station)) for station in stations])
    ways = ("minutes", "one_change", "direct")
    lists = ", ".join(f"{{'wards': list({way} ORDER BY p.area) FILTER (p.level = 'ward'), 'boroughs': list({way} ORDER BY p.area) FILTER (p.level = 'borough')}}" for way in ways)
    for station, fastest, one_change, direct in con.execute(f"""
        SELECT s.id, {lists}
        FROM '{TABLES}/stations.parquet' s CROSS JOIN place p
        LEFT JOIN '{TABLES}/commute.parquet' m ON m.station = s.id AND m.level = p.level AND m.area = p.area
        GROUP BY s.id
    """).fetchall():
        write(f"commute/{station}.json", fastest | {"one_change": one_change, "direct": direct}, quiet=True)


def write(name: str, content: dict | list, quiet: bool = False):
    path = DIST / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, ensure_ascii=False, separators=(",", ":")))
    if not quiet:
        print(f"  dist/{name}: {path.stat().st_size / 1000:,.0f} KB")
