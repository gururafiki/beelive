"""Checks on the real data. If one fails, the new data must not go live."""

import json
import re
from collections import Counter
from functools import cache
from itertools import pairwise
from statistics import correlation, median

import pytest

from pipeline.build import numbers
from pipeline.common import DIST, config
from pipeline.sources.prices import AGES
from pipeline.sources.streets import one_way_in

LEVELS = {"wards": 1194, "boroughs": 62}
HOUSES = {"detached", "semi", "terraced"}


@cache
def load(name: str) -> dict | list:
    return json.loads((DIST / name).read_text())


CATALOGUE = load("metrics.json")
METRICS = CATALOGUE["metrics"]
ROOMS = {int(bedrooms): rooms for bedrooms, rooms in CATALOGUE["search"]["bedrooms"]["rooms"].items()}
DATA = {level: load(f"{level}.json") for level in LEVELS}
LONDON = {name for name, id in zip(DATA["boroughs"]["name"], DATA["boroughs"]["id"]) if id.startswith("E09")}


def find(area: str) -> tuple[str, int]:
    """The level and position of a borough ("Merton") or a ward ("Hillside, Merton")."""
    name, _, borough = area.partition(", ")
    level = "wards" if borough else "boroughs"
    matches = [i for i, (n, b) in enumerate(zip(DATA[level]["name"], DATA[level]["borough"])) if n == name and borough in ("", b)]
    assert len(matches) == 1, f"{len(matches)} areas are called {area}"
    return level, matches[0]


def value(metric: str, area: str) -> float:
    level, i = find(area)
    return DATA[level]["values"][metric][i]


def minutes(area: str, station: str, way: str | None = None) -> int:
    level, i = find(area)
    [id] = [s["id"] for s in load("stations.json") if s["name"] == station]
    ways = load(f"commute/{id}.json")
    return (ways[way] if way else ways)[level][i]


def sold(types: set, min_rooms: int = 0, min_m2: int = 0) -> dict[str, list[Counter]]:
    """How many such homes were sold per price step, for every ward and borough."""
    homes, result = load("sold_homes.json"), {level: [Counter() for _ in range(count)] for level, count in LEVELS.items()}
    types = {homes["types"].index(type) for type in types}
    borough_of = [DATA["boroughs"]["name"].index(name) for name in DATA["wards"]["borough"]]
    for ward, type, rooms, step, size, n in zip(*(homes[key] for key in ("ward", "type", "rooms", "price", "size", "n"))):
        if type in types and rooms >= min_rooms and size * homes["size_step"] >= min_m2:
            result["wards"][ward][step] += n
            result["boroughs"][borough_of[ward]][step] += n
    return result


def typical_price(steps: Counter) -> float:
    """Half of the homes cost less, half cost more. The app works it out the same way."""
    half, cheaper = steps.total() / 2, 0
    if steps.total() >= 20:
        for step in sorted(steps):
            cheaper += steps[step]
            if cheaper >= half:
                return (step + 1 - (cheaper - half) / steps[step]) * load("sold_homes.json")["price_step"]
    return float("inf")


@pytest.mark.parametrize("level, count", LEVELS.items())
def test_every_area_is_there_once(level, count):
    ids = DATA[level]["id"]
    assert len(ids) == len(set(ids)) == count
    assert {f["properties"]["id"] for f in load(f"{level}.geojson")["features"]} == set(ids)
    assert set(DATA[level]["borough"]) == set(config()["districts"].values())
    assert 12_000_000 < sum(DATA[level]["residents"]) < 13_500_000


def test_every_ward_has_a_postcode_district():
    """The one that most of its homes are in. Property portals search by it."""
    districts = DATA["wards"]["district"]
    assert len(districts) == LEVELS["wards"] and all(re.fullmatch(r"[A-Z]{1,2}\d[A-Z\d]?", district) for district in districts)
    for ward, district in (("Chapel End, Waltham Forest", "E17"), ("Fairfield, Croydon", "CR0"), ("St Peters, St Albans", "AL1")):
        assert districts[find(ward)[1]] == district


