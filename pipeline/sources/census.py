"""Homes, people and jobs from the 2021 census (ONS, via Nomis), and how education changed since the one of 2011."""

from pipeline.common import TABLES, fetch, save
from pipeline.sources.areas import arcgis_pages

# topic: {metric: labels to add up}. Everything is a share of the topic's total.
TOPICS = {
    "ts054": {  # who owns or rents
        "owned": ["Owned"],
        "social_rent": ["Social rented"],
        "private_rent": ["Private rented"],
        "other_tenure": ["Shared ownership", "Lives rent free"],
    },
    "ts044": {  # type of home
        "detached": ["Detached"],
        "semi_detached": ["Semi-detached"],
        "terraced": ["Terraced"],
        "flats": [
            "In a purpose-built block of flats or tenement",
            "Part of a converted or shared house, including bedsits",
            "Part of another converted building, for example, former school, church or warehouse",
            "In a commercial building, for example, in an office building, hotel or over a shop",
        ],
        "mobile_homes": ["A caravan or other mobile or temporary structure"],
    },
    "ts045": {  # cars
        "no_car": ["No cars or vans in household"],
        "one_car": ["1 car or van in household"],
        "two_cars": ["2 cars or vans in household", "3 or more cars or vans in household"],
    },
    "ts003": {  # who lives together
        "families": [
            "Single family household: Married or civil partnership couple: Dependent children",
            "Single family household: Cohabiting couple family: With dependent children",
            "Single family household: Lone parent family: With dependent children",
            "Other household types: With dependent children",
        ],
        "living_alone": ["One person household"],
        "couples": [
            "Single family household: Married or civil partnership couple: No children",
            "Single family household: Cohabiting couple family: No children",
            "Single family household: All aged 66 years and over",
        ],
        "adult_children": [
            "Single family household: Married or civil partnership couple: All children non-dependent",
            "Single family household: Cohabiting couple family: All children non-dependent",
            "Single family household: Lone parent family: All children non-dependent",
        ],
        "sharers": [
            "Single family household: Other single family household",
            "Other household types: Other, including all full-time students and all aged 66 years and over",
        ],
    },
    "ts007a": {  # age
        "under_5": ["Aged 4 years and under"],
        "age_5_to_14": ["Aged 5 to 9 years", "Aged 10 to 14 years"],
        "age_15_to_19": ["Aged 15 to 19 years"],
        "age_20_to_34": ["Aged 20 to 24 years", "Aged 25 to 29 years", "Aged 30 to 34 years"],
        "age_35_to_49": ["Aged 35 to 39 years", "Aged 40 to 44 years", "Aged 45 to 49 years"],
        "age_50_to_64": ["Aged 50 to 54 years", "Aged 55 to 59 years", "Aged 60 to 64 years"],
        "over_65": [
            "Aged 65 to 69 years", "Aged 70 to 74 years", "Aged 75 to 79 years",
            "Aged 80 to 84 years", "Aged 85 years and over",
        ],
    },
    "ts067": {  # education
        "degree": ["Level 4 qualifications and above"],
        "no_qualifications": ["No qualifications"],
        "some_qualifications": [
            "Level 1 and entry level qualifications", "Level 2 qualifications", "Apprenticeship",
            "Level 3 qualifications", "Other qualifications",
        ],
    },
    "ts063": {  # jobs
        "professionals": ["1. Managers, directors and senior officials", "2. Professional occupations"],
        "technical_jobs": ["3. Associate professional and technical occupations"],
        "office_jobs": ["4. Administrative and secretarial occupations"],
        "skilled_trades": ["5. Skilled trades occupations"],
        "service_jobs": [
            "6. Caring, leisure and other service occupations", "7. Sales and customer service occupations",
        ],
        "manual_jobs": ["8. Process, plant and machine operatives", "9. Elementary occupations"],
    },
    "ts004": {  # country of birth
        "born_uk": ["Europe: United Kingdom"],
        "born_europe": ["Europe: EU countries", "Europe: Non-EU countries"],
        "born_uk_or_europe": ["Europe: United Kingdom", "Europe: EU countries", "Europe: Non-EU countries"],
        "born_asia": ["Middle East and Asia"],
        "born_africa": ["Africa"],
        "born_americas": ["The Americas and the Caribbean"],
        "born_elsewhere": ["Antarctica and Oceania (including Australasia) and Other", "British Overseas"],
    },
    "ts021": {  # ethnic group
        "white_british": ["White: English, Welsh, Scottish, Northern Irish or British"],
        "white_other": [
            "White: Irish", "White: Gypsy or Irish Traveller", "White: Roma", "White: Other White",
        ],
        "asian": ["Asian, Asian British or Asian Welsh"],
        "black": ["Black, Black British, Black Welsh, Caribbean or African"],
        "mixed": ["Mixed or Multiple ethnic groups"],
        "other_ethnic": ["Other ethnic group"],
    },
    "ts030": {  # religion
        "no_religion": ["No religion"],
        "christian": ["Christian"],
        "muslim": ["Muslim"],
        "hindu": ["Hindu"],
        "jewish": ["Jewish"],
        "sikh": ["Sikh"],
        "buddhist": ["Buddhist"],
        "other_religion": ["Other religion", "Not answered"],
    },
}


