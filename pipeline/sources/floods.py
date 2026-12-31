"""Flood risk from rivers, the sea and heavy rain (Environment Agency).

At risk means a chance of 1% or more in any year, which the agency calls medium or high. It counts flood defences.
"""

import datetime
import zipfile

from pipeline.common import RAW, TABLES, fetch, save

FILES = "https://environment.data.gov.uk/api/file/download?fileDataSetId="
RIVERS = f"{FILES}97781741-2982-4802-af2e-313fe3fd8f7e&fileName=RoFRS_Postcodes_in_Areas_at_Risk.zip"
RAIN = f"{FILES}b15bdd08-6e4b-4f12-9429-6c07f50e2698&fileName=RoFSW_KeySummaryInfo.zip"


def run(con):
    # A postcode with a star at the end stands for all the others that begin like this. None of them is at risk.
    rivers = fetch(RIVERS, "floods/rivers.zip", max_age_days=30)
    save(con, f"""
        SELECT lsoa, 'flood_rivers' AS metric, sum(households * coalesce(at_risk, 0)) AS num, sum(households)::INT AS den
        FROM postcodes LEFT JOIN (
            SELECT replace(PC, ' ', '') AS postcode, (RES_CNT_High + RES_CNT_Medium) / RES_cntpc AS at_risk
            FROM read_csv('zip://{rivers}/DATA/*.csv') WHERE RES_cntpc > 0
        ) USING (postcode)
        WHERE households > 0 GROUP BY lsoa
    """, TABLES / "neighbourhood/floods.parquet")

    # For rain there are only maps and tables per borough. The second table on the sheet has the percentages.
    rain = zipfile.ZipFile(fetch(RAIN, "floods/rain.zip", max_age_days=30))
    [name] = [name for name in rain.namelist() if "PeopleAtRisk" in name]
    con.execute(f"""
        CREATE TABLE rain AS
        SELECT row_number() OVER () AS line, #1 AS name, #2 AS high, #3 AS medium
        FROM read_xlsx('{rain.extract(name, RAW / "floods")}', sheet = 'Local Authority', range = 'A1:C2000', header = false, all_varchar = true)
    """)
    save(con, """
        SELECT 'borough' AS level, borough AS area, 'flood_rain' AS metric, (high::DOUBLE + medium::DOUBLE) / 100 AS value
        FROM rain JOIN (SELECT DISTINCT borough, borough_name FROM areas) ON name = borough_name
        WHERE line > (SELECT line FROM rain WHERE name LIKE 'PERCENTAGE OF PEOPLE%')
    """, TABLES / "area/floods.parquet")
    newest = max(datetime.date(*member.date_time[:3]) for file in (rivers, RAW / "floods/rain.zip") for member in zipfile.ZipFile(file).infolist())
    return f"{newest:%B %Y}"
