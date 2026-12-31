"""How many residents are proud to live in their area: a survey by the Department for Culture, Media and Sport, via ONS."""

from pipeline.common import TABLES, fetch, save

FILE = "https://www.ons.gov.uk/explore-local-statistics/api/v1/data/pride-local-area.csv?time=all"


def run(con):
    file = fetch(FILE, "survey/pride.csv", max_age_days=30)
    save(con, f"""
        SELECT 'borough' AS level, areacd AS area, 'proud' AS metric, value / 100 AS value
        FROM read_csv('{file}') SEMI JOIN areas ON areacd = borough
        QUALIFY period = max(period) OVER ()
    """, TABLES / "area/survey.parquet")
    year = int(con.execute(f"SELECT max(period)[:4] FROM read_csv('{file}')").fetchone()[0])
    return f"October {year} to March {year + 1}"
