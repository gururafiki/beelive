"""What is close to home: parks, woods, water, shops, stations and other homes (Ordnance Survey, OpenStreetMap, ONS)."""

import datetime

from pipeline.common import TABLES, fetch, homes_near, homes_with, save
from pipeline.sources.commute import county_maps

GREENSPACE = "https://api.os.uk/downloads/v1/products/OpenGreenspace/downloads?area={square}&format=ESRI%C2%AE+Shapefile&redirect"
SQUARES = ["TQ", "TL", "SU", "SP"]  # the parts of the national grid that we touch

# Metres in a straight line. 1,000 are about 15 minutes on foot. With children, 500 are far enough.
WALK = {"park": 500, "playgrounds": 500, "woods": 500, "water": 500, "supermarkets": 1000, "cafes_restaurants": 1000, "pubs": 1000,
        "gyms": 1000, "doctors": 1000, "pharmacies": 1000, "libraries": 1000, "stations": 1000, "tube": 1000}
PARK_SIZE = 20_000  # m², about three football pitches
NEIGHBOURS = 500  # metres. How many other homes are this close shows how built-up a place is

# How OpenStreetMap marks each kind of place.
KINDS = {
    "playgrounds": "tags['leisure'] = 'playground'",
    "supermarkets": "tags['shop'] = 'supermarket'",
    "pubs": "tags['amenity'] = 'pub'",
    "cafes_restaurants": "tags['amenity'] IN ('cafe', 'restaurant')",
    "gyms": "tags['leisure'] IN ('fitness_centre', 'sports_centre')",
    "doctors": "tags['amenity'] = 'doctors'",
    "pharmacies": "tags['amenity'] = 'pharmacy' OR tags['shop'] = 'chemist'",
    "libraries": "tags['amenity'] = 'library'",
}
# The same for nature, and from how many m² on it counts. Rivers and canals are lines, so they always count.
NATURE = {
    "woods": ("tags['natural'] = 'wood' OR tags['landuse'] = 'forest'", 40_000),
    "water": ("tags['natural'] = 'water' AND coalesce(tags['water'], '') NOT IN ('wastewater', 'basin')", 10_000),
}
RIVER = "tags['waterway'] IN ('river', 'canal') AND tags['tunnel'] IS NULL"


def run(con):
    con.execute("CREATE TABLE place (kind VARCHAR, type VARCHAR, id BIGINT, x DOUBLE, y DOUBLE)")
    parks(con)
    for file in county_maps():
        amenities(con, file)
        nature(con, file)
    stations(con)
    near = [
        # A place near a county border is in two of the map files, but counts once.
        homes_with(kind, f"SELECT any_value(x) AS x, any_value(y) AS y FROM place WHERE kind = '{kind}' GROUP BY type, id", metres)
        for kind, metres in WALK.items()
    ]
    near.append(f"""
        SELECT lsoa, 'homes_nearby' AS metric, sum(households * others) AS num, sum(households) AS den
        FROM (SELECT lsoa, households, sum(others) AS others
              FROM ({homes_near("SELECT x, y, households AS others FROM postcodes WHERE households > 0", NEIGHBOURS)}) GROUP BY postcode, lsoa, households)
        GROUP BY lsoa
    """)
    save(con, " UNION ALL ".join(near), TABLES / "neighbourhood/places.parquet")
    return f"{datetime.date.today():%B %Y}"


def parks(con):
    """The entrances of public parks."""
    for square in SQUARES:
        zip = fetch(GREENSPACE.format(square=square), f"places/greenspace_{square}.zip", max_age_days=180)
        layer = f"/vsizip/{zip}/OS Open Greenspace (ESRI Shape File) {square}/data/{square}_{{}}.shp"
        con.execute(f"""
            INSERT INTO place
            SELECT 'park', '{square}', row_number() OVER (), ST_X(ST_Force2D(entrance.geom)), ST_Y(ST_Force2D(entrance.geom))
            FROM ST_Read('{layer.format("AccessPoint")}') entrance
            JOIN ST_Read('{layer.format("GreenspaceSite")}') site ON site.id = entrance.refToGSite
            WHERE site."function" = 'Public Park Or Garden' AND ST_Area(site.geom) >= {PARK_SIZE}
        """)


