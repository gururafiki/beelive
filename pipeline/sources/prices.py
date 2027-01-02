"""House prices from every sale at HM Land Registry, in today's money.

It answers three questions: what homes cost here, how prices changed per type of home, and what
the homes you want usually sell for, for any mix of types and sizes.

"Today's money" means that an older sale is converted with the official house price index for its
borough and type of home.
"""

import datetime
from concurrent.futures import ThreadPoolExecutor

from pipeline.common import TABLES, OnlineZip, catalogue, config, fetch, fetch_rows, save

SALES = "https://price-paid-data.publicdata.landregistry.gov.uk/pp-{year}.csv"
INDEX = "https://publicdata.landregistry.gov.uk/market-trend-data/house-price-index-data/UK-HPI-full-file-{month:%Y-%m}.csv"

PROPERTY_IDS = "https://price-paid-data.publicdata.landregistry.gov.uk/pp-uprn-lookup-{month}.csv"

# UCL adds rooms and floor area to each sale, up to October 2024. A new edition appears about once a year.
SIZES = "https://data.london.gov.uk/download/epo9w/e4a4f81e-d922-4d14-b6f7-9a4d8c09e9bc/hpm_la_2024.zip"
SIZES_FROM, SIZES_YEARS = "2019-11-01", 5

TYPES = "MAP {'D': 'detached', 'S': 'semi', 'T': 'terraced', 'F': 'flat'}"
YEARS = 11  # enough to look 10 years back
MIN_SALES = 20  # with fewer sales a ward shows the figure of its borough
HALFWAY = 50  # with this many resales the price change of a ward is halfway between its borough's and its own
# The app gets the number of sales per step of £25k and 10 m². Everything above the maximum is one group.
PRICE_STEP, PRICE_MAX = 25_000, 2_000_000
SIZE_STEP, SIZE_MAX = 10, 300
# When homes were built, in the groups of the app, and the metric that counts all homes of that age.
AGES = {"victorian": "built_before_1900", "edwardian": "built_1900_1918", "1920s": "built_1919_1939",
        "1950s": "built_1945_1982", "1980s": "built_1983_1999", "newer": "built_since_2000"}
OLD = ["victorian", "edwardian", "1920s"]


def run(con):
    newest = price_index(con)
    sales(con)
    if not (TABLES / "sizes.parquet").exists():
        sizes(con)
    property_ids(con)
    results(con)
    return f"{newest:%B %Y}"


def price_index(con) -> datetime.date:
    """The official index per borough, month and type. A month comes out in the middle of the second month after it."""
    month = datetime.date.today() - datetime.timedelta(days=20)
    for _ in range(2):
        month = month.replace(day=1) - datetime.timedelta(days=1)
    file = fetch(INDEX.format(month=month), f"prices/index_{month:%Y-%m}.csv")
    con.execute(f"""
        CREATE TABLE price_index AS
        -- The index jumps by about 1% from month to month. When we compare two dates, we use the average of three months.
        SELECT *, avg("index") OVER (PARTITION BY borough, type ORDER BY month ROWS 2 PRECEDING) AS steady
        FROM (SELECT AreaCode AS borough, strptime(Date, '%d/%m/%Y')::DATE AS month, unnest([
                 {{'type': 'detached', 'index': coalesce(DetachedIndex, "Index")}},
                 {{'type': 'semi', 'index': coalesce(SemiDetachedIndex, "Index")}},
                 {{'type': 'terraced', 'index': coalesce(TerracedIndex, "Index")}},
                 {{'type': 'flat', 'index': coalesce(FlatIndex, "Index")}}], recursive := true)
              FROM read_csv('{file}', types = {{'Date': 'VARCHAR'}}) SEMI JOIN districts ON AreaCode = borough);
        CREATE TABLE today AS SELECT borough, type, arg_max(steady, month) AS "index" FROM price_index GROUP BY ALL;
    """)
    return month


def sales(con):
    """Every normal sale of a home in our area since 11 years ago."""
    # The sales of January come out at the end of February. Until then there is no file for the new year.
    this_year = (datetime.date.today() - datetime.timedelta(days=59)).year

    def one_year(year):
        return fetch_rows(con.cursor(), f"""
            SELECT trim(column00, '{{}}')::UUID AS id, column01::INT AS price, column02::DATE AS date, postcode, lsoa,
                   column07 AS house, column08 AS flat, {TYPES}[column04] AS type, column05 = 'Y' AS new
            FROM read_csv('{SALES.format(year=year)}', header = false, all_varchar = true)
            JOIN postcodes ON postcode = replace(column03, ' ', '')
            WHERE column14 = 'A' AND column04 <> 'O'    -- no repossessions, company deals or other buildings
        """, f"prices/sales_{year}.parquet", max_age_days=20 if year > this_year - 2 else 365)

    with ThreadPoolExecutor(4) as pool:
        files = [str(file) for file in pool.map(one_year, range(this_year - YEARS, this_year + 1))]
    con.execute(f"""
        CREATE TABLE sale AS
        SELECT s.*, ward, areas.borough, i."index", price * today."index" / i."index" AS price_today
        FROM read_parquet({files}) s
        JOIN areas USING (lsoa)
        ASOF JOIN price_index i ON i.borough = areas.borough AND i.type = s.type AND i.month <= s.date
        JOIN today ON today.borough = areas.borough AND today.type = s.type
    """)


