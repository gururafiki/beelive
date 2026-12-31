"""Council tax per borough and year (MHCLG)."""

from pipeline.common import TABLES, fetch, save

FILE = "https://assets.publishing.service.gov.uk/media/6a02eeeccd2e0e8b5b20b449/Table_10_2026-27.ods"
BILL = "17. Average (Band D"  # how the heading of our column starts: everything on the bill, also for the mayor, county, police and parish


def run(con):
    file = fetch(FILE, "council_tax/2026-27.ods")
    con.execute(f"""
        CREATE TABLE sheet AS
        FROM st_read('{file}', layer = 'Data_Billing', open_options = ['HEADERS=DISABLE', 'FIELD_TYPES=STRING'])
    """)
    heading = con.execute("FROM sheet WHERE Field2 = 'ONS Code'")
    names, texts = [column[0] for column in heading.description], heading.fetchone()
    [bill] = [name for name, text in zip(names, texts) if str(text).startswith(BILL)]
    # Every ward pays what its borough decides, so this is not a stand-in for missing data. Parishes add a few pounds more or less.
    save(con, f"""
        SELECT DISTINCT level, area, 'council_tax' AS metric, replace({bill}, ',', '')::DOUBLE AS value
        FROM member JOIN areas USING (lsoa) JOIN sheet ON Field2 = borough
    """, TABLES / "area/council_tax.parquet")
    return "April 2026 to March 2027"
