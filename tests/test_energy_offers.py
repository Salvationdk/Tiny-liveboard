"""Local provider data only. No HA installation, tokens or live requests."""
import ast
import asyncio
import json
from datetime import datetime, date, timedelta, timezone
from pathlib import Path
from unittest.mock import AsyncMock
from zoneinfo import ZoneInfo

import pytest

base = Path(__file__).parents[1] / "custom_components/tiny_liveboard"
denmark = ZoneInfo("Europe/Copenhagen")


def load(name):
    source = base / (name + ".py")
    tree = ast.parse(source.read_text())
    tree.body = [node for node in tree.body if not (isinstance(node, ast.ImportFrom)
                 and (node.level or node.module.startswith("homeassistant")))]
    scope = {}
    exec(compile(tree, str(source), "exec"), scope)
    return scope


@pytest.mark.parametrize("day, count", [("2026-03-29", 92), ("2026-10-25", 100), ("2026-12-01", 96)])
def test_danish_day_and_current_quarter(day, count):
    prices = load("prices")
    start = datetime.fromisoformat(day).replace(tzinfo=denmark).astimezone(timezone.utc)
    rows = [{"PriceArea": "DK1", "TimeUTC": (start+timedelta(minutes=i*15)).isoformat(),
             "DayAheadPriceDKK": (i - 8)*10} for i in range(-1, count+1)]
    rows += [None, {}, dict(rows[1], TimeUTC=day), dict(rows[1], PriceArea="DK2", DayAheadPriceDKK=999),
             dict(rows[1], TimeUTC=day+"T06:05:00Z"), dict(rows[1], DayAheadPriceDKK=True)]
    now = (start+timedelta(minutes=8*15+14)).astimezone(denmark)
    result = prices["aggregate_spot"](rows, now, "DK1")
    assert result["value"] == 0
    assert len(result["quarters"]) == count
    assert len(result["today"]) == count / 4
    assert result["quarters"][0]["value"] == -.08
    assert prices["aggregate_spot"](None, now, "DK1")["value"] is None
    assert prices["closest_station"]([None, {}, {"coordinates": [], "prices": [False]}], 55, 11) is None


def test_new_day_bypasses_cached_spot_range_even_within_ttl():
    async def exercise():
        cls = load("prices")["WallPrices"]
        service = cls.__new__(cls)
        service.lock, service.cache = asyncio.Lock(), {}
        service.fetch = AsyncMock(side_effect=[{"revision": 1}, {"revision": 2}])
        for end, expected in (("2026-12-02", 1), ("2026-12-02", 1), ("2026-12-03", 2)):
            assert await service.cached("DK2", 1800, "test", {"end": end}) == {"revision": expected}
        assert service.fetch.await_count == 2
    asyncio.run(exercise())


def test_complete_cards_and_second_valid_store_price():
    offers = load("offers")
    day = date(2026, 12, 3)
    price = dict(chain_slug="fotex", is_offer=True, price=2280, offer_starts=str(day), offer_ends=str(day))
    product = dict(name="Pærer", image_url="https://digitalassets.sallinggroup.com/images/p.png",
                   prices=[dict(price, price=990, offer_ends="2026-12-02"), price])
    [row] = offers["parse_prej"]("foetex", json.dumps({"products": [product]}), day)["items"]
    assert row["price"] == 22.8
    for patch in (dict(price=0), dict(price=True), dict(price=-1), dict(image=product["image_url"]+".pdf"),
                  dict(image=product["image_url"]+".html"), dict(name=" "), dict(valid_until="2026-11-31")):
        assert not offers["current_offer"]({**row, **patch}, "foetex", day)
    assert not offers["current_offer"](None, "foetex", day)
