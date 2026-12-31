"""How well-off a neighbourhood is, and the numbers behind it (English Indices of Deprivation, MHCLG).

For this index, other offices measured things that nobody else publishes for such small areas: noise from all roads,
back gardens, air, broadband and more.
"""

from pipeline.common import TABLES, fetch, save

FILES = "https://assets.publishing.service.gov.uk/media"
INDEX = "691ded56d140bbbaa59a2a7d/File_7_IoD2025_All_Ranks_Scores_Deciles_Population_Denominators.csv"
BEHIND = "691dec012c6b98ecdbc500d4/File_8_IoD2025_Underlying_Indicators.xlsx"

# A high number is bad in this index, so this is the share of England's neighbourhoods that do worse.
BETTER_THAN = "percent_rank() OVER (ORDER BY {} DESC)"

# metric: (table, column, what we make of it)
METRICS = {
    "better_off_than": ("index", "Index of Multiple Deprivation (IMD) Score", BETTER_THAN),
    "quiet": ("living_env", "Noise pollution", "1 - {}"),
    "gardens": ("living_env", "Housing lacking private outdoor space deprivation score", "1 - {} / 100"),
    "clean_air": ("living_env", "Air quality indicator", BETTER_THAN),
    "safe_roads": ("living_env", "Road traffic casualties involving injury to pedestrians and cyclists", BETTER_THAN),
    "energy": ("living_env", "Housing energy performance deprivation Score", "1 - {} / 100"),
    "connected": ("barriers", "Connectivity Score", "{} / 100"),
    "broadband": ("barriers", "Digital Connectivity (Broadband download and upload speeds)", BETTER_THAN),
    "patients_per_gp": ("barriers", "Patient-to-GP Ratio", "{}"),
}


def run(con):
    behind = fetch(f"{FILES}/{BEHIND}", "deprivation/iod2025_behind.xlsx")
    con.execute(f"""
        CREATE TABLE "index" AS FROM read_csv('{fetch(f"{FILES}/{INDEX}", "deprivation/iod2025.csv")}');
        CREATE TABLE living_env AS FROM read_xlsx('{behind}', sheet = 'IoD25 Living Env Domain', header = true);
        CREATE TABLE barriers AS FROM read_xlsx('{behind}', sheet = 'IoD25 Barriers Domain', header = true);
    """)
    parts = [
        f"""SELECT "LSOA code (2021)" AS lsoa, '{metric}' AS metric, {ours.format(f'"{column}"::DOUBLE')} AS value FROM "{table}" """
        for metric, (table, column, ours) in METRICS.items()
    ]
    save(con, f"SELECT lsoa, metric, round(value * residents, 4) AS num, residents AS den FROM ({' UNION ALL '.join(parts)}) JOIN areas USING (lsoa)",
         TABLES / "neighbourhood/deprivation.parquet")
    return "2025"
