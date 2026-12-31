"""Homes that are planned or being built, and London's growth areas (Greater London Authority). Only for London.

London's councils send all planning applications to the Planning London Datahub, with the state of every single home.
Outside London, the only open list is the national register of brownfield land. We don't use it: some councils haven't
updated it for years, and others leave out how many homes they plan.
"""

import datetime
import json

from pipeline.common import RAW, TABLES, curl, fetch, fresh, save

APPLICATIONS = "https://planningdata.london.gov.uk/api-guest/applications/_search"
GUEST = "X-API-AllowRequest: be2rmRnt&"  # the same public key for everyone
HOMES = "application_details.residential_details"
PAGE = 1500
# The "opportunity areas" of the London Plan. There are 47, but this has only the 35 that have a fixed outline
GROWTH_AREAS = "https://data.london.gov.uk/download/epr7z/e2f069be-1ae6-491d-958a-d29d7155daa7/Opportunity_Areas.zip"
NEAR = 1000  # metres


def run(con):
    planned_homes(con)
    growth_areas(con)
    return f"{datetime.date.today():%B %Y}"


def applications():
    """All applications for new homes that are approved or being built."""
    path = RAW / "plans/applications.jsonl"
    if fresh(path, 30):
        return path
    print("  downloading plans/applications.jsonl", flush=True)
    query = {
        "size": PAGE, "sort": [{"id": "asc"}],
        "_source": ["id", "centroid", "wgs84_polygon", *(f"{HOMES}.residential_units.{field}" for field in ("change_type", "actual_completion_date", "superseded_date"))],
        "query": {"bool": {"filter": [
            {"terms": {"status.raw": ["Approved", "Allowed", "Commenced"]}},
            {"range": {f"{HOMES}.total_no_proposed_residential_units": {"gte": 1}}},
        ]}},
    }
    lines = []
    while True:
        page = json.loads(curl("--compressed", "-H", GUEST, "-H", "Content-Type: application/json", "-d", json.dumps(query), APPLICATIONS))["hits"]["hits"]
        lines += [json.dumps(hit["_source"]) for hit in page]
        if len(page) < PAGE:
            break
        query["search_after"] = page[-1]["sort"]
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines))
    return path


def planned_homes(con):
    """New homes that aren't finished yet, without the ones that go for them, compared with the homes there are today.

    Today's homes come from the council tax records (homes.py). Since the census of 2021, some wards have doubled or tripled.
    """
    # Some applications have an outline of the site, but no point. Then any corner of the outline will do.
    con.execute(f"""
        CREATE TABLE planned AS
        SELECT st_point(if(centroid.lon > -1, centroid.lon, corner[1]), if(centroid.lon > -1, centroid.lat, corner[2])) AS place,
               len([1 FOR home IN homes IF home.change_type ILIKE '%gain%']) - len([1 FOR home IN homes IF home.change_type ILIKE '%loss%']) AS homes
        FROM (SELECT centroid, regexp_extract(wgs84_polygon, '(-?[0-9.]+),\\s*([0-9.]+)', ['lon', 'lat']) AS found,
                     [try_cast(found['lon'] AS DOUBLE), try_cast(found['lat'] AS DOUBLE)] AS corner,
                     [home FOR home IN application_details.residential_details.residential_units
                      IF home.actual_completion_date IS NULL AND home.superseded_date IS NULL] AS homes
              FROM read_json('{applications()}', format = 'newline_delimited', columns = {{
                  'centroid': 'STRUCT(lon DOUBLE, lat DOUBLE)', 'wgs84_polygon': 'VARCHAR',
                  'application_details': 'STRUCT(residential_details STRUCT(residential_units STRUCT(change_type VARCHAR, actual_completion_date VARCHAR, superseded_date VARCHAR)[]))'}}))
    """)
    save(con, f"""
        WITH wards AS (
            SELECT ward, borough, sum(den) AS today, st_geomfromgeojson(any_value(shape)) AS outline
            FROM areas JOIN (FROM '{TABLES}/neighbourhood/homes.parquet' WHERE metric = 'built_since_2021') USING (lsoa)
            JOIN (FROM '{TABLES}/shapes.parquet' WHERE level = 'ward') ON area = ward
            WHERE starts_with(borough, 'E09') GROUP BY ward, borough
        ), new AS (
            SELECT ward, borough, any_value(today) AS today, coalesce(sum(homes), 0) AS homes
            FROM wards LEFT JOIN planned ON st_contains(outline, place) GROUP BY ward, borough
        )
        SELECT level, area, 'planned_homes' AS metric, greatest(sum(homes) / sum(today), 0) AS value
        FROM (SELECT unnest(['ward', 'borough']) AS level, unnest([ward, borough]) AS area, homes, today FROM new)
        GROUP BY level, area
    """, TABLES / "area/plans.parquet")


def growth_areas(con):
    file = fetch(GROWTH_AREAS, "plans/growth_areas.zip", max_age_days=30)
    con.execute(f"CREATE TABLE growth AS SELECT geom FROM st_read('/vsizip/{file}/Opportunity_Areas/adopted_opportunity_areas.shp')")
    save(con, f"""
        SELECT lsoa, 'growth_area' AS metric, sum(if(metres <= {NEAR}, households, 0))::INT AS num, sum(households)::INT AS den
        FROM (SELECT lsoa, households, (SELECT min(st_distance(geom, st_point(x, y))) FROM growth) AS metres
              FROM postcodes SEMI JOIN (FROM areas WHERE starts_with(borough, 'E09')) USING (lsoa) WHERE households > 0)
        GROUP BY lsoa
    """, TABLES / "neighbourhood/plans.parquet")
