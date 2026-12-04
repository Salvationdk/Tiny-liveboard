import ast
from collections import defaultdict
from datetime import datetime, timezone
from html.parser import HTMLParser
import math
from pathlib import Path
import re
from urllib.parse import urljoin
from zoneinfo import ZoneInfo


def load_functions(file, names, context):
    path = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard" / file
    tree = ast.parse(path.read_text())
    selected = [node for node in tree.body if getattr(node, "name", "") in names]
    exec(compile(ast.Module(body=selected, type_ignores=[]), str(path), "exec"), context)
    return context


def test_retail_parser_uses_displayed_price_and_labels_netto_membership():
    api = load_functions("offers.py", {"OfferParser", "parse_offers"}, {
        "HTMLParser": HTMLParser, "re": re, "urljoin": urljoin,
        "URLS": {"rema": "https://shop.rema1000.dk/avisvarer", "netto": "https://netto.dk/netto-avisen/"},
    })
    rema = '<a href="/varer/fisk/123"><h2>Laks</h2><span class="row-span-2">49</span><span class="top-[2px]">95</span></a>'
    assert api["parse_offers"]("rema", rema)[0]["price"] == 49.95
    netto = '<a href="/"><h5>Æbler</h5><p>Ikke-medlemspris op til 20</p><p class="text-heading-4xl">18 <span><span>.</span><span>-</span></span></p></a>'
    row = api["parse_offers"]("netto", netto)[0]
    assert row["price"] == 18 and row["note"].startswith("Netto+")
    assert api["parse_offers"]("rema", "<h2>Mangler pris</h2>") == []


def test_electricity_uses_actual_quarter_hour_and_fuel_is_local():
    api = load_functions("prices.py", {"finite", "aggregate_spot", "closest_station"}, {
        "datetime": datetime, "timezone": timezone, "defaultdict": defaultdict,
        "DENMARK": ZoneInfo("Europe/Copenhagen"), "math": math,
    })
    rows = [{"PriceArea": "DK2", "TimeUTC": "2026-12-03T13:" + stamp + ":00", "DayAheadPriceDKK": amount}
            for stamp, amount in [("00", 100), ("15", 200), ("30", 400), ("45", 600)]]
    now = datetime.fromisoformat("2026-12-03T13:15:00+00:00")
    spot = api["aggregate_spot"](rows, now, "DK2")
    assert spot["value"] == .2
    assert spot["today"][0]["value"] == .325
    stations = [{"coordinates": {"latitude": 55.68, "longitude": 11.10}, "facility_number": 5,
                 "prices": [{"product_name": "Blyfri 95", "price": 13.79}], "city": "Kalundborg"},
                {"coordinates": {"latitude": 57.1, "longitude": 10.1}, "facility_number": 1,
                 "prices": [{"product_name": "Blyfri 95", "price": 13.50}]}]
    assert api["closest_station"](stations, 55.68, 11.10)["id"] == "5"


def test_store_periods_use_published_ranges_and_handle_new_year():
    from datetime import date, timedelta
    from html import unescape
    import json

    api = load_functions("offers.py", {
        "OfferParser", "parse_offers", "iso_day", "period", "printed_period",
        "rema_metadata", "netto_metadata", "parse_store",
    }, {
        "HTMLParser": HTMLParser, "json": json, "re": re, "urljoin": urljoin, "unescape": unescape,
        "date": date, "datetime": datetime, "timedelta": timedelta,
        "DENMARK": ZoneInfo("Europe/Copenhagen"),
        "MONTHS": "januar februar marts april maj juni juli august september oktober november december".split(),
        "URLS": {"rema": "https://shop.rema1000.dk/avisvarer", "netto": "https://netto.dk/netto-avisen/"},
    })
    today = date(2026, 12, 31)
    expected = {"valid_from": "2026-12-29", "valid_until": "2027-01-03"}
    coop = "<span>Avisen gælder fra tirsdag den 29. december <br>til og med søndag den 3. januar 2027</span>"
    assert api["parse_store"]("kvickly", coop, today)["catalogue"] == expected
    assert api["printed_period"]("Fra tirsdag 29.12. til 3.1.", today, numeric=True) == expected
    assert api["printed_period"]("Gælder fra 30. februar til 3. marts", today) == {}

    catalogue = {"label": "Netto uge 53", "run_from": "2026-12-28T23:00:00+0000",
                 "run_till": "2027-01-03T22:59:59+0000"}
    deal = {"id": "test", "title": "Æbler", "brand": "netto", "membershipOffer": True,
            "price": 18, "startTime": "2026-12-29T01:00:00", "endTime": "2027-01-04T00:59:59"}
    html = '<a href="/"><h5>Æbler</h5><p class="text-heading-4xl">18 . -</p></a>'
    pages = json.dumps([catalogue, deal], ensure_ascii=False, separators=(",", ":"))
    result = api["parse_store"]("netto", html + pages, today)
    assert result["catalogue"] == expected
    assert {key: result["items"][0][key] for key in expected} == expected

    nuxt = [
        {"id": 1, "prices": 2}, 123, [3],
        {"price": 4, "is_advertised": 5, "starting_at": 6, "ending_at": 7},
        18, True, "2026-12-31T00:00:00+00:00", "2027-01-03T00:00:00+00:00",
    ]
    rema = '<a href="/varer/frugt/123-aebler"><h2>Æbler</h2><span class="row-span-2">18</span><span class="top-[2px]">00</span></a>'
    source = rema + '<script id="__NUXT_DATA__">' + json.dumps(nuxt) + "</script>"
    result = api["parse_store"]("rema", source, today)
    assert result["items"][0]["valid_from"] == "2026-12-31"
    assert result["items"][0]["valid_until"] == "2027-01-03"
    assert result["catalogue"] is None