@pytest.mark.parametrize("level", LEVELS)
def test_pins_are_inside_their_area(level):
    shapes = {feature["properties"]["id"]: feature["geometry"] for feature in load(f"{level}.geojson")["features"]}
    for id, (x, y) in zip(DATA[level]["id"], DATA[level]["centre"], strict=True):
        parts = shapes[id]["coordinates"] if shapes[id]["type"] == "MultiPolygon" else [shapes[id]["coordinates"]]
        # A line from the point to the east crosses the outline an odd number of times.
        edges = [edge for part in parts for ring in part for edge in pairwise(ring)]
        assert sum((a[1] > y) != (b[1] > y) and x < a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]) for a, b in edges) % 2, id


def test_catalogue_is_complete():
    known = {"group", "source", "name", "about", "unit", "word", "good", "at_least", "up_to", "few", "many", "none", "years", "bedrooms",
             "only", "more", "filter", "gaps", "rooms", "average"}
    for name, metric in METRICS.items():
        assert metric["group"] in CATALOGUE["groups"], name
        assert ("word" in metric) == (metric["unit"] in ("number", "better_than")), name
    for name, metric in (METRICS | CATALOGUE["search"]).items():
        assert metric.keys() <= known, f"{name}: put quotes around a text with a comma"
        assert metric["source"] in CATALOGUE["sources"], name
        assert metric.get("good") in (None, "high", "low"), name
    for name, source in CATALOGUE["sources"].items():
        assert set(source["licences"]) <= CATALOGUE["licences"].keys(), name
        assert source["credit"] and source["url"] and source["date"], name


def test_sections_say_what_is_inside():
    """A closed section and the link "More" both name what is behind them, so no filter disappears without a trace."""
    for name, group in CATALOGUE["groups"].items():
        filters = [metric for metric in METRICS.values() if metric["group"] == name and metric.get("filter", True)]
        assert bool(filters) == ("about" in group), name
        assert any(metric.get("more") for metric in filters) == ("more" in group), name


RANGES = {
    "homes": (0, 100),
    "percent": (0, 100),
    "better_than": (0, 100),
    "change": (-60, 150),
    "per_1000": (0, 10_000),  # the West End has far more visitors than residents
    "points": (0, 90),
    "score": (0, 100),
    "energy": (40, 90),
    "number": (50, 10_000),
    "pounds": (20_000, 8_000_000),
    "pounds_per_m2": (2_000, 30_000),
    "pounds_per_year": (900, 3_500),
    "pounds_per_month": (700, 8_000),
    "extra": (0, 700),
    "rise": (-5, 40),
}


@pytest.mark.parametrize("level", LEVELS)
@pytest.mark.parametrize("name, metric", numbers().items())
def test_values_are_complete_and_sensible(name, metric, level):
    values = DATA[level]["values"][name]
    known = [v for v in values if v is not None]
    assert len(values) == LEVELS[level]
    if metric.get("only") == "London":
        assert [v is not None for v in values] == [borough in LONDON for borough in DATA[level]["borough"]]
    else:
        allowed = 0.06 * len(values) if metric.get("gaps") else 0
        assert len(values) - len(known) <= allowed, f"{len(values) - len(known)} areas have no data"
    assert len(set(known)) > 1, "every area has the same value"
    low, high = RANGES[metric["unit"]]
    assert low <= min(known) and max(known) <= high


def test_fewer_homes_have_more_nearby():
    """Homes with at least 2 schools nearby are part of the homes with at least 1."""
    for name, metric in METRICS.items():
        for fewer, more in pairwise(metric.get("at_least", [])):
            for level in LEVELS:
                values = DATA[level]["values"]
                assert all(a >= b for a, b in zip(values[f"{name}_{fewer}"], values[f"{name}_{more}"])), name


# Our neighbourhoods, added up, must give the totals that the census itself publishes per borough.
# Tiny differences are normal: the census changes small counts a little to protect people's privacy.
@pytest.mark.parametrize("borough, owned, social, private", [
    ("Kingston upon Thames", 60.85, 11.04, 27.29),
    ("St Albans", 70.95, 12.18, 16.28),
    ("Tower Hamlets", 23.13, 35.87, 38.16),
    ("City of London", 36.51, 14.86, 48.29),
    ("Buckinghamshire", 70.00, 12.95, 15.72),
])
def test_housing_matches_published_census(borough, owned, social, private):
    assert value("owned", borough) == pytest.approx(owned, abs=0.15)
    assert value("social_rent", borough) == pytest.approx(social, abs=0.15)
    assert value("private_rent", borough) == pytest.approx(private, abs=0.15)


