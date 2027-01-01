"""Homes for sale, tested with made-up adverts. Nothing here asks GetMovely."""

import datetime
import json
import threading
import urllib.error
import urllib.request
from functools import partial
from types import SimpleNamespace

import pytest

from pipeline import cli, listings
from pipeline.listings import NoAnswer, around, homes_for_sale, plain, share_inside

MIDDLE = "E17 4LH"
# Elm Road is in the ward. Half of Long Lane is, 300 metres from the middle, and another bit of it 800 metres away is not.
PLACES = {
    "elm road": [(100, True), (120, True)],
    "long lane": [(300, True), (310, False), (800, False)],
    "far road": [(700, False)],
    "e17 4aa": [(90, True)],
    "e17 4zz": [(900, False)],
    "": [(100, True), (300, True), (310, False), (700, False)],  # any home
}


def advert(address="Elm Road, London, E17", metres=110, **more) -> dict:
    return {"address": address, "filter_figures": {"near_m": metres}, "asking_price_gbp": 500_000, "bedrooms": 3,
            "property_type": "3 bedroom terraced house for sale", "floor_area_m2": 90, "listed_date": "2026-12-01",
            "advert": {"url": "https://example.org/1"}, **more}


@pytest.fixture
def getmovely(monkeypatch):
    """A GetMovely with the adverts that a test puts into it, and a list of the questions it was asked."""
    adverts, questions = [], []

    def ask(question):
        questions.append(question)
        page, mine = question.get("page", 1), [row for row in adverts if row.get("district", "E17") == question["area"]]
        return {"total": len(mine), "rows": mine[20 * (page - 1) : 20 * page], "url": "https://getmovely.co.uk/", "sources": ["Public adverts"]}

    monkeypatch.setattr(listings, "ask", ask)
    monkeypatch.setattr(listings, "around", lambda ward: (MIDDLE, 900, ["E17", "E4"], PLACES))
    monkeypatch.setattr(listings, "answers", {})
    return adverts, questions


@pytest.mark.parametrize("address, metres, share, known", [
    ("12 Elm Rd., London, E17", 110, 1, True),
    ("Long Lane, London, E17", 305, 0.5, True),  # this bit of the street is in two wards
    ("Long Lane, London, E17", 800, 0, True),  # and this one is outside
    ("Far Road, London, E17", 700, 0, True),
    ("Long Lane\r\nLondon\r\nE17 4AA", 305, 1, True),  # a postcode says more than a street
    ("London, E17", 100, 1, False),  # no street, but at this distance there are only homes in the ward
    ("London, E17", 305, 0.5, False),
    ("Elm Road, London, E17", 500, 0, False),  # another Elm Road: ours is not that far away
])
def test_where_a_home_is(address, metres, share, known):
    assert share_inside(advert(address, metres), PLACES) == (share, known)


def test_streets_are_found_however_they_are_written():
    assert plain("St. Mary's Rd") == plain("St Marys Road") and plain("Smith-Jones Ave & Co") == "smith jones avenue and co"


def test_the_list_of_a_ward(getmovely):
    adverts, questions = getmovely
    adverts += [
        advert(listed_date="2026-12-01"),
        advert(listed_date="2026-12-20", property_type="Flat", floor_area_m2=7),
        advert(listed_date=None, property_type="3 bedroom house for sale"),
        advert(listed_date="2026-12-10", address="Long Lane, London, E17", metres=305),
        advert(address="Far Road", metres=700),
        advert(address="London", metres=305),
        advert(address=None, metres=305, property_type=None),
        advert(property_type="Land for sale"),
        advert(advert={"url": "javascript:alert(1)"}),
    ]
    answer = homes_for_sale("ward", (), 3, None, 700_000)
    assert [(home["listed"], home["type"], home["m2"], home["sure"]) for home in answer["homes"]] == [
        ("2026-12-20", "flat", None, True), ("2026-12-10", "terraced", 90, False), ("2026-12-01", "terraced", 90, True), (None, "house", 90, True)]
    assert answer["homes"][2]["words"] == "terraced house"
    assert answer["lost"] == 2 and answer["complete"]
    assert questions == [{"area": district, "near": MIDDLE, "within_m": 900, "min_bedrooms": 3, "max_price_gbp": 700_000} for district in ("E17", "E4")]


@pytest.mark.parametrize("types, question, shown", [
    ((), None, ["terraced", "semi", "detached", "flat", "house", "home"]),
    (("terraced", "semi"), "house", ["terraced", "semi", "house", "home"]),
    (("flat",), "flat", ["flat", "home"]),
    (("flat", "detached"), None, ["detached", "flat", "house", "home"]),
])
def test_types(getmovely, types, question, shown):
    """If an advert only says "house" or "property", it could be what the user wants."""
    adverts, questions = getmovely
    adverts += [advert(property_type=f"3 bedroom {words} for sale") for words in (
        "end of terrace house", "semi-detached bungalow", "link detached house", "ground floor maisonette", "house", "character property")]
    assert [home["type"] for home in homes_for_sale("ward", types)["homes"]] == shown
    assert {asked.get("property_type") for asked in questions} == {question}


