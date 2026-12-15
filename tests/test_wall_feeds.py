import ast
from collections import defaultdict
from datetime import datetime, timedelta, timezone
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


def test_only_current_offers_with_verified_dates_and_images_are_returned():
    from datetime import date, timedelta
    from urllib.parse import urlsplit
    import json

    api = load_functions("offers.py", {
        "OfferParser", "parse_offers", "iso_day", "period", "current_offer",
        "rema_metadata", "netto_metadata", "parse_store",
    }, {
        "HTMLParser": HTMLParser, "json": json, "re": re, "math": math, "urljoin": urljoin,
        "urlsplit": urlsplit, "date": date, "datetime": datetime, "timedelta": timedelta,
        "DENMARK": ZoneInfo("Europe/Copenhagen"),
        "IMAGE_HOSTS": {"rema": "rema-product-images.digital.rema1000.dk", "netto": "digitalassets.sallinggroup.com"},
        "URLS": {"rema": "https://shop.rema1000.dk/avisvarer", "netto": "https://netto.dk/netto-avisen/"},
    })
    today = date(2026, 12, 31)
    expected = {"valid_from": "2026-12-29", "valid_until": "2027-01-03"}

    catalogue = {"label": "Netto uge 53", "run_from": "2026-12-28T23:00:00+0000",
                 "run_till": "2027-01-03T22:59:59+0000"}
    deal = {"id": "test", "title": "Æbler", "brand": "netto", "membershipOffer": True,
            "price": 18, "startTime": "2026-12-29T01:00:00", "endTime": "2027-01-04T00:59:59",
            "offerImage": "https://digitalassets.sallinggroup.com/image/a.webp", "description": "En pose"}
    html = '<a href="/"><h5>Æbler</h5><p class="text-heading-4xl">18 . -</p></a>'
    pages = json.dumps([catalogue, deal], ensure_ascii=False, separators=(",", ":"))
    [item] = api["parse_store"]("netto", html + pages, today)["items"]
    assert {key: item[key] for key in expected} == expected
    assert (item["description"], item["price"]) == ("En pose", 18)
    assert "url" not in item
    assert api["parse_store"]("netto", html + pages, date(2027, 1, 4))["items"] == []
    assert api["parse_store"]("netto", html + pages, date(2026, 12, 28))["items"] == []
    for invalid in (
        {"image": ""}, {"image": "https://digitalassets.sallinggroup.com.evil.example/a.webp"},
        {"valid_from": "2026-12-32"}, {"valid_until": ""}, {"price": float("nan")},
        {"name": " "},
    ):
        assert not api["current_offer"]({**item, **invalid}, "netto", today)

    nuxt = [
        {"id": 1, "prices": 2, "images": 8, "underline": 11}, 123, [3],
        {"price": 4, "is_advertised": 5, "starting_at": 6, "ending_at": 7},
        18, True, "2026-12-31T00:00:00+00:00", "2027-01-03T00:00:00+00:00",
        [9], {"small": 10}, "https://rema-product-images.digital.rema1000.dk/a.webp", "500 g",
    ]
    rema = '<a href="/varer/frugt/123-aebler"><h2>Æbler</h2><span class="row-span-2">18</span><span class="top-[2px]">00</span></a>'
    source = rema + '<script id="__NUXT_DATA__">' + json.dumps(nuxt) + "</script>"
    [item] = api["parse_store"]("rema", source, today)["items"]
    assert item["valid_from"] == "2026-12-31"
    assert item["valid_until"] == "2027-01-03"
    assert item["description"] == "500 g"
    assert api["parse_store"]("rema", rema, today)["items"] == []