# People with a degree in 2011, as published per borough. We have the share of 2021, and how much it went up since.
@pytest.mark.parametrize("borough, share", [
    ("Waltham Forest", 29.99), ("Kingston upon Thames", 41.44), ("Tower Hamlets", 41.03), ("Harlow", 17.63), ("Guildford", 39.52),
])
def test_rise_since_the_census_of_2011(borough, share):
    assert value("degree", borough) - value("more_degrees", borough) == pytest.approx(share, abs=0.15)


# Worked out separately, before this pipeline existed: Kingston houses with 5+ rooms on their energy certificate.
# The pipeline has a few more, because it estimates the rooms of new homes.
@pytest.mark.parametrize("ward, share, sales", [
    ("Hook & Chessington North", 97, 212),
    ("King George's & Sunray", 96, 155),
    ("Tolworth", 76, 343),
    ("Kingston Gate", 13, 319),
    ("Coombe Hill", 10, 209),
])
def test_share_of_homes_within_budget(ward, share, sales):
    homes = sold(HOUSES, min_rooms=5)["wards"][find(f"{ward}, Kingston upon Thames")[1]]
    assert sales <= homes.total() <= 1.12 * sales
    assert 100 * sum(n for step, n in homes.items() if step * 25_000 < 800_000) / homes.total() == pytest.approx(share, abs=3)


@pytest.mark.parametrize("type, bedrooms, share", [
    ("detached", 3, 90.0), ("detached", 4, 62.7), ("semi", 3, 84.7), ("semi", 4, 31.8),
    ("terraced", 3, 75.0), ("terraced", 4, 23.0), ("flat", 2, 61.4), ("flat", 3, 15.5),
])
def test_bedrooms_match_the_census(type, bedrooms, share):
    """We estimate bedrooms from rooms. The census knows them for all homes, we only for sold ones, so this is rough."""
    enough, every = (sum(homes.total() for homes in sold({type}, rooms)["boroughs"]) for rooms in (ROOMS[bedrooms], 0))
    assert 100 * enough / every == pytest.approx(share, abs=10)


@pytest.mark.parametrize("types, survey", [({"flat"}, 67), (HOUSES, 111)])
def test_sizes_match_the_housing_survey(types, survey):
    """The English Housing Survey 2018 measured homes that belong to the people in them. Sold homes should be about as big."""
    homes = load("sold_homes.json")
    sizes = [((size + 0.5) * homes["size_step"], n) for type, size, n in zip(homes["type"], homes["size"], homes["n"]) if homes["types"][type] in types]
    assert sum(m2 * n for m2, n in sizes) / sum(n for _, n in sizes) == pytest.approx(survey, rel=0.1)


@pytest.mark.parametrize("topic, whole", CATALOGUE["wholes"].items())
def test_all_parts_make_a_whole(topic, whole):
    """Everybody and every home is in exactly one part, here and in all areas together. Only the building periods have rounded counts."""
    room = 5 if topic == "periods" else 0.5
    for areas in (DATA["wards"], DATA["boroughs"]):
        assert all(sum(shares) == pytest.approx(100, abs=room) for shares in zip(*(areas["values"][part] for part in whole["parts"])))
    assert sum(METRICS[part]["average"] for part in whole["parts"]) == pytest.approx(100, abs=0.5)
    assert {METRICS[part]["group"] for part in whole["parts"]} == {whole["group"]}


def test_every_home_has_one_age():
    """The building periods add up to all homes. Not exactly, because the source rounds its counts and hides the smallest."""
    boroughs = DATA["boroughs"]["values"]
    assert all(sum(shares) == pytest.approx(100, abs=1) for shares in zip(*(boroughs[metric] for metric in AGES.values())))
    assert boroughs["period_homes"] == pytest.approx([a + b for a, b in zip(boroughs["built_before_1900"], boroughs["built_1900_1918"])], abs=0.11)


@pytest.mark.parametrize("age, metric", AGES.items())
def test_age_of_sold_homes_matches_council_tax_records(age, metric):
    """Wards with many Edwardian homes must also sell many of them, and the same for every other age."""
    homes, wards = load("sold_homes.json"), [Counter() for _ in range(LEVELS["wards"])]
    for ward, code, n in zip(homes["ward"], homes["age"], homes["n"]):
        wards[ward][homes["ages"][code]] += n
    assert correlation([ages[age] / ages.total() for ages in wards], DATA["wards"]["values"][metric]) > 0.85