def sizes(con):
    """Rooms, floor area and building age of the homes sold in the last five years of the UCL file.

    The result stays in git, because this reads 260 MB out of a 1.3 GB archive.
    """
    archive = OnlineZip(SIZES)
    wanted = {name.lower() for name in config()["districts"].values()}
    # Members are called "hpm_la_2024/St_Albans_link_26122024.csv".
    files = {name.split("/")[-1].split("_link_")[0].replace("_", " ").lower(): name for name in archive.members}
    assert wanted <= files.keys(), f"UCL has no file for {wanted - files.keys()}"

    con.execute("CREATE TABLE size (lsoa VARCHAR, month DATE, type VARCHAR, price INT, rooms INT, m2 INT, built INT)")
    archive.read_csv(con, [files[name] for name in wanted], "size", lambda csv: f"""
        SELECT lsoa, date_trunc('month', dateoftransfer::DATE), {TYPES}[propertytype], price::INT,
               nullif(try_cast(numberrooms AS INT), 0), round(try_cast(tfarea AS DOUBLE)),
               -- "2007-2011" becomes 2007, and "before 1900" becomes 1899
               if(CONSTRUCTION_AGE_BAND LIKE '%before 1900', 1899, try_cast(regexp_extract(CONSTRUCTION_AGE_BAND, '[0-9]+') AS INT))
        FROM {csv} s JOIN postcodes p ON p.postcode = replace(s.postcode, ' ', '')
        WHERE dateoftransfer >= '{SIZES_FROM}'
    """)
    save(con, "FROM size", TABLES / "sizes.parquet")


def property_ids(con, month: datetime.date | None = None):
    """Keep the list that links a month's new sales to property IDs (UPRN), because it goes offline again.

    It comes out about four weeks after the month. We need it later, to add sizes to sales after October 2024.
    """
    month = month or (datetime.date.today() - datetime.timedelta(days=28)).replace(day=1) - datetime.timedelta(days=1)
    path = TABLES / f"property_ids/{month:%Y-%m}.parquet"
    if not path.exists():
        name = f"{month:%b-%Y}".lower()
        file = fetch(PROPERTY_IDS.format(month=name), f"property_ids/pp-uprn-lookup-{name}.csv")
        save(con, f"""
            FROM (SELECT trim(column0, '{{}}')::UUID AS id, column1::BIGINT AS uprn
                  FROM read_csv('{file}', header = false, all_varchar = true))
            SEMI JOIN sale USING (id)
        """, path)