def test_prej_normalizes_current_offers_and_uses_the_foetex_price():
    from datetime import date
    import json
    from urllib.parse import urlsplit

    today = date(2026, 12, 4)
    image = "https://image-transformer-api.tjek.com/produkt.png"
    api = load_functions("offers.py", {"iso_day", "current_offer", "parse_prej"}, {
        "date": date, "datetime": datetime, "json": json, "math": math, "re": re, "urlsplit": urlsplit,
        "PREJ_CHAINS": {"discount365": "365discount", "foetex": "fotex"},
        "PREJ_IMAGE_HOSTS": {"image-transformer-api.tjek.com"}, "IMAGE_HOSTS": {},
    })
    product = {"name": "  Æbler   Røde ", "image_url": image, "quantity_label": "1 kg"}
    price = {"chain_slug": "365discount", "price": 1495, "offer_starts": "2026-12-04",
             "offer_ends": "2026-12-04"}
    offer = {**product, **price}
    invalid = [
        {"offer_starts": None}, {"offer_starts": "2026-12-05", "offer_ends": "2026-12-06"},
        {"offer_ends": "2026-12-03"}, {"offer_ends": "2026-12-04T23:59:59Z"},
        {"name": "  "}, {"image_url": None}, {"image_url": image.replace(".com", ".com.example")},
        {"price": True}, {"price": "1495"}, {"chain_slug": "kvickly"},
    ]
    supplied = [offer, offer, *({**offer, **change} for change in invalid)]
    [row] = api["parse_prej"]("discount365", json.dumps({"offers": supplied}), today)["items"]
    assert row == {"name": "Æbler Røde", "description": "1 kg", "price": 14.95, "image": image,
                   "valid_from": "2026-12-04", "valid_until": "2026-12-04"}
    assert api["parse_prej"]("discount365", '{"offers":[]}', today) == {"items": []}

    prices = [
        {**price, "price": 1000, "is_offer": True},
        {**price, "chain_slug": "fotex", "price": 1900, "is_offer": False},
        {**price, "chain_slug": "fotex", "price": 1700, "is_offer": True},
    ]
    products = [{**product, "category_name": "Frugt & grønt", "prices": prices}]
    [result] = api["parse_prej"]("foetex", json.dumps({"products": products}), today)["items"]
    assert (result["price"], result["category"]) == (17, "Frugt & grønt")


def test_prej_shares_quota_cooldown_and_recovers_after_key_change():
    import asyncio
    import json
    from types import SimpleNamespace
    import time

    requests = []

    async def fetch(url, **kwargs):
        requests.append((url, kwargs))
        if kwargs["headers"]["Authorization"] == "Bearer test-old":
            return 429, "90", b""
        return 200, None, b'{"products":[]}'

    class HTTPError(Exception):
        pass

    async def executor_job(function, *args):
        return function(*args)

    api = load_functions("offers.py", {"Offers", "parse_prej"}, {
        "asyncio": asyncio, "aiohttp": SimpleNamespace(ClientError=HTTPError), "datetime": datetime,
        "DENMARK": ZoneInfo("Europe/Copenhagen"), "timedelta": timedelta,
        "time": time, "json": json, "re": re, "URLS": {},
        "PREJ_API": "https://api.prej.app/v1/", "PREJ_CHAINS": {"lidl": "lidl", "foetex": "fotex"},
        "fetch_offers": fetch,
    })

    async def run():
        entry = SimpleNamespace(options={})
        offers = api["Offers"](SimpleNamespace(async_add_executor_job=executor_job), entry)
        assert await offers.get("lidl") == {"items": []}
        assert not requests
        entry.options["prej_api_key"] = "test-old"
        results = await asyncio.gather(offers.get("lidl"), offers.get("foetex"))
        assert results == [{"items": [], "status": "prej_quota"}] * 2
        assert len(requests) == 1
        assert 85 < offers.prej_blocked_until - time.monotonic() <= 90

        entry.options["prej_api_key"] = "test-new"
        assert await offers.get("foetex") == await offers.get("foetex") == {"items": []}
        assert len(requests) == 2
        assert requests[-1][0].endswith("/products")
        assert requests[-1][1]["params"] == {"chain": "fotex", "limit": 100, "grocery": "1",
                                              "on_offer": "1", "sort": "newest"}

    asyncio.run(run())


def test_spot_ignores_invalid_rows_and_uses_utc_during_repeated_hour():
    api = load_functions("prices.py", {"finite", "aggregate_spot"}, {
        "datetime": datetime, "timezone": timezone, "defaultdict": defaultdict,
        "DENMARK": ZoneInfo("Europe/Copenhagen"), "math": math,
    })
    row = lambda stamp, price: {"TimeUTC": stamp, "PriceArea": "DK2", "DayAheadPriceDKK": price}
    rows = [None, [], {}, row("invalid", 100), row("2026-10-25T00:16:00", 99999),
            row("2026-10-25T00:15:00", -100), row("2026-10-25T01:15:00", 200),
            row("2026-10-25T01:15:00", 300), row("2026-10-25T01:30:00", float("nan"))]
    local = ZoneInfo("Europe/Copenhagen")
    first = api["aggregate_spot"](rows, datetime(2026, 10, 25, 2, 15, tzinfo=local, fold=0), "DK2")
    second = api["aggregate_spot"](rows, datetime(2026, 10, 25, 2, 15, tzinfo=local, fold=1), "DK2")
    assert first["value"] == -.1 and second["value"] == .3
    assert abs(first["average"] - .1) < 1e-12
    assert len(first["quarters"]) == len(first["today"]) == 2
    assert api["aggregate_spot"](None, datetime.now(timezone.utc), "DK2")["value"] is None


