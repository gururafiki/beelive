"""Homes for sale in a ward, for your own use on your own computer.

The adverts come from GetMovely, a free service that reads the property portals. It may be asked for a person, but not
copied. So we ask when somebody opens a ward, read at most 200 adverts, give the page at most 100 homes, keep them only in
memory and forget them the next day. A public version of BeeLive needs a source that allows it, see docs/data-sources.md.
"""

import datetime
import functools
import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor

from pipeline.common import TABLES, WORK, db

STREETS = WORK / "streets.parquet"
API = "https://getmovely.co.uk/mcp/api/search_homes_for_sale"
PER_PAGE, PAGES = 20, 10  # adverts per page, and how many pages we read at most
MOST = 100  # homes for the page
NEAR = 50  # metres. The pin of an advert is hardly ever further from its street

# Words in an advert, and what BeeLive calls such a home. The first line that fits counts.
TYPES = {
    r"\b(land|plot|lot|garage|parking|commercial|office|shop)\b": None,  # not a home
    r"semi": "semi",
    r"detached": "detached",
    r"terrace|town ?house|mews": "terraced",
    r"flat|apartment|maisonette|studio|penthouse|duplex|retirement": "flat",
    r"house|bungalow|cottage": "house",  # the advert doesn't say which kind
    r"": "home",
}
SHORT = {"rd": "road", "st": "street", "ave": "avenue", "cl": "close", "gdns": "gardens", "cres": "crescent", "dr": "drive",
         "ln": "lane", "sq": "square", "pl": "place", "ct": "court"}

answers = {}  # of today


class NoAnswer(Exception):
    """Why there are no homes to show, as the end of a sentence that starts with "GetMovely"."""


def homes_for_sale(ward: str, types: tuple = (), bedrooms: int | None = None, low: int | None = None, high: int | None = None) -> dict:
    """The homes in a ward that fit, the newest first. Not `complete` if there can be more of them."""
    today = datetime.date.today()
    for old in [question for question in answers if question[0] != today]:
        answers.pop(old, None)
    question = (today, ward, types, bedrooms, low, high)
    if question not in answers:
        try:
            answers[question] = search(ward, types, bedrooms, low, high)
        except (KeyError, TypeError, AttributeError, json.JSONDecodeError) as change:
            raise NoAnswer("has changed its answers, so BeeLive can’t read them") from change
    return answers[question]


def search(ward: str, types: tuple, bedrooms: int | None, low: int | None, high: int | None) -> dict:
    centre, metres, districts, places = around(ward)
    houses = {"detached", "semi", "terraced"} & set(types)
    wanted = {"near": centre, "within_m": metres, "min_bedrooms": bedrooms, "min_price_gbp": low, "max_price_gbp": high,
              "property_type": None if not types or houses and "flat" in types else "house" if houses else "flat"}
    found, complete = read([{"area": district} | {key: value for key, value in wanted.items() if value} for district in districts])

    homes, lost = [], 0
    for advert in (row for answer in found for row in answer["rows"]):
        words = re.sub(r"^\d+ bed(room)? | for sale$", "", (advert["property_type"] or "home").lower())
        type = next(type for pattern, type in TYPES.items() if re.search(pattern, words))
        fits = not types or type in {*types, "home"} or type == "house" and houses
        if not type or not fits or not advert["advert"]["url"].startswith("https://"):
            continue
        share, has_street = share_inside(advert, places)
        if share <= 0.2:
            continue
        if share < 0.8 and not has_street:
            lost += 1
            continue
        homes.append({
            "price": advert["asking_price_gbp"], "bedrooms": advert["bedrooms"], "type": type, "words": words,
            "m2": advert["floor_area_m2"] if (advert["floor_area_m2"] or 0) >= 15 else None,  # a flat of 7 m² is a mistake
            "address": ", ".join((advert["address"] or "").split("\r\n")), "listed": advert["listed_date"], "url": advert["advert"]["url"],
            "sure": share >= 0.8,
        })
    homes.sort(key=lambda home: home["listed"] or "", reverse=True)
    credits = list(dict.fromkeys(line for answer in found for line in answer["sources"]))
    return {"homes": homes[:MOST], "lost": lost, "complete": complete and len(homes) <= MOST, "url": found[0]["url"], "credits": credits}


