"""Minutes by public transport between home and every station, in the rush hour.

Uses the r5 routing engine with OpenStreetMap streets, the national rail and Tube timetable and all
bus timetables. We measure the way home in the evening: one trip from a station reaches all homes at
once, which is seven times less work than the morning, when every home starts its own trip.

We do that three times: for the fastest way, for one with at most one change, and for a direct train or bus.

It needs Java 21 and runs for about an hour, so it is not part of the monthly refresh.
"""

import os
import sys
import tempfile
import zipfile
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
from datetime import date, datetime, timedelta
from itertools import repeat
from pathlib import Path

from pipeline.common import ROOT, TABLES, WORK, fetch, fresh, save

STREETS = WORK / "commute/streets.osm.pbf"
TIMETABLE = WORK / "commute/timetable.zip"

OSM = "https://download.geofabrik.de/europe/united-kingdom/england/{county}-latest.osm.pbf"
# Ours and their neighbours, because the nearest station can be across the border.
COUNTIES = ["greater-london", "surrey", "kent", "essex", "hertfordshire", "buckinghamshire", "berkshire",
            "hampshire", "west-sussex", "oxfordshire", "bedfordshire"]

# The first feed has trains, Tube, DLR and trams. We only take buses from the other three.
RAIL = "https://github.com/planarnetwork/gb-transit/releases/latest/download/gtfs-rail-and-tfl.zip"
BUS = "https://data.bus-data.dft.gov.uk/timetable/download/gtfs-file/{region}/"
REGIONS = ["london", "south_east", "east_anglia"]

DAY = date(2027, 1, 19)  # a normal Tuesday. For a newer timetable, choose one in the weeks after today
LEAVE = timedelta(hours=17, minutes=30)
LEAVE_WITHIN = timedelta(hours=1)  # a trip counts with the middle time of all minutes in this hour
MAX_TRIP = timedelta(hours=2)
WALK_KMH = 4.8
# For each way: how many trains and buses one after the other, and how many minutes on foot to the first stop and again
# from the last one, at most. With a long walk to another station, almost everything would be direct.
WAYS = {"minutes": (8, 30), "one_change": (2, 15), "direct": (1, 15)}

THREADS = 6
MEMORY = "9G"


def run(con):
    con.execute("""
        CREATE TABLE box AS
        SELECT min(lon) - .05 AS west, min(lat) - .05 AS south, max(lon) + .05 AS east, max(lat) + .05 AS north FROM areas
    """)
    if not fresh(STREETS, 90):
        streets(con.execute("FROM box").fetchone())
    if not fresh(TIMETABLE, 90):
        timetable(con)
    stations(con)
    travel(con)
    save(con, "FROM station SEMI JOIN minutes ON station.id = minutes.station", TABLES / "stations.parquet")
    # With fewer changes, nobody is faster. Only a rounding could say so.
    save(con, """
        SELECT station, level, area, minutes, if(one_change IS NULL, NULL, greatest(one_change, minutes)) AS one_change,
               if(direct IS NULL, NULL, greatest(direct, one_change, minutes)) AS direct
        FROM (PIVOT minutes ON way IN ('minutes', 'one_change', 'direct') USING any_value(minutes))
    """, TABLES / "commute.parquet")
    return f"{DAY:%B %Y} timetable"


def county_maps() -> list[Path]:
    return [fetch(OSM.format(county=county), f"osm/{county}.osm.pbf", max_age_days=90) for county in COUNTIES]


def streets(box: tuple):
    """One file with all streets and paths in our area, because r5 accepts only one."""
    import osmium

    STREETS.parent.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        parts = list(pool.map(only_streets, county_maps(), repeat(box)))
    # Streets that cross a county border are in two files. Merging removes the copies.
    merged = osmium.MergeInputReader()
    for part in parts:
        merged.add_file(str(part))
    with osmium.SimpleWriter(str(STREETS), overwrite=True) as writer:
        merged.apply(writer)
    for part in parts:
        os.remove(part)


def only_streets(file: Path, box: tuple) -> Path:
    import osmium

    part, box = STREETS.with_name(file.name), osmium.osm.Box(*box)
    ways = osmium.FileProcessor(str(file)).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    with osmium.BackReferenceWriter(str(part), ref_src=str(file), overwrite=True) as writer:
        for way in ways.with_filter(osmium.filter.KeyFilter("highway")):
            if box.contains(way.nodes[0].location):
                writer.add_way(way)
    return part