def test_fuel_skips_bad_stations_and_compares_unrounded_distance():
    api = load_functions("prices.py", {"finite", "closest_station"}, {"math": math})
    station = lambda latitude, ident: {"coordinates": {"latitude": latitude, "longitude": 11.1},
                                      "facility_number": ident, "prices": [None, {"product_name": "Blyfri 95", "price": 13.79}]}
    rows = [None, "bad", {"coordinates": []}, {"coordinates": {"latitude": 500, "longitude": 11.1}, "prices": []},
            station(55.6803, "farther"), station(55.6801, "closer")]
    assert api["closest_station"](rows, 55.68, 11.1)["id"] == "closer"
    assert api["closest_station"](None, 55.68, 11.1) is None
    assert api["closest_station"](rows, 500, 11.1) is None
    assert api["closest_station"](rows, float("nan"), 11.1) is None


def test_price_cache_is_independent_per_source_and_invalidates_request_parameters():
    import asyncio
    import time
    from types import SimpleNamespace
    api = load_functions("prices.py", {"WallPrices"}, {
        "asyncio": asyncio, "time": time, "Store": lambda *a, **k: None,
    })
    async def run():
        engine = api["WallPrices"](SimpleNamespace())
        started = set()
        release = asyncio.Event()
        calls = []
        async def fetch(url, params):
            calls.append((url, params))
            started.add(url)
            if started == {"fuel", "energy"}:
                release.set()
            await asyncio.wait_for(release.wait(), 1)
            return {"url": url, "params": params}
        engine.fetch = fetch
        results = await asyncio.gather(engine.cached("ok", 300, "fuel"),
                                       engine.cached("DK2", 1800, "energy", {"start": "today"}),
                                       engine.cached("DK2", 1800, "energy", {"start": "today"}))
        assert len(calls) == 2 and results[1] == results[2]
        assert (await engine.cached("DK2", 1800, "energy", {"start": "tomorrow"}))["params"] == {"start": "tomorrow"}
        assert len(calls) == 3
        assert set(engine.cache) == {"ok", "DK2"}
    asyncio.run(run())


def test_fuel_history_ignores_corrupt_entries_and_keeps_real_station_identity():
    import asyncio
    import json
    import time
    from types import SimpleNamespace
    zone = ZoneInfo("Europe/Copenhagen")
    today = datetime.now(zone).date()
    earlier = (today - timedelta(days=2)).isoformat()
    invalid_day = (today - timedelta(days=1)).isoformat()
    future = (today + timedelta(days=1)).isoformat()
    class Store:
        def __init__(self, *args, **kwargs):
            self.saved = None
        async def async_load(self):
            return {"5": {"bad": 1, earlier: 13.5, invalid_day: "invalid", future: 99}}
        async def async_save(self, value):
            self.saved = value
    api = load_functions("prices.py", {"WallPrices", "finite", "closest_station", "aggregate_spot", "longitude_zone"}, {
        "asyncio": asyncio, "time": time, "Store": Store, "datetime": datetime, "timedelta": timedelta,
        "timezone": timezone, "DENMARK": zone, "json": json, "math": math, "defaultdict": defaultdict,
        "FUEL": "fuel", "ENERGY": "energy",
    })
    async def run():
        engine = api["WallPrices"](SimpleNamespace(config=SimpleNamespace(latitude=55.68, longitude=11.1)))
        async def fetch(url, params):
            return {"items": [{"coordinates": {"latitude": 55.68, "longitude": 11.1}, "facility_number": 5,
                               "prices": [{"product_name": "Blyfri 95", "price": 13.79}]}]} if url == "fuel" else {"records": []}
        engine.fetch = fetch
        result = await engine.get("DK2")
        day = today.isoformat()
        assert result["fuel"]["id"] == "5"
        assert result["fuel"]["history"] == [{"date": earlier, "value": 13.5}, {"date": day, "value": 13.79}]
        assert engine.store.saved == {"5": {earlier: 13.5, day: 13.79}}
        assert result["electricity"]["value"] is None
    asyncio.run(run())
