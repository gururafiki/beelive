"""Schools near home: exam results (DfE), Ofsted grades, state nurseries and private schools.

There is no open data on catchment areas, so we look at what is close, in a straight line.
"""

import datetime
import json
import subprocess
from pathlib import Path

from pipeline.common import TABLES, fetch, homes_near, homes_with, save

REGISTER = "https://ea-edubase-api-prod.azurewebsites.net/edubase/downloads/public/edubasealldata{day:%Y%m%d}.csv"
RESULTS = "https://api.education.gov.uk/statistics/v1/data-sets/{id}/csv"  # the last three school years
KEY_STAGE_2 = "019afee4-e5d0-72f9-9a8f-d7a1a56eac1d"
GCSE = "19e39901-a96c-be76-b9c2-6af54ae076d2"
OFSTED = (
    "https://www.gov.uk/api/content/government/statistical-data-sets/"
    "monthly-management-information-ofsteds-school-inspections-outcomes"
)
NEAR = {"primary": 1000, "secondary": 3000}  # metres


def run(con):
    school_list(con)

    # The average result of the three nearest schools that don't select by ability. Two can be equally near, so the
    # school's number (urn) makes a tiny difference and the choice is always the same.
    results = [f"""
        SELECT lsoa, '{phase}_results' AS metric, round(sum(result * households), 4) AS num, sum(households)::INT AS den
        FROM (SELECT lsoa, households, list_avg(arg_min(result, distance + urn::INT / 1e9, 3)) AS result
              FROM ({homes_near(f"SELECT x, y, urn, result FROM school WHERE phase = '{phase}' AND NOT selective AND result IS NOT NULL", 10_000)})
              GROUP BY postcode, lsoa, households)
        GROUP BY lsoa
    """ for phase in ("primary", "secondary")]

    con.execute("CREATE TABLE top AS SELECT phase, quantile_cont(result, 0.75) AS result FROM school WHERE NOT selective GROUP BY phase")
    schools_near = [
        homes_with(f"{kind}_{phase}", f"SELECT x, y FROM school JOIN top USING (phase) WHERE phase = '{phase}' AND NOT selective AND {rule}", metres)
        for phase, metres in NEAR.items()
        for kind, rule in (("outstanding", "ofsted = 4"), ("good", "ofsted >= 3"), ("top", "school.result >= top.result"))
    ]
    schools_near += [
        homes_with("grammar_schools", "SELECT x, y FROM school WHERE phase = 'secondary' AND selective", 8000),
        homes_with("nurseries", "SELECT x, y FROM register WHERE state AND nursery", 1000),
        homes_with("private_schools", "SELECT x, y FROM register WHERE private", 3000),
    ]
    save(con, " UNION ALL ".join([*results, *schools_near]), TABLES / "neighbourhood/schools.parquet")

    # The schools themselves, and the wards where at least a tenth of the homes are close to them.
    save(con, """
        SELECT urn, name, phase, selective, round(result, 3) AS result, ofsted, pupils, round(lat, 5) AS lat, round(lon, 5) AS lon
        FROM (SELECT *, ST_Transform(ST_Point(x, y), 'EPSG:27700', 'EPSG:4326') AS point, ST_X(point) AS lon, ST_Y(point) AS lat FROM school)
        WHERE lat BETWEEN (SELECT min(lat) FROM areas) AND (SELECT max(lat) FROM areas)
          AND lon BETWEEN (SELECT min(lon) FROM areas) AND (SELECT max(lon) FROM areas)
    """, TABLES / "schools.parquet")
    save(con, " UNION ALL ".join(f"""
        SELECT urn, '{phase}' AS phase, ward, round(sum(near.households) / any_value(homes), 2) AS share
        FROM ({homes_near(f"SELECT x, y, urn FROM school WHERE phase = '{phase}'", metres)}) near JOIN areas USING (lsoa)
        JOIN (SELECT ward, sum(postcodes.households) AS homes FROM postcodes JOIN areas USING (lsoa) GROUP BY ward) USING (ward)
        GROUP BY ALL HAVING share >= 0.1
    """ for phase, metres in NEAR.items()), TABLES / "schools_near.parquet")
    return "school year 2025/26"


def register() -> Path:
    """The newest list of all schools. There is one for each day, but not around holidays."""
    for days in range(1, 8):
        day = datetime.date.today() - datetime.timedelta(days=days)
        try:
            return fetch(REGISTER.format(day=day), "schools/register.csv", max_age_days=20)
        except subprocess.CalledProcessError:
            print(f"  there is no list for {day:%d %B}", flush=True)
    raise FileNotFoundError("No list of schools for the last seven days")