def timetable(con):
    """The trains and buses of one weekday evening in our area, as one small timetable file."""
    feeds = {"rail": fetch(RAIL, "gtfs/rail_and_tfl.zip", max_age_days=90)}
    for region in REGIONS:
        feeds[region] = fetch(BUS.format(region=region), f"gtfs/bus_{region}.zip", max_age_days=90)

    con.execute("""
        CREATE TABLE stops (stop_id VARCHAR PRIMARY KEY, stop_name VARCHAR, stop_lat DOUBLE, stop_lon DOUBLE);
        CREATE TABLE routes (route_id VARCHAR, route_short_name VARCHAR, route_type INT);
        CREATE TABLE trips (trip_id VARCHAR PRIMARY KEY, route_id VARCHAR);
        CREATE TABLE stop_times (trip_id VARCHAR, arrival_time VARCHAR, departure_time VARCHAR, stop_id VARCHAR,
                                 stop_sequence INT, pickup_type INT, drop_off_type INT);
    """)
    for feed, file in feeds.items():
        before = con.execute("SELECT count(*) FROM trips").fetchone()[0]
        add_feed(con, feed, file)
        trips = con.execute("SELECT count(*) FROM trips").fetchone()[0] - before
        assert trips, f"The {feed} timetable has no trips on {DAY}. Choose another DAY"
        print(f"  {feed}: {trips:,} trips", flush=True)

    TIMETABLE.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder, zipfile.ZipFile(TIMETABLE, "w", zipfile.ZIP_DEFLATED) as zip:
        for name, query in {
            "agency": "SELECT 1 AS agency_id, 'all' AS agency_name, 'https://example.org' AS agency_url, 'Europe/London' AS agency_timezone",
            "calendar_dates": f"SELECT 1 AS service_id, '{DAY:%Y%m%d}' AS date, 1 AS exception_type",
            "stops": "FROM stops SEMI JOIN stop_times USING (stop_id)",
            "routes": "SELECT *, 1 AS agency_id FROM routes SEMI JOIN trips USING (route_id)",
            "trips": "SELECT *, 1 AS service_id FROM trips",
            "stop_times": "FROM stop_times SEMI JOIN trips USING (trip_id) ORDER BY trip_id, stop_sequence",
        }.items():
            con.execute(f"COPY ({query}) TO '{folder}/{name}.txt' (FORMAT csv, HEADER)")
            zip.write(f"{folder}/{name}.txt", f"{name}.txt")


def add_feed(con, feed, file):
    """Add the trips of one timetable file that run on our day, in our hours and in our area."""

    def table(name):
        return f"read_csv('zip://{file}/{name}.txt', all_varchar = true)"

    # Stop and trip ids are the same in every feed, so a bus that is in two of them counts once.
    con.execute(f"""
        INSERT OR IGNORE INTO stops
        SELECT stop_id, stop_name, stop_lat::DOUBLE, stop_lon::DOUBLE FROM {table("stops")}
        JOIN box ON stop_lat::DOUBLE BETWEEN south AND north AND stop_lon::DOUBLE BETWEEN west AND east;

        CREATE OR REPLACE TEMP TABLE running AS
        (SELECT service_id FROM {table("calendar")}
         WHERE {DAY:%A} = '1' AND '{DAY:%Y%m%d}' BETWEEN start_date AND end_date
         EXCEPT SELECT service_id FROM {table("calendar_dates")} WHERE date = '{DAY:%Y%m%d}' AND exception_type = '2')
        UNION SELECT service_id FROM {table("calendar_dates")} WHERE date = '{DAY:%Y%m%d}' AND exception_type = '1';

        CREATE OR REPLACE TEMP TABLE new_trips AS
        SELECT trip_id, '{feed}:' || route_id AS route_id
        FROM {table("trips")} SEMI JOIN running USING (service_id)
        SEMI JOIN (FROM {table("routes")} WHERE '{feed}' = 'rail' OR route_type = '3') USING (route_id)
        ANTI JOIN trips USING (trip_id);

        INSERT INTO stop_times
        SELECT trip_id, arrival_time, departure_time, stop_id, stop_sequence::INT,
               try_cast(pickup_type AS INT), try_cast(drop_off_type AS INT)
        FROM {table("stop_times")} SEMI JOIN new_trips USING (trip_id) SEMI JOIN stops USING (stop_id)
        WHERE departure_time BETWEEN '{LEAVE}' AND '{LEAVE + LEAVE_WITHIN + MAX_TRIP}';

        INSERT INTO trips SELECT trip_id, route_id FROM new_trips
        SEMI JOIN (SELECT trip_id FROM stop_times GROUP BY trip_id HAVING count(*) > 1) USING (trip_id);
        INSERT INTO routes SELECT '{feed}:' || route_id, route_short_name, route_type FROM {table("routes")};
    """)