def run(con):
    con.execute("CREATE TABLE wanted (topic VARCHAR, metric VARCHAR, label VARCHAR)")
    con.executemany("INSERT INTO wanted VALUES (?, ?, ?)", [
        (topic, metric, label)
        for topic, metrics in TOPICS.items() for metric, labels in metrics.items() for label in labels
    ])
    con.execute("CREATE TABLE census (topic VARCHAR, lsoa VARCHAR, label VARCHAR, n BIGINT)")
    for topic in TOPICS:
        zip = fetch(f"https://www.nomisweb.co.uk/output/census/2021/census2021-{topic}.zip", f"census/{topic}.zip")
        # Labels look like "Age: Total" or "Age: Aged 5 to 9 years; measures: Value".
        con.execute(f"""
            INSERT INTO census
            SELECT '{topic}', "geography code", trim(regexp_replace(label, '^[^:]+: |; measures: Value$', '', 'g')), n
            FROM (UNPIVOT (FROM read_csv('zip://{zip}/*lsoa.csv') SEMI JOIN areas ON "geography code" = lsoa)
                  ON COLUMNS(* EXCLUDE (date, geography, "geography code")) INTO NAME label VALUE n)
        """)
    missing = con.execute("SELECT * FROM wanted ANTI JOIN census USING (topic, label)").fetchall()
    assert not missing, f"The census has no column for {missing}"

    save(con, """
        SELECT c.lsoa, w.metric, sum(c.n)::INT AS num, any_value(total.n)::INT AS den
        FROM census c
        JOIN wanted w USING (topic, label)
        JOIN census total ON total.topic = c.topic AND total.lsoa = c.lsoa
                         AND (total.label = 'Total' OR starts_with(total.label, 'Total: '))
        GROUP BY ALL
    """, TABLES / "neighbourhood/census.parquet")
    more_degrees(con)
    return "March 2021"


def more_degrees(con):
    """How much the share of people with a degree went up. This is not a sum, so we work it out per ward and borough."""
    links = arcgis_pages("LSOA11_LSOA21_LAD22_EW_LU_v5", "since_2011", "LSOA21CD,LSOA11CD", year="22", f="json", returnGeometry="false")
    file = fetch("https://www.nomisweb.co.uk/output/census/2011/qs501ew_2011_oa.zip", "census/qs501_2011.zip")
    save(con, f"""
        WITH link AS (  -- some neighbourhoods were split or merged since. The parts of a split one share its people equally
            SELECT a.LSOA11CD AS old, a.LSOA21CD AS lsoa, count(*) OVER (PARTITION BY a.LSOA11CD) AS parts
            FROM (SELECT unnest(features).attributes AS a FROM read_json('{links}'))
        ), before AS (  -- column 7 has "Level 4 qualifications and above", column 1 everyone aged 16 and over
            SELECT lsoa, sum(QS501EW0007 / parts) AS num, sum(QS501EW0001 / parts) AS den
            FROM link JOIN read_csv('zip://{file}/*/QS501EWDATA.CSV') ON GeographyCode = old GROUP BY lsoa
        )
        SELECT level, area, 'more_degrees' AS metric, sum(now.num) / sum(now.den) - sum(before.num) / sum(before.den) AS value
        FROM (FROM '{TABLES}/neighbourhood/census.parquet' WHERE metric = 'degree') now JOIN before USING (lsoa) JOIN member USING (lsoa)
        GROUP BY level, area
    """, TABLES / "area/census.parquet")
