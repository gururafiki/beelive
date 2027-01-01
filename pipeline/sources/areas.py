"""Where everything is: neighbourhoods, wards, boroughs, postcodes and map shapes (ONS).

Every other source gives numbers per neighbourhood. This one says which ward and borough a
neighbourhood belongs to, how many people live there, and where in it they live.
"""

import json
from urllib.parse import urlencode

from pipeline.common import RAW, TABLES, WORK, config, fetch, save

ARCGIS = "https://services1.arcgis.com/ESMARspQHYMw9BZ9/arcgis/rest/services"
CENSUS = "https://www.nomisweb.co.uk/output/census/2021"
PAGE = 1000

# The City of London has 25 tiny wards and only 6 neighbourhoods, so it counts as one ward.
CITY = "E09000001"

# How much to simplify the outlines, in metres. Neighbouring areas keep sharing one line.
SIMPLIFY_M = 40


def run(con):
    areas_and_postcodes(con)
    shapes(con)
    return f"May 20{config()['wards_edition']}"


def arcgis_pages(service: str, name: str, order: str, year: str | None = None, **params) -> str:
    """Download all rows of an ONS map service for our districts, as they were in `year`. Returns a glob of the files."""
    codes = ",".join(f"'{code}'" for code in config()["districts"])
    lad = f"LAD{year or config()['wards_edition']}CD"
    offset = 0
    while True:
        query = dict(where=f"{lad} IN ({codes})", outFields="*", orderByFields=order,
                     resultOffset=offset, resultRecordCount=PAGE, **params)
        page = fetch(f"{ARCGIS}/{service}/FeatureServer/0/query?{urlencode(query)}", f"areas/{name}_{offset}.json")
        if len(json.loads(page.read_text())["features"]) < PAGE:
            return f"{RAW}/areas/{name}_*.json"
        offset += PAGE


def areas_and_postcodes(con):
    yy = config()["wards_edition"]
    lookup = arcgis_pages(f"LSOA21_WD{yy}_LAD{yy}_EW_LU", "lookup", "LSOA21CD", f="json", returnGeometry="false")
    edition, item = config()["postcodes"]["edition"], config()["postcodes"]["item"]
    nspl = fetch(f"https://www.arcgis.com/sharing/rest/content/items/{item}/data", f"areas/nspl_{edition}.zip")
    homes = fetch(f"{CENSUS}/pcd_p002.csv", "areas/households_by_postcode.csv")
    households = fetch(f"{CENSUS}/census2021-ts054.zip", "census/ts054.zip")
    residents = fetch(f"{CENSUS}/census2021-ts001.zip", "census/ts001.zip")

    con.execute(f"""
        CREATE TABLE lookup AS
        SELECT a.LSOA21CD AS lsoa, a.LSOA21NM AS lsoa_name,
               if(a.LAD{yy}CD = '{CITY}', a.LAD{yy}CD, a.WD{yy}CD) AS ward,
               if(a.LAD{yy}CD = '{CITY}', a.LAD{yy}NM, a.WD{yy}NM) AS ward_name,
               a.LAD{yy}CD AS borough, a.LAD{yy}NM AS borough_name
        FROM (SELECT unnest(features).attributes AS a FROM read_json('{lookup}'));

        -- Closed postcodes stay in, because older sales still use them.
        CREATE TABLE all_postcodes AS
        SELECT replace(p.pcds, ' ', '') AS postcode, p.lsoa21cd AS lsoa, p.msoa21cd AS msoa,
               p.east1m::INT AS x, p.north1m::INT AS y, p.lat::DOUBLE AS lat, p.long::DOUBLE AS lon,
               coalesce(h.Count, 0)::INT AS households
        FROM read_csv('zip://{nspl}/Data/multi_csv/*.csv', all_varchar = true) p
        JOIN lookup ON lookup.lsoa = p.lsoa21cd
        LEFT JOIN read_csv('{homes}') h ON replace(h.Postcode, ' ', '') = replace(p.pcds, ' ', '')
        WHERE p.east1m <> '';
    """)
    save(con, "SELECT * FROM all_postcodes", WORK / "postcodes.parquet")

    # `lat`/`lon` is the postcode closest to the middle of all homes. Journeys start there.
    save(con, f"""
        WITH middle AS (
            SELECT lsoa, any_value(msoa) AS msoa, sum(x * households) / sum(households) AS x,
                   sum(y * households) / sum(households) AS y
            FROM all_postcodes WHERE households > 0 GROUP BY lsoa
        ), home AS (
            SELECT p.lsoa, any_value(m.msoa) AS msoa,
                   arg_min({{'lat': p.lat, 'lon': p.lon}}, (p.x - m.x) ** 2 + (p.y - m.y) ** 2) AS at
            FROM all_postcodes p JOIN middle m USING (lsoa) WHERE p.households > 0 GROUP BY p.lsoa
        )
        SELECT l.*, home.msoa, t."Tenure of household: Total: All households"::INT AS households,
               r."Residence type: Total; measures: Value"::INT AS residents, home.at.lat AS lat, home.at.lon AS lon
        FROM lookup l
        JOIN home USING (lsoa)
        JOIN read_csv('zip://{households}/*lsoa.csv') t ON t."geography code" = l.lsoa
        JOIN read_csv('zip://{residents}/*lsoa.csv') r ON r."geography code" = l.lsoa
    """, TABLES / "areas.parquet")

    # The postcode districts that each ward is in, like "E17", because property portals search by them.
    save(con, """
        SELECT ward, left(postcode, len(postcode) - 3) AS district, sum(households)::INT AS households
        FROM all_postcodes JOIN lookup USING (lsoa) WHERE households > 0 GROUP BY ALL
    """, TABLES / "districts.parquet")


def shapes(con):
    """Ward outlines, simplified together so no gaps appear. Boroughs are their wards joined up."""
    yy = config()["wards_edition"]
    wards = arcgis_pages(f"WD_MAY_20{yy}_UK_BGC", "wards", f"WD{yy}CD", f="geojson", outSR=4326)
    save(con, f"""
        WITH feature AS (
            SELECT unnest(features) AS f FROM read_json('{wards}', columns = {{features: 'JSON[]'}})
        ), ward AS (
            SELECT f->>'$.properties.LAD{yy}CD' AS borough,
                   if(borough = '{CITY}', borough, f->>'$.properties.WD{yy}CD') AS id,
                   ST_Union_Agg(ST_Transform(ST_GeomFromGeoJSON(f->'$.geometry'), 'EPSG:4326', 'EPSG:27700')) AS geom
            FROM feature GROUP BY ALL
        ), simplified AS (
            SELECT list({{'id': id, 'borough': borough}} ORDER BY id) AS wards,
                   ST_CoverageSimplify(list(geom ORDER BY id), {SIMPLIFY_M}::DOUBLE, true) AS geoms FROM ward
        ), part AS (
            SELECT wards[p.path[1]] AS ward, p.geom FROM (SELECT wards, unnest(ST_Dump(geoms)) AS p FROM simplified)
        ), area AS (
            SELECT 'ward' AS level, ward.id AS area, ST_CoverageUnion_Agg(geom) AS geom FROM part GROUP BY ALL
            UNION ALL
            SELECT 'borough', ward.borough, ST_CoverageUnion_Agg(geom) FROM part GROUP BY ALL
        )
        SELECT level, area, ST_AsGeoJSON(ST_ReducePrecision(
                   ST_Transform(geom, 'EPSG:27700', 'EPSG:4326'), 0.00001))::VARCHAR AS shape FROM area
    """, TABLES / "shapes.parquet")
