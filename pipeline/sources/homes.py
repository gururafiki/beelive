"""Age, size and type of all homes, from council tax records (Valuation Office Agency)."""

from pipeline.common import TABLES, fetch, save

FILES = "https://assets.publishing.service.gov.uk/media"

BUILT = {
    "built_before_1900": ["bp_pre_1900"],
    "built_1900_1918": ["bp_1900_1918"],
    "built_1919_1939": ["bp_1919_1929", "bp_1930_1939"],
    "built_1945_1982": ["bp_1945_1954", "bp_1955_1964", "bp_1965_1972", "bp_1973_1982"],
    "built_1983_1999": ["bp_1983_1992", "bp_1993_1999"],
    "built_since_2000": ["bp_2000_2008", *(f"bp_{year}" for year in range(2009, 2027))],
    "built_since_2021": [f"bp_{year}" for year in range(2021, 2027)],
    "period_homes": ["bp_pre_1900", "bp_1900_1918"],
}


def with_bedrooms(low: int, high: int = 6) -> list[str]:
    types = ("bungalow", "flat_mais", "house_terraced", "house_semi", "house_detached")
    return [f"{type}_{n}" for type in types for n in range(low, high + 1)]


BEDROOMS = {f"bedrooms_{n}": with_bedrooms(n, n) for n in (1, 2, 3)} | {f"min_{n}_bedrooms": with_bedrooms(n) for n in (3, 4)}
TYPES = {"bungalows": ["bungalow_total"]}


def run(con):
    ages = fetch(f"{FILES}/6aa93b422f29b388848184b8/CTSOP_4_1.zip", "homes/ctsop_4_1.zip")
    sizes = fetch(f"{FILES}/6ab2566afe72ed1e2b02ee4c/CTSOP_3_1__1_.zip", "homes/ctsop_3_1.zip")
    # Counts are rounded to 10, and very small ones are hidden as "[c]". Homes of unknown age or size are left out. For bedrooms
    # we add up the homes where they are known, because the total also has caravans and annexes.
    parts = [
        f"""SELECT ecode AS lsoa, '{metric}' AS metric, {total(columns)} AS num, {every} AS den
            FROM read_csv('zip://{file}/*/*.csv', all_varchar = true) SEMI JOIN areas ON ecode = lsoa
            WHERE band = 'All'"""
        for file, metrics, every in (
            (ages, BUILT, f"{total(['all_properties'])} - {total(['bp_unkw'])}"),
            (sizes, BEDROOMS, total(with_bedrooms(1))),
            (sizes, TYPES, f"{total(['all_properties'])} - {total(['unknown'])}"),
        )
        for metric, columns in metrics.items()
    ]
    save(con, " UNION ALL ".join(parts), TABLES / "neighbourhood/homes.parquet")
    return "March 2026"


def total(columns: list[str]) -> str:
    return "(" + " + ".join(f"coalesce(try_cast({column} AS INT), 0)" for column in columns) + ")"