@pytest.mark.parametrize("adverts_each, pages, homes, complete", [(50, 6, 100, True), (51, 6, 100, False), (150, 10, 100, False)])
def test_we_never_copy_everything(getmovely, adverts_each, pages, homes, complete):
    """We read at most 10 pages with 200 adverts, and give the page at most 100 homes. If there are more, we say so."""
    adverts, questions = getmovely
    adverts += [advert(district=district) for district in ("E17", "E4") for _ in range(adverts_each)]
    answer = homes_for_sale("ward")
    assert (len(questions), len(answer["homes"]), answer["complete"]) == (pages, homes, complete)
    assert sorted((asked["area"], asked.get("page", 1)) for asked in questions) == [(district, page) for district in ("E17", "E4") for page in range(1, pages // 2 + 1)]


@pytest.mark.parametrize("answer, status, problem", [
    ("", 429, "short break"), ("", 503, "right now"), ("", "000", "right now"),  # 000: no internet
    ("<html>", 200, "has changed"), ('{"total": 1, "rows": [{}]}', 200, "has changed"),
])
def test_when_getmovely_has_no_answer(monkeypatch, answer, status, problem):
    monkeypatch.setattr(listings, "around", lambda ward: (MIDDLE, 900, ["E17"], PLACES))
    monkeypatch.setattr(listings, "answers", {})
    monkeypatch.setattr(listings.subprocess, "run", lambda *_, **__: SimpleNamespace(stdout=f"{answer}\n{status}", stderr=""))
    with pytest.raises(NoAnswer, match=problem):
        homes_for_sale("ward")
    assert not listings.answers  # so the next question asks again


def test_an_answer_counts_for_one_day(getmovely, monkeypatch):
    _, questions = getmovely
    for _ in range(3):
        homes_for_sale("ward", ("flat",), 2)
    assert len(questions) == 2  # one per postcode district
    homes_for_sale("ward", ("flat",), 3)
    assert len(questions) == 4 and len(listings.answers) == 2

    class Tomorrow(datetime.date):
        @classmethod
        def today(cls):
            return datetime.date(2100, 1, 1)
    monkeypatch.setattr(listings.datetime, "date", Tomorrow)
    homes_for_sale("ward", ("flat",), 2)
    assert len(questions) == 6 and len(listings.answers) == 1  # yesterday's answers are gone


@pytest.fixture
def preview():
    """The server behind `beelive homes` and `beelive preview`, on any free port."""
    server = cli.Server(("localhost", 0), partial(cli.Files, directory=cli.ROOT))
    threading.Thread(target=server.serve_forever, daemon=True).start()

    def get(path, origin="http://localhost:8081") -> tuple[int, str]:
        try:
            with urllib.request.urlopen(urllib.request.Request(f"http://localhost:{server.server_port}{path}", headers={"Origin": origin})) as answer:
                get.readable_for = answer.headers["Access-Control-Allow-Origin"]
                return answer.status, answer.read().decode()
        except urllib.error.HTTPError as error:
            return error.code, error.read().decode()

    yield get
    server.shutdown()


def test_the_page_can_ask(getmovely, preview, monkeypatch, tmp_path):
    monkeypatch.setattr(cli, "STREETS", tmp_path)  # any path that exists
    adverts, questions = getmovely
    adverts.append(advert())
    status, body = preview("/homes?ward=ward&type=terraced&type=semi&bedrooms=3&price_from=100000&price_to=700000")
    assert status == 200 and json.loads(body)["homes"][0]["price"] == 500_000
    assert questions[0] == {"area": "E17", "near": MIDDLE, "within_m": 900, "min_bedrooms": 3, "min_price_gbp": 100_000, "max_price_gbp": 700_000, "property_type": "house"}
    assert preview("/homes")[0] == preview("/homes?ward=ward&bedrooms=many")[0] == 400
    assert preview("/tools/preview.html")[0] == 200


@pytest.mark.parametrize("origin, readable", [
    ("http://localhost:8081", True), ("http://127.0.0.1:8082", True), ("https://example.org", False), ("http://localhost:80.example.org", False),
])
def test_only_this_computer_can_read_the_homes(getmovely, preview, monkeypatch, tmp_path, origin, readable):
    monkeypatch.setattr(cli, "STREETS", tmp_path)
    assert preview("/homes?ward=ward", origin)[0] == 200
    assert preview.readable_for == (origin if readable else None)


def test_the_page_hears_why_there_is_no_answer(getmovely, preview, monkeypatch, tmp_path):
    monkeypatch.setattr(cli, "STREETS", tmp_path)
    monkeypatch.setattr(listings, "ask", lambda question: {"something": "else"})
    status, body = preview("/homes?ward=ward")
    assert status == 502 and "has changed" in json.loads(body)["problem"]

    def closed(question):
        raise NoAnswer("doesn’t answer right now")
    monkeypatch.setattr(listings, "ask", closed)
    assert preview("/homes?ward=ward") == (502, '{"problem": "doesn\\u2019t answer right now"}')
    monkeypatch.setattr(cli, "STREETS", tmp_path / "missing")  # without the list of streets there are only links, as in public
    assert preview("/homes?ward=ward")[0] == 404


@pytest.mark.skipif(not listings.STREETS.exists(), reason="needs `beelive data areas streets`")
def test_around_a_real_ward():
    """Chapel End in Walthamstow, with Brookscroft Road inside and Wood Street outside."""
    middle, metres, districts, places = around("E05013884")
    assert districts == ["E17"] and 800 < metres < 1300
    assert all(inside for _, inside in places["brookscroft road"]) and not any(inside for _, inside in places["wood street"])
    assert len(places) > 500 and "london" not in places
    assert min(distance for distance, _ in places[plain(middle)]) == 0
    with pytest.raises(ValueError):
        around("nowhere")