def school_list(con):
    """All open schools in England, and the state schools that children can join by age 11 with one row per phase."""
    key_stage_2 = fetch(RESULTS.format(id=KEY_STAGE_2), "schools/ks2.csv.gz", max_age_days=20)
    gcse = fetch(RESULTS.format(id=GCSE), "schools/gcse.csv.gz", max_age_days=20)
    page = json.loads(fetch(OFSTED, "schools/ofsted.json", max_age_days=20).read_text())
    newest = [file["url"] for file in page["details"]["attachments"] if "latest inspections as at" in file["title"]][-1]
    inspections = fetch(newest, "schools/ofsted.csv", max_age_days=20)

    con.execute(f"""
        INSTALL encodings; LOAD encodings;

        CREATE TABLE result AS
        SELECT school_urn AS urn, 'primary' AS phase, avg(try_cast(expected_standard_pupil_percent AS DOUBLE)) / 100 AS result
        FROM read_csv('{key_stage_2}', all_varchar = true)
        WHERE breakdown_topic = 'All pupils' AND subject = 'Reading, writing and maths' GROUP BY ALL
        UNION ALL
        SELECT school_urn, 'secondary', avg(try_cast(attainment8_average AS DOUBLE))
        FROM read_csv('{gcse}', all_varchar = true) WHERE breakdown_topic = 'Total' GROUP BY ALL;

        -- Ofsted's grades on one scale: 4 outstanding, 3 good, 2 needs work, 1 poor.
        CREATE TABLE grade AS
        WITH i AS (
            SELECT URN AS urn, [Achievement, "Curriculum and teaching"] AS card, "Ungraded inspection overall outcome" AS text,
                   try_strptime("Date of latest ungraded inspection", '%d/%m/%Y') AS text_date,
                   try_strptime("Inspection start date of latest OEIF graded inspection", '%d/%m/%Y') AS old_date,
                   coalesce(try_cast("Latest OEIF overall effectiveness" AS INT), try_cast("Latest OEIF quality of education" AS INT)) AS old
            FROM read_csv('{inspections}', all_varchar = true, nullstr = 'NULL')
        )
        SELECT urn, CASE
            -- Report cards, since November 2025.
            WHEN list_contains(card, 'Urgent improvement') THEN 1
            WHEN list_contains(card, 'Needs attention') THEN 2
            WHEN card[1] IN ('Strong standard', 'Exceptional') AND card[2] IN ('Strong standard', 'Exceptional') THEN 4
            WHEN card[1] IS NOT NULL THEN 3
            -- Short inspections only confirm the grade the school had, sometimes one given before 2019.
            WHEN text LIKE 'School remains Outstanding%' AND (old IS NULL OR text_date > old_date) THEN 4
            WHEN text LIKE 'School remains Good%' AND (old IS NULL OR text_date > old_date) THEN 3
            ELSE 5 - old
        END AS ofsted
        FROM i;

        CREATE TABLE register AS
        SELECT URN AS urn, EstablishmentName AS name, Easting::INT AS x, Northing::INT AS y, try_cast(NumberOfPupils AS INT) AS pupils,
               "PhaseOfEducation (name)" AS phase, StatutoryLowAge::INT AS from_age,
               "EstablishmentTypeGroup (name)" IN ('Local authority maintained schools', 'Academies', 'Free Schools') AS state,
               "EstablishmentTypeGroup (name)" = 'Independent schools' AS private,
               coalesce("AdmissionsPolicy (name)" = 'Selective', false) AS selective,
               coalesce(phase = 'Nursery' OR "NurseryProvision (name)" = 'Has Nursery Classes', false) AS nursery
        FROM read_csv('{register()}', all_varchar = true, encoding = 'windows-1252')
        WHERE "EstablishmentStatus (name)" LIKE 'Open%' AND Easting <> '';

        CREATE TABLE school AS
        SELECT r.*, result, ofsted
        FROM (SELECT urn, name, x, y, pupils, selective, unnest(CASE phase
                         WHEN 'Primary' THEN ['primary'] WHEN 'Middle deemed primary' THEN ['primary']
                         WHEN 'Secondary' THEN ['secondary'] WHEN 'Middle deemed secondary' THEN ['secondary']
                         WHEN 'All-through' THEN ['primary', 'secondary'] END) AS phase
              FROM register WHERE state AND from_age <= 11) r
        LEFT JOIN result USING (urn, phase) LEFT JOIN grade USING (urn);
    """)
