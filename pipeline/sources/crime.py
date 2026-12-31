"""Crimes per 1,000 residents in the last 12 months, and whether there are more or fewer than two years ago (police.uk).

The transport police don't publish here, so crimes on trains and in stations are missing.
"""

from datetime import datetime

from pipeline.common import TABLES, OnlineZip, save

ARCHIVE = "https://data.police.uk/data/archive/latest.zip"  # the last three years of all forces, 1.7 GB
FORCES = ["city-of-london", "essex", "hertfordshire", "kent", "metropolitan", "surrey", "thames-valley"]

METRICS = {
    "burglary": ["Burglary"],
    "violence": ["Violence and sexual offences"],
    "street_theft": ["Robbery", "Theft from the person"],
    "vehicle_crime": ["Vehicle crime"],
    "antisocial": ["Anti-social behaviour"],
}


def run(con):
    archive = OnlineZip(ARCHIVE)
    months = sorted({name.split("/")[0] for name in archive.members})
    now, before = months[-12:], months[-36:-24]
    files = [f"{month}/{month}-{force}-street.csv" for month in before + now for force in FORCES]
    missing = [file for file in files if file not in archive.members]
    assert not missing, f"police.uk has no {missing}"

    con.execute("CREATE TABLE crime (lsoa VARCHAR, month VARCHAR, kind VARCHAR, n INT)")
    archive.read_csv(con, files, "crime", lambda csv: f"""
        SELECT "LSOA code", Month, "Crime type", count(*) FROM {csv} SEMI JOIN areas ON "LSOA code" = lsoa GROUP BY ALL
    """)
    con.execute(f"CREATE VIEW latest AS FROM crime WHERE month >= '{now[0]}'")
    # Police count anti-social behaviour separately from crime, and so do we.
    parts = ["SELECT lsoa, 'crime' AS metric, n FROM latest WHERE kind <> 'Anti-social behaviour'"]
    parts += [f"SELECT lsoa, '{metric}', n FROM latest WHERE kind IN {(*kinds, '')}" for metric, kinds in METRICS.items()]
    save(con, f"""
        SELECT lsoa, metric, coalesce(sum(n), 0)::INT AS num, any_value(residents) AS den
        FROM areas CROSS JOIN (SELECT unnest({["crime", *METRICS]}) AS metric)
        LEFT JOIN ({" UNION ALL ".join(parts)}) USING (lsoa, metric)
        GROUP BY ALL
        UNION ALL
        SELECT lsoa, 'crime_change', sum(if(month >= '{now[0]}', n, -n))::INT, sum(if(month < '{now[0]}', n, 0))::INT
        FROM crime WHERE kind <> 'Anti-social behaviour' GROUP BY lsoa
    """, TABLES / "neighbourhood/crime.parquet")
    first, last = (datetime.strptime(month, "%Y-%m") for month in (now[0], now[-1]))
    return f"{first:%B %Y} to {last:%B %Y}"
