"""Average rents per borough and number of bedrooms (ONS)."""

import datetime
import json

from pipeline.common import TABLES, curl, fetch, save

DATASET = "/economy/inflationandpriceindices/datasets/priceindexofprivaterentsukmonthlypricestatistics"
BEDROOMS = {1: "one", 2: "two", 3: "three", 4: "four or more"}


def run(con):
    newest = json.loads(curl(f"https://www.ons.gov.uk{DATASET}/data"))["datasets"][0]["uri"]
    [download] = json.loads(curl(f"https://www.ons.gov.uk{newest}/data"))["downloads"]
    file = fetch(f"https://www.ons.gov.uk/file?uri={newest}/{download['file']}", f"rents/{newest.split('/')[-1]}.xlsx")
    con.execute(f"""
        CREATE TABLE rents AS
        SELECT * REPLACE (DATE '1899-12-30' + "Time period"::INT AS "Time period")  -- Excel counts the days from here
        FROM read_xlsx('{file}', sheet = 'Table 1', range = 'A3:AN200000', header = true, all_varchar = true, stop_at_empty = true)
        SEMI JOIN areas ON "Area code" = borough
    """)
    month = con.execute('SELECT max("Time period") FROM rents').fetchone()[0]
    save(con, " UNION ALL ".join(f"""
        SELECT 'borough' AS level, "Area code" AS area, 'rent_{n}' AS metric, try_cast("Rental price {name} bed" AS DOUBLE) AS value
        FROM rents WHERE "Time period" = DATE '{month}' AND value IS NOT NULL
    """ for n, name in BEDROOMS.items()), TABLES / "area/rents.parquet")
    return f"{datetime.date.fromisoformat(str(month)):%B %Y}"
