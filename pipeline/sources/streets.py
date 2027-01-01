"""Homes in a close: a street with only one way in, so that nobody drives through. And where each street is (OpenStreetMap)."""

import datetime

from pipeline.common import TABLES, WORK, homes_near, save
from pipeline.sources.commute import county_maps

MAIN = ("motorway", "trunk", "primary", "secondary")  # motorways, A and B roads
LOCAL = ("tertiary", "unclassified", "residential", "living_street")
START = "Euston Road"  # part of the big network. From here we look which streets are only connected at one end
SPOT = 20  # metres between the points that stand for a street


def run(con):
    streets(con)
    names(con)
    closes(con)
    # A home belongs to the nearest street within 100 metres. At a corner, the street that people drive through counts.
    save(con, f"""
        SELECT lsoa, 'closes' AS metric, sum(households * coalesce(close, false)::INT)::INT AS num, sum(households)::INT AS den
        FROM postcodes LEFT JOIN (
            SELECT postcode, arg_min(close, distance + close::INT / 1000) AS close FROM ({homes_near("SELECT x, y, close FROM spot", 100)}) GROUP BY postcode
        ) USING (postcode)
        WHERE households > 0 GROUP BY lsoa
    """, TABLES / "neighbourhood/streets.parquet")
    return f"{datetime.date.today():%B %Y}"


def streets(con):
    """All public roads, cut into pieces from one junction to the next. And everything else that can be in an address."""
    con.execute("CREATE TABLE way (id BIGINT PRIMARY KEY, kind VARCHAR, name VARCHAR, refs BIGINT[])")
    con.execute("CREATE TABLE node (node BIGINT PRIMARY KEY, x DOUBLE, y DOUBLE)")
    for file in county_maps():
        # A street that crosses a county border is in two files, but counts once.
        con.execute(f"""
            INSERT OR IGNORE INTO way
            SELECT id, coalesce(replace(tags['highway'], '_link', ''), 'building') AS kind, tags['name'], refs FROM ST_ReadOSM('{file}')
            WHERE kind = 'way' AND (replace(tags['highway'], '_link', '') IN {MAIN + LOCAL}
                                    OR tags['highway'] IS NOT NULL AND tags['name'] IS NOT NULL
                                    OR tags['building'] IS NOT NULL AND contains(tags['name'], ' '));  -- not "London" or "6"

            INSERT OR IGNORE INTO node
            SELECT id, ST_X(point), ST_Y(point)
            FROM (SELECT id, ST_Transform(ST_Point(lon, lat), 'EPSG:4326', 'EPSG:27700') AS point FROM ST_ReadOSM('{file}')
                  WHERE kind = 'node' AND id IN (SELECT unnest(refs) FROM way));
        """)
    con.execute(f"""
        CREATE TABLE step AS SELECT id, kind, name, unnest(refs) AS node, generate_subscripts(refs, 1) AS i FROM way WHERE kind IN {MAIN + LOCAL};
        CREATE TABLE junction AS
        SELECT node, row_number() OVER (ORDER BY node) - 1 AS junction
        FROM (SELECT node, i = 1 OR i = max(i) OVER (PARTITION BY id) AS end_of_way FROM step)
        GROUP BY node HAVING count(*) > 1 OR bool_or(end_of_way);
        CREATE TABLE piece AS
        SELECT id, kind, name, junction AS a, i AS first, lead(junction) OVER way AS b, lead(i) OVER way AS last
        FROM step JOIN junction USING (node) WINDOW way AS (PARTITION BY id ORDER BY i) QUALIFY b IS NOT NULL;
    """)


def points_along(lines: str, columns: str) -> str:
    """SQL for a point every 20 metres along lines. Every row of `lines` is a straight bit from (x, y) to (x2, y2)."""
    return f"""
        SELECT {columns}, x + (x2 - x) * k / parts AS x, y + (y2 - y) * k / parts AS y
        FROM (SELECT *, unnest(range(parts)) AS k
              FROM (SELECT *, ceil(sqrt((x2 - x) ** 2 + (y2 - y) ** 2) / {SPOT})::INT AS parts FROM ({lines})) WHERE parts > 0)
    """


def names(con):
    """Points along every street, path and building with a name, because an advert for a home often only says "Elm Road"."""
    save(con, f"""
        SELECT DISTINCT street, x::INT // {SPOT} * {SPOT} AS x, y::INT // {SPOT} * {SPOT} AS y
        FROM ({points_along("""
            SELECT name AS street, x, y, lead(x) OVER way AS x2, lead(y) OVER way AS y2
            FROM (SELECT id, name, unnest(refs) AS node, generate_subscripts(refs, 1) AS i FROM way WHERE name IS NOT NULL) JOIN node USING (node)
            WINDOW way AS (PARTITION BY id ORDER BY i)
        """, "street")}), (SELECT min(x) AS west, max(x) AS east, min(y) AS south, max(y) AS north FROM postcodes)
        WHERE x BETWEEN west - 1000 AND east + 1000 AND y BETWEEN south - 1000 AND north + 1000
    """, WORK / "streets.parquet")


def closes(con):
    """Points along every piece of road, and whether it belongs to a close."""
    count = con.execute("SELECT count(*) FROM junction").fetchone()[0]
    neighbours = [()] * count
    for a, others in con.execute("""
        SELECT a, list(b) FROM (SELECT a, b FROM piece UNION ALL SELECT b, a FROM piece) WHERE a <> b GROUP BY a
    """).fetchall():
        neighbours[a] = others
    start = con.execute("SELECT min(a) FROM piece WHERE name = ?", [START]).fetchone()[0]
    inside = one_way_in(neighbours, start)
    con.execute("CREATE TABLE closed AS SELECT unnest($inside) AS closed, unnest(range(len($inside))) AS junction", {"inside": inside})
    con.execute("CREATE TABLE spot AS " + points_along(f"""
        SELECT p.kind IN {LOCAL} AND (a.closed OR b.closed) AS close, n.x, n.y, lead(n.x) OVER piece AS x2, lead(n.y) OVER piece AS y2
        FROM piece p JOIN closed a ON a.junction = p.a JOIN closed b ON b.junction = p.b
        JOIN step s ON s.id = p.id AND s.i BETWEEN p.first AND p.last JOIN node n USING (node)
        WINDOW piece AS (PARTITION BY p.id, p.first ORDER BY s.i)
    """, "close"))


def one_way_in(neighbours: list, start: int) -> list[bool]:
    """Which junctions can you reach from the start only through one certain street?

    We walk through the whole network and number the junctions in that order. `back` is the lowest number that you can
    reach from a junction without the street you came from. If that is not lower than its own, there is no other way in.
    """
    number, back, came_from, order = [None] * len(neighbours), [0] * len(neighbours), [None] * len(neighbours), []
    path, checked = [(start, iter(neighbours[start]))], set()
    number[start] = 0
    order.append(start)
    while path:
        here, rest = path[-1]
        for there in rest:
            if number[there] is None:
                number[there] = back[there] = len(order)
                came_from[there] = here
                order.append(there)
                path.append((there, iter(neighbours[there])))
                break
            if there == came_from[here] and here not in checked:
                checked.add(here)  # the street we came from. A second street to the same junction is another way in
            else:
                back[here] = min(back[here], number[there])
        else:
            path.pop()
            if path:
                back[path[-1][0]] = min(back[path[-1][0]], back[here])

    inside = [True] * len(neighbours)  # those we never reached hang on a private road or a path
    inside[start] = False
    for here in order[1:]:
        inside[here] = inside[came_from[here]] or back[here] == number[here]
    return inside
