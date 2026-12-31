"""Household income (ONS estimates, for groups of about five neighbourhoods)."""

from pipeline.common import TABLES, fetch, save

FILE = (
    "https://www.ons.gov.uk/file?uri=/employmentandlabourmarket/peopleinwork/earningsandworkinghours/datasets/"
    "smallareaincomeestimatesformiddlelayersuperoutputareasenglandandwales/financialyearending2023/datasetfinal.xlsx"
)


def run(con):
    file = fetch(FILE, "income/fye2023.xlsx")
    save(con, f"""
        SELECT lsoa, 'income' AS metric, "Total annual income (£)" * households AS num, households AS den
        FROM read_xlsx('{file}', sheet = 'Total annual income', range = 'A4:G8000', header = true, stop_at_empty = true)
        JOIN areas ON "MSOA code" = msoa
    """, TABLES / "neighbourhood/income.parquet")
    return "April 2022 to March 2023"