def stations(con):
    """Every station with trains, Tube, DLR or trams. Neighbours with the same name count as one."""
    rail = fetch(RAIL, "gtfs/rail_and_tfl.zip", max_age_days=90)
    con.execute(rf"""
        CREATE TABLE station AS
        WITH stop AS (FROM read_csv('zip://{rail}/stops.txt', all_varchar = true)),
        served AS (
            SELECT coalesce(parent_station, stop_id) AS id, min(stop_name) AS platform, bool_or(route_type = 1) AS tube
            FROM read_csv('zip://{TIMETABLE}/stop_times.txt') JOIN read_csv('zip://{TIMETABLE}/trips.txt') USING (trip_id)
            JOIN read_csv('zip://{TIMETABLE}/routes.txt') USING (route_id) JOIN stop USING (stop_id)
            WHERE route_type IN (0, 1, 2) GROUP BY 1
        ), named AS (
            SELECT id, stop_lat::DOUBLE AS lat, stop_lon::DOUBLE AS lon, tube,
                   -- "London Liverpool Street" and "Hammersmith (H&C Line) Underground Station". Names in capitals
                   -- are short, like "HIGH BARNET UND", so there we take the name of the platform.
                   trim(regexp_replace(if(stop_name = upper(stop_name), platform, stop_name),
                        '^London (Victoria|Waterloo|Paddington|Euston|Kings? ?Cross|St Pancras|Marylebone|Charing|Cannon|Fenchurch|Liverpool|Blackfriars)|'
                        ' (Underground|DLR|Rail) Station.*| Tram Stop.*|-Underground| \((London|Bakerloo|Central|Berks|.*[Ll]ine)\)', '\1', 'g')) AS name
            FROM stop JOIN served ON stop_id = id
        )
        SELECT min(b.id) AS id, a.name, round(avg(b.lat), 5) AS lat, round(avg(b.lon), 5) AS lon, bool_or(b.tube) AS tube
        FROM named a JOIN named b ON a.name = b.name AND abs(a.lat - b.lat) < 0.006 AND abs(a.lon - b.lon) < 0.01
        GROUP BY a.id, a.name
        QUALIFY row_number() OVER (PARTITION BY min(b.id) ORDER BY a.id) = 1
    """)


def travel(con, ways=WAYS):
    """Minutes from every station to every ward and borough, for each of these ways."""
    java = ROOT / "data/tools/jdk-21/Contents/Home"
    if java.exists():
        os.environ["JAVA_HOME"] = str(java)
    sys.argv = [sys.argv[0], "--max-memory", MEMORY]  # the only way to tell r5py
    import geopandas
    import r5py

    network = r5py.TransportNetwork(STREETS, [TIMETABLE])

    def points(query):
        """Places as points on the nearest street. Those outside our street map are left out."""
        table = con.execute(query).df()
        places = geopandas.points_from_xy(table.lon, table.lat, crs="EPSG:4326")
        frame = geopandas.GeoDataFrame(table[["id"]], geometry=network.snap_to_network(geopandas.GeoSeries(places)))
        return frame[~frame.geometry.is_empty].reset_index(drop=True)

    homes = points("SELECT lsoa AS id, lat, lon FROM areas ORDER BY lsoa")
    starts = points("SELECT id, lat, lon FROM station ORDER BY id")
    print(f"  {len(homes)} neighbourhoods, {len(starts)} stations", flush=True)
    con.execute("CREATE TABLE minutes (station VARCHAR, way VARCHAR, level VARCHAR, area VARCHAR, minutes UTINYINT)")
    jobs = [(station, way) for way in ways for station in range(len(starts))]

    def trips_home(job):
        station, way = job
        rides, walk = WAYS[way]
        trips = r5py.TravelTimeMatrix(  # noqa: F841 (DuckDB reads it by name)
            network, origins=starts.iloc[[station]], destinations=homes, max_public_transport_rides=rides,
            departure=datetime.combine(DAY, datetime.min.time()) + LEAVE, departure_time_window=LEAVE_WITHIN,
            max_time=MAX_TRIP, max_time_walking=timedelta(minutes=walk), speed_walking=WALK_KMH,
        )
        # The fastest way counts with the average of all homes, and those that are too far away as two hours. But many areas
        # have a few homes without a direct train or bus. So there we take the home in the middle: half of them are home by then.
        value = (f"round(sum(coalesce(travel_time, {MAX_TRIP.seconds // 60}) * households) / sum(households))" if way == "minutes"
                 else "min(travel_time) FILTER (so_far * 2 >= homes)")
        # An area counts as reachable if most of its homes are.
        con.cursor().execute(f"""
            INSERT INTO minutes SELECT from_id, '{way}', level, area, {value}
            FROM (SELECT *, sum(households) OVER area AS homes, sum(households) OVER (area ORDER BY travel_time, lsoa) AS so_far
                  FROM trips JOIN member ON to_id = lsoa WINDOW area AS (PARTITION BY level, area))
            GROUP BY from_id, level, area HAVING sum(households) FILTER (travel_time IS NOT NULL) > sum(households) / 2
        """)

    with ThreadPoolExecutor(THREADS) as pool:
        for done, _ in enumerate(pool.map(trips_home, jobs), start=1):
            if done % 100 == 0:
                print(f"  {done} of {len(jobs)}", flush=True)