def test_ages_and_listed_buildings_fit_well_known_places():
    assert value("built_before_1900", "Harringay, Haringey") > 60  # the Harringay Ladder, from the 1880s and 1890s
    assert value("built_1900_1918", "Southfields, Wandsworth") > 40  # the Southfields Grid, from about 1905
    assert value("built_1919_1939", "Rayners Lane, Harrow") > 90  # Metroland
    assert value("built_1945_1982", "Harlow") > 60  # a new town from the 1950s
    # Georgian squares have many listed buildings, late Victorian terraces hardly any.
    assert value("listed_buildings_50", "Barnsbury, Islington") > 90 and value("listed_buildings_20", "Forest Gate North, Newham") == 0


def test_bigger_homes_cost_more():
    for borough, *prices in zip(DATA["boroughs"]["name"], *(map(typical_price, sold(HOUSES, min_m2=m2)["boroughs"]) for m2 in (0, 100, 150))):
        assert prices[0] < prices[1] < prices[2] or prices[1] == prices[2] == float("inf"), borough


@pytest.mark.parametrize("type", ["detached", "semi", "terraced", "flat"])
def test_typical_price_fits_the_newest_sales(type):
    """The typical price uses older sales in today's prices, because we know their size. It must agree with new sales."""
    newest = DATA["boroughs"]["values"][f"price_{type}"]
    difference = [typical_price(homes) / new - 1 for homes, new in zip(sold({type})["boroughs"], newest) if new]
    assert median(difference) == pytest.approx(0, abs=0.04)


def test_houses_and_flats_have_their_own_trend():
    semis, flats = (DATA["boroughs"]["values"][f"price_change_{type}_10"] for type in ("semi", "flat"))
    assert median(semis) > median(flats) + 5


def test_prices_follow_the_official_index():
    """Middle prices are lower than the averages the index publishes, but the order of boroughs is the same."""
    assert value("price_semi", "Kingston upon Thames") == pytest.approx(780_000, rel=0.1)
    assert value("price_detached", "Elmbridge") > value("price_detached", "Dartford")
    assert value("price_flat", "Kensington and Chelsea") > 2 * value("price_flat", "Harlow")


def test_every_ward_pays_the_council_tax_of_its_borough():
    tax = dict(zip(DATA["boroughs"]["name"], DATA["boroughs"]["values"]["council_tax"]))
    assert DATA["wards"]["values"]["council_tax"] == [tax[borough] for borough in DATA["wards"]["borough"]]
    assert sorted(tax, key=tax.get)[:2] == ["Wandsworth", "Westminster"]  # known for the lowest council tax in England


def test_rents_make_sense():
    rents = zip(*(DATA["boroughs"]["values"][f"rent_{bedrooms}"] for bedrooms in (1, 2, 3, 4)))
    assert all(one < two < three < four for one, two, three, four in rents if one)
    assert value("rent_2", "Kensington and Chelsea") > 2 * value("rent_2", "Harlow")


def test_ofsted_grades_are_translated():
    """Ofsted has used three systems in a few years. In London about 1 in 5 primary and 1 in 3 secondary schools are outstanding."""
    for phase, low, high in (("primary", 10, 30), ("secondary", 20, 45)):
        grades = [s["ofsted"] for s in load("schools.json") if s["phase"] == phase and s["ofsted"]]
        assert low < 100 * grades.count(4) / len(grades) < high


def test_schools_by_name_fit_the_numbers():
    """No outstanding school is near more homes of a ward than "near an outstanding school" says, and nearly every ward has schools."""
    wards, schools = DATA["wards"], load("schools.json")
    for phase in ("primary", "secondary"):
        best = Counter()
        for school in schools:
            assert all(10 <= share <= 100 for share in school["near"].values())
            if school["phase"] == phase and school["ofsted"] == 4 and not school["selective"]:
                best |= Counter(school["near"])
        assert all(share <= wards["values"][f"outstanding_{phase}_1"][int(ward)] + 1 for ward, share in best.items())
        assert len({ward for school in schools if school["phase"] == phase for ward in school["near"]}) > 0.95 * len(wards["id"])


def test_schools_and_crime_make_sense():
    tiffin = [s for s in load("schools.json") if s["name"] == "The Tiffin Girls' School"]
    assert len(tiffin) == 1 and tiffin[0]["selective"] and tiffin[0]["result"] > 75
    assert value("secondary_results", "Richmond upon Thames") > value("secondary_results", "Harlow") + 5
    assert value("crime", "Westminster") > 3 * value("crime", "Elmbridge")


