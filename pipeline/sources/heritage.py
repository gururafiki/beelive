"""Listed buildings: historic buildings that are protected by law (Historic England).

No open source tells Georgian homes from Victorian ones. But most well-kept buildings from before 1850 are listed, so
many listed buildings are a good sign of Georgian or older streets.
"""

import datetime
from urllib.parse import urlencode

from pipeline.common import TABLES, fetch_rows, homes_with, save

LIST = "https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/arcgis/rest/services/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer/0/query"
PAGES = range(0, 100_000, 10_000)  # it sends 10,000 at once, and there are 66,000 in and around our area
NEAR = 500  # metres

# These are on the list too, but aren't buildings. Next to an old cemetery they would be most of it.
OTHERS = "tomb|grave|gravestone|headstone|mausoleum|vault|monument|memorial|statue|sculpture|urn|sundial|telephone|kiosk|milestone|milepost|boundary|bollard|lamp|pump|trough"


def run(con):
    west, south, east, north = con.execute("SELECT min(x), min(y), max(x), max(y) FROM postcodes WHERE households > 0").fetchone()
    query = urlencode({
        "where": "1=1", "geometry": f"{west - NEAR},{south - NEAR},{east + NEAR},{north + NEAR}", "geometryType": "esriGeometryEnvelope", "inSR": 27700,
        "outFields": "Name,Easting,Northing", "returnGeometry": "false", "orderByFields": "ListEntry", "maxRecordCountFactor": 5, "f": "json"})
    listed = fetch_rows(con, f"""
        SELECT building.Name AS name, building.Easting AS x, building.Northing AS y
        FROM (SELECT unnest(coalesce(features, error('Historic England sent no list'))).attributes AS building
              FROM read_json({[f"{LIST}?{query}&resultOffset={start}" for start in PAGES]}, maximum_object_size = 50_000_000,
                             columns = {{'features': 'STRUCT(attributes STRUCT(Name VARCHAR, Easting INT, Northing INT))[]'}}))
    """, "heritage/listed_buildings.parquet", max_age_days=30)
    buildings = f"SELECT x, y FROM '{listed}' WHERE NOT regexp_matches(lower(name), '\\b({OTHERS})s?\\b')"
    save(con, homes_with("listed_buildings", buildings, NEAR), TABLES / "neighbourhood/heritage.parquet")
    return f"{datetime.date.today():%B %Y}"