def amenities(con, file):
    """Playgrounds, shops and so on."""
    # A place is a single point, or an outline of which we take the first corner.
    con.execute(f"""
        CREATE OR REPLACE TEMP TABLE found AS
        SELECT unnest([k FOR k IN [{", ".join(f"if({rule}, '{kind}', NULL)" for kind, rule in KINDS.items())}] IF k IS NOT NULL]) AS kind,
               kind::VARCHAR AS type, id, refs[1] AS corner, lat, lon
        FROM ST_ReadOSM('{file}') WHERE kind IN ('node', 'way') AND ({" OR ".join(KINDS.values())});

        INSERT INTO place
        SELECT kind, type, id, ST_X(point), ST_Y(point)
        FROM (SELECT f.kind, type, f.id, ST_Transform(ST_Point(coalesce(f.lon, n.lon), coalesce(f.lat, n.lat)), 'EPSG:4326', 'EPSG:27700') AS point
              FROM found f LEFT JOIN (FROM ST_ReadOSM('{file}') WHERE kind = 'node' AND id IN (SELECT corner FROM found)) n ON n.id = f.corner)
        WHERE point IS NOT NULL
    """)


def nature(con, file):
    """Woods, lakes, rivers and canals. Their outlines are cut into squares of 50 metres, and each square is a place."""
    kinds = " ".join(f"WHEN {rule} THEN '{kind}'" for kind, (rule, _) in NATURE.items())
    con.execute(f"""
        CREATE OR REPLACE TEMP TABLE found AS
        SELECT * FROM (SELECT CASE {kinds} WHEN {RIVER} THEN 'river' END AS kind, kind::VARCHAR AS type, id, refs, ref_types
                       FROM ST_ReadOSM('{file}') WHERE kind = 'way' OR kind = 'relation' AND tags['type'] = 'multipolygon')
        WHERE kind IS NOT NULL;

        -- The outline of a big wood, or one with clearings, consists of several lines.
        CREATE OR REPLACE TEMP TABLE part AS
        SELECT kind, type, id, id AS line FROM found WHERE type = 'way'
        UNION ALL SELECT kind, type, id, unnest(list_filter(refs, lambda ref, i: ref_types[i] = 'way')) FROM found WHERE type = 'relation';
        CREATE OR REPLACE TEMP TABLE corner AS
        SELECT id AS line, unnest(refs) AS node, generate_subscripts(refs, 1) AS i
        FROM ST_ReadOSM('{file}') WHERE kind = 'way' AND id IN (SELECT line FROM part);
        CREATE OR REPLACE TEMP TABLE line AS
        SELECT line, list(point ORDER BY i) AS points
        FROM corner JOIN (SELECT id AS node, ST_Transform(ST_Point(lon, lat), 'EPSG:4326', 'EPSG:27700') AS point
                          FROM ST_ReadOSM('{file}') WHERE kind = 'node' AND id IN (SELECT node FROM corner)) USING (node)
        GROUP BY line HAVING count(*) > 1;

        INSERT INTO place
        SELECT DISTINCT if(kind = 'river', 'water', kind), 'square', (x // 50)::BIGINT * 1_000_000 + y // 50, x // 50 * 50 + 25, y // 50 * 50 + 25
        FROM (SELECT kind, unnest(flatten(list(points))) AS point, ST_X(point)::INT AS x, ST_Y(point)::INT AS y
              FROM part JOIN line USING (line) GROUP BY kind, type, id
              HAVING kind = 'river' OR ST_Area(ST_BuildArea(ST_Node(ST_Collect(list(ST_MakeLine(points))))))
                     >= CASE kind {" ".join(f"WHEN '{kind}' THEN {size}" for kind, (_, size) in NATURE.items())} END)
    """)


def stations(con):
    """Every station with trains, Tube, DLR or trams, and again those with the Tube."""
    con.execute(f"""
        INSERT INTO place
        SELECT unnest(if(tube, ['stations', 'tube'], ['stations'])), 'station', row_number() OVER (), ST_X(point), ST_Y(point)
        FROM (SELECT tube, ST_Transform(ST_Point(lon, lat), 'EPSG:4326', 'EPSG:27700') AS point FROM '{TABLES}/stations.parquet')
    """)