# Minutes from station to station by train or Tube. The first twelve were worked out separately before this
# pipeline existed, the others are published by train companies and route planners.
@pytest.mark.parametrize("ward, station, by_train", [
    ("Hillside, Merton", "Sloane Square", 27),
    ("Hillside, Merton", "Liverpool Street", 36),
    ("Hoe Street, Waltham Forest", "Sloane Square", 30),
    ("Hoe Street, Waltham Forest", "Liverpool Street", 23),
    ("St Mark's & Seething Wells, Kingston upon Thames", "Sloane Square", 43),
    ("St Mark's & Seething Wells, Kingston upon Thames", "Liverpool Street", 43),
    ("Mount Hermon, Woking", "Sloane Square", 50),
    ("Mount Hermon, Woking", "Liverpool Street", 50),
    ("St Peters, St Albans", "Sloane Square", 50),
    ("St Peters, St Albans", "Liverpool Street", 33),
    ("Town, Epsom and Ewell", "Sloane Square", 53),
    ("Town, Epsom and Ewell", "Liverpool Street", 67),
    ("Fairfield, Croydon", "Victoria", 18),
    ("St Alban's, Havering", "Liverpool Street", 25),
    ("Sevenoaks Town and St John's, Sevenoaks", "London Bridge", 32),
    ("St Margarets & North Twickenham, Richmond upon Thames", "Waterloo", 31),
    ("Bromley Town, Bromley", "Victoria", 23),
    ("High Barnet, Barnet", "Monument", 38),
    ("Uxbridge, Hillingdon", "Kings Cross", 47),
    ("Loughton Forest, Epping Forest", "Holborn", 36),
])
def test_commute_matches_known_journeys(ward, station, by_train):
    """From home it takes longer than from the station, because of the walk and the wait, but not much."""
    assert by_train <= minutes(ward, station) <= by_train + 25


@pytest.mark.parametrize("station, direct, with_changes", [
    ("Kings Cross", ["High Street, Waltham Forest", "Cockfosters, Enfield", "Brixton Windrush, Lambeth", "Greenwich Park, Greenwich"],
     ["Canary Wharf, Tower Hamlets", "Ealing Broadway, Ealing", "Ilford Town, Redbridge", "Chingford Green, Waltham Forest"]),
    ("Canary Wharf", ["Stratford, Newham", "Ealing Broadway, Ealing", "Lewisham Central, Lewisham"], ["Wembley Central, Brent", "Chingford Green, Waltham Forest"]),
])
def test_which_ways_are_direct(station, direct, with_changes):
    assert [minutes(ward, station, "direct") is not None for ward in direct + with_changes] == [True] * len(direct) + [False] * len(with_changes)
    assert all(minutes(ward, station, "direct") <= minutes(ward, station) + 20 for ward in direct)


def test_nobody_is_faster_with_fewer_changes():
    for station in load("stations.json"):
        way = load(f"commute/{station['id']}.json")
        for level in ("wards", "boroughs"):
            for fastest, one_change, direct in zip(way[level], way["one_change"][level], way["direct"][level], strict=True):
                assert direct is None or direct >= one_change >= fastest
                assert one_change is None or one_change >= fastest


def test_every_big_station_is_there_once():
    names = [station["name"] for station in load("stations.json")]
    assert len(names) == len(set(names)) > 880
    assert {"Baker Street", "Bank", "Battersea Power Station", "Canary Wharf", "Clapham Junction", "Embankment", "Euston",
            "Heathrow Terminal 5", "High Barnet", "Kings Cross", "London Bridge", "Oxford Circus", "Paddington",
            "Stratford", "Waterloo", "Wembley Park", "West Croydon", "Wimbledon"} <= set(names)