def results(con):
    con.execute(f"""
        -- New homes come without a number of rooms: a third of all flats, and the expensive ones. Without them, the
        -- typical flat in Newham looked 25% too cheap. So they get the usual number of a modern home of the same type
        -- and floor area. In older flats, rooms are smaller.
        CREATE TABLE sized AS
        SELECT s.*, ward, areas.borough, price * today."index" / i."index" AS price_today
        FROM (SELECT * REPLACE (coalesce(rooms, round(median(rooms) FILTER (built >= 2007) OVER same_size), round(median(rooms) OVER same_size)) AS rooms)
              FROM '{TABLES}/sizes.parquet' WINDOW same_size AS (PARTITION BY type, least(m2 // 5, 60))) s
        JOIN areas USING (lsoa)
        JOIN price_index i ON i.borough = areas.borough AND i.type = s.type AND i.month = s.month
        JOIN today ON today.borough = areas.borough AND today.type = s.type;

        -- The same homes sold twice show how a ward does compared with its borough, per year. Houses and flats go
        -- their own ways: a ward that beats its borough with houses often doesn't with flats.
        CREATE TABLE resale AS
        SELECT ward, borough, kind, gain / years AS gain
        FROM (SELECT ward, borough, if(type = 'flat', 'flat', 'house') AS kind,
                     ln(price_today / lag(price_today) OVER same_home) AS gain,
                     date_diff('day', lag(date) OVER same_home, date) / 365.25 AS years, lag(new) OVER same_home AS was_new
              FROM sale WINDOW same_home AS (PARTITION BY postcode, house, flat, type ORDER BY date, id))
        WHERE years >= 2 AND NOT was_new;

        -- A few resales say little, so a ward with few of them stays close to its borough. We chose HALFWAY by
        -- predicting one half of all resales from the other half: 50 was more accurate than 25 or 100.
        CREATE TABLE extra_gain AS
        SELECT 'ward' AS level, ward AS area, borough, kind,
               (median(gain) - any_value(typical)) * count(*) / (count(*) + {HALFWAY}) AS gain
        FROM resale JOIN (SELECT borough, kind, median(gain) AS typical FROM resale GROUP BY ALL) USING (borough, kind)
        GROUP BY ALL
        UNION ALL SELECT 'borough', borough, borough, unnest(['house', 'flat']), 0 FROM districts;

        CREATE TABLE result (level VARCHAR, area VARCHAR, metric VARCHAR, value DOUBLE, n INT);
    """)
    # What homes cost now: the middle price of the last three years, per type and per m².
    for level in ("ward", "borough"):
        con.execute(f"""
            INSERT INTO result
            SELECT '{level}', {level}, 'price_' || type, median(price_today), count(*)
            FROM sale WHERE date > (SELECT max(date) - INTERVAL 3 YEAR FROM sale) GROUP BY ALL
            UNION ALL
            SELECT '{level}', {level}, 'price_per_m2', median(price_today / m2), count(*) FROM sized WHERE m2 > 0 GROUP BY ALL
        """)
    # How prices changed: the official index of the borough per type, plus what resales say about the ward.
    for years in catalogue()["search"]["change"]["years"]:
        con.execute(f"""
            INSERT INTO result
            SELECT level, area, 'price_change_' || type || '_{years}', today."index" / past.steady * exp(gain * {years}) - 1, {MIN_SALES}
            FROM extra_gain JOIN today USING (borough) JOIN price_index past USING (borough, type)
            WHERE (type = 'flat') = (kind = 'flat')
              AND past.month = (SELECT max(month) - INTERVAL {years} YEAR FROM price_index)
        """)
    save(con, f"SELECT level, area, metric, round(value, 4) AS value FROM result WHERE n >= {MIN_SALES}",
         TABLES / "area/prices.parquet")

    # How many homes were sold per type, age, number of rooms, price step and size step. From this the app finds the
    # typical price of any kind of home, and how big a home is for any budget.
    ages(con)
    save(con, f"""
        SELECT ward, type, coalesce(likely.age, certificate) AS age, least(greatest(rooms, 2), 8) AS rooms,
               least(floor(price_today / {PRICE_STEP}), {PRICE_MAX // PRICE_STEP})::INT AS price,
               least(m2 // {SIZE_STEP}, {SIZE_MAX // SIZE_STEP})::INT AS size, count(*)::INT AS n
        FROM dated LEFT JOIN likely USING (lsoa, certificate) WHERE rooms IS NOT NULL AND m2 > 0 GROUP BY ALL
    """, TABLES / "sold_homes.parquet")


def ages(con):
    """When each sold home was built.

    The assessor of the energy certificate estimated it. For homes since the war that works well, but nearly half of the
    Victorian homes got "1900-1929". Council tax records are better, but only say how many homes of each age a
    neighbourhood has. Together they tell the most likely age of every old home.
    """
    con.execute(f"""
        -- Homes without an age are new: they come with the certificate of the builder, which doesn't have one.
        CREATE TABLE dated AS
        SELECT *, CASE WHEN built < 1900 THEN 'victorian' WHEN built < 1930 THEN 'edwardian' WHEN built < 1950 THEN '1920s'
                       WHEN built < 1983 THEN '1950s' WHEN built < 2003 THEN '1980s' ELSE 'newer' END AS certificate
        FROM sized;

        CREATE TABLE around AS
        SELECT lsoa, age, num AS homes, num / den AS share
        FROM '{TABLES}/neighbourhood/homes.parquet'
        JOIN (SELECT unnest({list(AGES)}) AS age, unnest({list(AGES.values())}) AS metric) USING (metric)
        WHERE age IN {tuple(OLD)} AND num > 0;

        -- Where nearly all homes have the same age, we see how often assessors get it right.
        CREATE TABLE habit AS
        SELECT age, certificate, count(*) / sum(count(*)) OVER (PARTITION BY age) AS chance
        FROM dated JOIN around USING (lsoa) WHERE share >= 0.8 GROUP BY age, certificate;

        CREATE TABLE likely AS
        SELECT lsoa, certificate, arg_max(age, homes * chance) AS age
        FROM around JOIN habit USING (age) WHERE certificate IN {tuple(OLD)} GROUP BY lsoa, certificate;
    """)