def read(searches: list[dict]) -> tuple[list[dict], bool]:
    """The answers to all these searches, page by page, and whether we have read everything."""
    with ThreadPoolExecutor(4) as pool:
        found = list(pool.map(ask, searches))
        more = sorted((page, i) for i, answer in enumerate(found) for page in range(2, (answer["total"] - 1) // PER_PAGE + 2))
        room = max(0, PAGES - len(searches))
        found += pool.map(ask, [searches[i] | {"page": page} for page, i in more[:room]])
    return found, len(more) <= room


def ask(question: dict) -> dict:
    # Not with curl() from common, because that tries again when it is refused, and here a person is waiting.
    command = ["curl", "-sS", "--max-time", "15", "--json", json.dumps(question), "--write-out", "\n%{http_code}", API]
    done = subprocess.run(command, check=False, capture_output=True, text=True)
    body, _, status = done.stdout.rpartition("\n")
    if status != "200":
        print(f"GetMovely: {status} {body[:300]}{done.stderr[:300]}", flush=True)
        # It allows about 90 questions a minute.
        raise NoAnswer("needs a short break. Try again in a minute" if status == "429" else "doesn’t answer right now")
    return json.loads(body)


# ---- Which adverts are in the ward? ----


@functools.cache
def database():
    con = db()
    con.execute(f"""
        CREATE TABLE outlines AS SELECT area AS ward, ST_Transform(ST_GeomFromGeoJSON(shape), 'EPSG:4326', 'EPSG:27700') AS outline
        FROM '{TABLES}/shapes.parquet' WHERE level = 'ward'
    """)
    return con


def around(ward: str) -> tuple[str, int, list[str], dict]:
    """A circle around all homes in a ward: its middle, how far it reaches, its postcode districts, and all places in it.

    A place is a street, a postcode, or "" for any home. For each we know its points: how far they are from the middle,
    and whether they are in the ward.
    """
    con = database().cursor()
    con.execute("""
        CREATE TEMP TABLE home AS SELECT postcode, left(postcode, len(postcode) - 3) AS district, x, y, households
        FROM postcodes, outlines WHERE ward = ? AND households > 0 AND ST_Contains(outline, ST_Point(x, y))
    """, [ward])
    # The best middle is the postcode whose furthest home is the closest.
    middle = con.execute("""
        SELECT a.postcode, a.x, a.y, max(sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2))::INT + 100 AS metres
        FROM home a, home b GROUP BY ALL ORDER BY metres, a.postcode LIMIT 1
    """).fetchone()
    if not middle:
        raise ValueError(f"There is no ward {ward}")
    postcode, x, y, metres = middle
    districts = [district for district, in con.execute("""
        SELECT district FROM home GROUP BY district
        HAVING sum(households) >= 0.01 * (SELECT sum(households) FROM home) ORDER BY sum(households) DESC
    """).fetchall()]
    places = {}
    for name, distance, inside in con.execute(f"""
        SELECT name, list(sqrt((x - $x) ** 2 + (y - $y) ** 2)), list(ST_Contains(outline, ST_Point(x, y)))
        FROM (SELECT street AS name, x, y FROM '{STREETS}'
              UNION ALL SELECT postcode[:-4] || ' ' || postcode[-3:], x, y FROM postcodes
              UNION ALL SELECT '', x, y FROM postcodes WHERE households > 0), outlines
        WHERE ward = $ward AND x BETWEEN $x - $r AND $x + $r AND y BETWEEN $y - $r AND $y + $r GROUP BY name
    """, {"ward": ward, "x": x, "y": y, "r": metres + NEAR}).fetchall():
        places.setdefault(plain(name), []).extend(zip(distance, inside))
    return f"{postcode[:-3]} {postcode[-3:]}", metres, districts, places


def plain(text: str) -> str:
    """The same street in the same words: "St. Mary's Rd" and "St Marys Road"."""
    words = re.sub(r"[^a-z0-9 ]", "", re.sub(r"[-,\s]+", " ", text.lower().replace("&", " and "))).split()
    return " ".join(SHORT.get(word, word) for word in words)


def share_inside(advert: dict, places: dict) -> tuple[float, bool]:
    """How likely is this home in the ward, from 0 to 1? And does the advert say where it is?

    A few adverts have a postcode, most have a street, some have neither. But all have a pin on the map, and we know how
    far that is from the middle of the ward. So a home is on a bit of its street that is just as far away.
    """
    words, metres = plain(f"{advert['address']} {advert.get('postcode') or ''}").split(), advert["filter_figures"]["near_m"]
    said = {" ".join(words[i:j]) for i in range(len(words)) for j in range(i + 1, len(words) + 1)} & places.keys()
    postcodes = [inside for name in said if re.fullmatch(r"[a-z]+\d+[a-z]? \d[a-z]{2}", name) for _, inside in places[name]]
    streets, homes = ([inside for name in names for distance, inside in places.get(name, []) if abs(distance - metres) <= NEAR] for names in (said, [""]))
    here = postcodes or streets or homes
    return sum(here) / len(here) if here else 0, bool(postcodes or streets)