def test_noise_makes_sense():
    """Defra counted the people in and around London with 55 decibels or more from trains: 6.0%."""
    homes, loud = DATA["boroughs"]["households"], DATA["boroughs"]["values"]["rail_noise"]
    london = [i for i, name in enumerate(DATA["boroughs"]["name"]) if name in LONDON]
    assert sum(loud[i] * homes[i] for i in london) / sum(homes[i] for i in london) == pytest.approx(6, rel=0.25)
    assert value("plane_noise", "Hounslow") > 40
    assert value("plane_noise", "Barnet") == value("plane_noise", "Bromley") == 0
    # "Quiet" comes from another source, but where trains or planes are loud it can't be quiet. Only near Gatwick the two
    # differ, because "quiet" is from 2021, when few planes flew. So for planes we look at the middle ward.
    wards = DATA["wards"]["values"]
    assert all(quiet <= 110 - rail for quiet, rail in zip(wards["quiet"], wards["rail_noise"]))
    assert median(quiet for quiet, plane in zip(wards["quiet"], wards["plane_noise"]) if plane > 90) < 5
    assert value("quiet", "Cranford, Hounslow") < 5 and value("quiet", "Ash and New Ash Green, Sevenoaks") > 80


# The Environment Agency publishes these shares per borough. Ours are added up from postcodes, so they differ a little.
@pytest.mark.parametrize("borough, share", [
    ("Runnymede", 18.1), ("Windsor and Maidenhead", 8.9), ("Spelthorne", 6.9), ("Kingston upon Thames", 4.9), ("Lewisham", 2.9), ("Camden", 0),
])
def test_river_floods_match_the_official_shares(borough, share):
    assert value("flood_rivers", borough) == pytest.approx(share, abs=1)


def test_floods_make_sense():
    assert value("flood_rivers", "Egham Hythe, Runnymede") > 50  # between the Thames and its old gravel pits
    assert value("flood_rivers", "Hampstead Town, Camden") == 0  # on a hill
    assert value("flood_rain", "Thurrock") > 4 * value("flood_rain", "Tandridge")


def test_changing_places_make_sense():
    assert value("built_since_2021", "Nine Elms, Wandsworth") > 40 and value("built_since_2021", "Ebbsfleet, Dartford") > 40
    assert value("planned_homes", "Southall West, Ealing") > 200  # on the old gasworks
    assert value("planned_homes", "Old Kent Road, Southwark") > 50 and value("planned_homes", "Bromley") < 5
    assert value("growth_area", "College Park & Old Oak, Hammersmith and Fulham") > 95 and value("growth_area", "Biggin Hill, Bromley") == 0


def test_a_close_has_only_one_way_in():
    streets = [
        (0, 1), (1, 2), (2, 3), (3, 0),  # a block that you can walk around
        (2, 4),                          # a close
        (3, 5), (5, 6), (6, 7), (7, 5),  # an estate behind a single entrance
        (1, 8), (1, 8),                  # two streets to the same corner: you can leave by the other one
        (9, 10),                         # only connected by a private road
    ]
    neighbours = [[b if a == here else a for a, b in streets if here in (a, b)] for here in range(11)]
    assert [here for here, inside in enumerate(one_way_in(neighbours, start=0)) if inside] == [4, 5, 6, 7, 9, 10]


def test_places_nearby_make_sense():
    assert value("closes", "Goldsworth Park, Woking") > 80  # an estate from the 1970s
    assert value("closes", "Valentines, Redbridge") < 5  # long Edwardian streets
    assert value("tube", "Westminster") > 95 and value("tube", "Bexley") == value("tube", "Kingston upon Thames") == 0
    assert value("woods", "Tandridge") > 60 and value("woods", "Hammersmith and Fulham") < 5
    assert value("water", "Tower Hamlets") > 60 and value("water", "Epsom and Ewell") < 5
    assert value("homes_nearby", "Kensington and Chelsea") > 3 * value("homes_nearby", "Sevenoaks")


def test_example_search_gives_a_sensible_shortlist():
    """The example search from docs/architecture.md. The same one is behind the link "Try an example" in the preview."""
    wards, values = DATA["wards"], DATA["wards"]["values"]
    homes, average = sold(HOUSES, ROOMS[3])["wards"], median(values["primary_results"])
    fits = [
        f"{wards['name'][i]}, {wards['borough'][i]}" for i in range(LEVELS["wards"])
        if typical_price(homes[i]) <= 700_000 and values["price_change_semi_5"][i] >= 0
        and min(values[name][i] for name in ("outstanding_primary_1", "quiet", "park")) >= 50  # most homes
        and values["primary_results"][i] >= average
    ]
    close = [area for area in fits if (minutes(area, "Kings Cross") or 999) <= 45]
    print(len(fits), len(close), close)
    assert 5 <= len(close) <= 50
    assert len({area.split(", ")[1] for area in close}) >= 3
