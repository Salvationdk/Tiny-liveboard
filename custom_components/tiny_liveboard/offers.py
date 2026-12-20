"""Read current pictured offers from retailer pages and the Prej API."""
import asyncio
from datetime import date, datetime, timedelta
import json
import math
from html.parser import HTMLParser
import re
import time
from urllib.parse import urljoin, urlsplit
from zoneinfo import ZoneInfo

import aiohttp

from .news import PublicResolver

URLS = {
    "rema": "https://shop.rema1000.dk/avisvarer",
    "netto": "https://netto.dk/netto-avisen/",
}
PREJ_CHAINS = {"kvickly": "kvickly", "discount365": "365discount", "lidl": "lidl", "foetex": "fotex"}
STORE_KEYS = (*URLS, *PREJ_CHAINS)
PREJ_API = "https://api.prej.app/v1/"
PREJ_IMAGE_HOSTS = frozenset({
    "image-transformer-api.tjek.com", "digitalassets.sallinggroup.com",
    "rema-product-images.digital.rema1000.dk",
})
IMAGE_HOSTS = {
    "rema": "rema-product-images.digital.rema1000.dk",
    "netto": "digitalassets.sallinggroup.com",
}


class OfferParser(HTMLParser):
    def __init__(self, retailer):
        super().__init__()
        self.retailer = retailer
        self.row = None
        self.capture = ""
        self.parts = []
        self.rows = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        href = values.get("href", "")
        classes = values.get("class", "").split()
        if tag == "a":
            if self.retailer == "netto" or href.startswith("/varer/"):
                self.row = {"href": href, "name": "", "major": "", "minor": "", "notes": []}
            else:
                self.row = None
        if not self.row:
            return
        if self.retailer == "rema":
            if tag == "h2":
                self.capture = "name"
            elif tag == "span" and "row-span-2" in classes:
                self.capture = "major"
            elif tag == "span" and "top-[2px]" in classes:
                self.capture = "minor"
        elif tag == "h5":
            self.capture = "name"
        elif tag == "p":
            self.capture = "major" if "text-heading-4xl" in classes else "note"

    def handle_data(self, data):
        if self.capture:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if not self.row:
            return
        if self.capture and tag in (("h2", "span") if self.retailer == "rema" else ("h5", "p")):
            value = " ".join(" ".join(self.parts).split())
            if self.capture == "note":
                if value:
                    self.row["notes"].append(value[:120])
            else:
                self.row[self.capture] = value
            self.capture = ""
            self.parts = []
        if tag != "a":
            return
        row, self.row = self.row, None
        self.capture = ""
        self.parts = []
        if self.retailer == "rema":
            match = re.fullmatch(r"(\d{1,5})(\d{2})", row["major"] + row["minor"]) if len(row["minor"]) == 2 else None
        else:
            match = re.fullmatch(r"(\d{1,5})(?:\s*[,.-]\s*[-–](?:\s*[-–])?|\s*[,\.]\s*(\d{2}))", row["major"])
        if not row["name"] or not match:
            return
        price = int(match.group(1)) + int(match.group(2) or 0) / 100
        note = " · ".join(note for note in row["notes"] if note.startswith(("Udløber", "Ikke-medlemspris")))
        if self.retailer == "netto":
            note = "Netto+ · " + note if note else "Netto+"
        self.rows.append({"name": row["name"][:140], "price": price, "note": note,
                          "url": urljoin(URLS["rema"], row["href"]) if self.retailer == "rema" else URLS["netto"]})


def parse_offers(retailer, source):
    parser = OfferParser(retailer)
    parser.feed(source)
    result = {}
    for row in parser.rows:
        result.setdefault((row["name"].casefold(), row["price"]), row)
    return list(result.values())[:80]


DENMARK = ZoneInfo("Europe/Copenhagen")


def iso_day(value):
    if not isinstance(value, str):
        return None
    try:
        if len(value) == 10:
            return date.fromisoformat(value)
        moment = datetime.fromisoformat(value)
        return (moment.astimezone(DENMARK) if moment.tzinfo else moment).date()
    except (ValueError, OverflowError):
        return None


def period(first, last):
    if first and last and first <= last:
        return {"valid_from": first.isoformat(), "valid_until": last.isoformat()}
    return {}


def current_offer(item, retailer, today):
    if not isinstance(item, dict):
        return False
    first, last = item.get("valid_from"), item.get("valid_until")
    if not all(isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value) for value in (first, last)):
        return False
    if not (iso_day(first) and iso_day(last) and first <= today.isoformat() <= last):
        return False
    price, image = item.get("price"), item.get("image")
    if type(price) not in (int, float) or not 0 < price <= 100000 or not math.isfinite(price):
        return False
    if not isinstance(item.get("name"), str) or not item["name"].strip() or not isinstance(image, str):
        return False
    try:
        if len(image) > 2048 or any(char.isspace() for char in image):
            return False
        url = urlsplit(image)
        hosts = (IMAGE_HOSTS[retailer],) if retailer in IMAGE_HOSTS else PREJ_IMAGE_HOSTS
        return (url.scheme == "https" and url.netloc in hosts
                and url.path not in ("", "/") and not url.path.lower().endswith((".pdf", ".htm", ".html")))
    except ValueError:
        return False


def rema_metadata(source, rows, today):
    script = re.search(r'<script[^>]+id="__NUXT_DATA__"[^>]*>(.*?)</script>', source, re.S)
    if not script:
        return
    try:
        values = json.loads(script[1])
    except ValueError:
        return
    if not isinstance(values, list):
        return

    def read(record, key):
        index = record.get(key)
        return values[index] if type(index) is int and 0 <= index < len(values) else None

    products = {}
    for entry in values:
        if not isinstance(entry, dict):
            continue
        if isinstance(read(entry, "prices"), list):
            products[str(read(entry, "id"))] = entry

    for row in rows:
        item = re.search(r"/(\d+)-[^/]+$", row["url"])
        if not item:
            continue
        product = products.get(item[1])
        if product is None:
            continue
        description = read(product, "underline")
        if isinstance(description, str) and description.strip():
            row["description"] = description.strip()[:160]
        category = read(product, "department")
        category = read(category, "name") if isinstance(category, dict) else None
        if isinstance(category, str) and category.strip():
            row["category"] = category.strip()[:60]
        images = read(product, "images")
        if isinstance(images, list) and images and type(images[0]) is int and 0 <= images[0] < len(values):
            image = values[images[0]]
            url = read(image, "small") if isinstance(image, dict) else None
            if isinstance(url, str) and url.startswith("https://rema-product-images.digital.rema1000.dk/"):
                row["image"] = url
        for index in read(product, "prices"):
            value = values[index] if type(index) is int and 0 <= index < len(values) else None
            if (not isinstance(value, dict) or read(value, "is_advertised") is not True
                    or type(read(value, "price")) not in (int, float) or read(value, "price") != row["price"]):
                continue
            start, end = iso_day(read(value, "starting_at")), iso_day(read(value, "ending_at"))
            if start and end and start <= today <= end:
                row.update(period(start, end))
                break


def netto_metadata(source, rows, today):
    content = source.replace(r'\"', '"')
    catalogues = []
    for match in re.finditer(r'"label":"Netto uge \d{1,2}"[^{}]{0,150}?"run_from":"([^"]+)","run_till":"([^"]+)"', content, re.I):
        dates = period(iso_day(match[1]), iso_day(match[2]))
        if dates:
            catalogues.append(dates)
    offers = {}
    decoder = json.JSONDecoder()
    for match in re.finditer(r'\{"id":"[^"]+","title":', content):
        try:
            item, _ = decoder.raw_decode(content, match.start())
        except ValueError:
            continue
        if item.get("brand") != "netto" or item.get("membershipOffer") is not True:
            continue
        price = item.get("price")
        if type(price) not in (int, float) or not isinstance(item.get("title"), str):
            continue
        start, end = iso_day(item.get("startTime")), iso_day(item.get("endTime"))
        dates = period(start, end)
        # When the membership offer ends just after midnight at the end of
        # the matching leaflet, the last advertised shopping day is the day before.
        if dates and re.search(r"T00:[0-5]\d:[0-5]\d$", item["endTime"]):
            advertised = period(start, end - timedelta(days=1))
            if advertised in catalogues:
                dates = advertised
        if dates and dates["valid_from"] <= today.isoformat() <= dates["valid_until"]:
            key = (" ".join(item["title"].split()).casefold(), price)
            image = item.get("offerImage")
            if isinstance(image, str):
                dates["image"] = image
            description = item.get("description")
            if isinstance(description, str) and description.strip():
                dates["description"] = description.strip()[:160]
            offers[key] = dates if key not in offers or offers[key] == dates else {}
    for row in rows:
        dates = offers.get((row["name"].casefold(), row["price"]))
        if dates:
            row.update(dates)
            row["note"] = " · ".join(part for part in row["note"].split(" · ") if not part.startswith("Udløber"))


def parse_store(retailer, source, today):
    rows = parse_offers(retailer, source)
    if retailer == "rema":
        rema_metadata(source, rows, today)
    else:
        netto_metadata(source, rows, today)
    return {"items": [{key: value for key, value in row.items() if key != "url"}
                      for row in rows if current_offer(row, retailer, today)]}


def parse_prej(retailer, data, today):
    payload = json.loads(data)
    chain = PREJ_CHAINS[retailer]
    product_list = retailer == "foetex"
    records = payload.get("products" if product_list else "offers") if isinstance(payload, dict) else None
    if not isinstance(records, list):
        raise ValueError("Invalid Prej response")
    items = {}
    for product in records:
        if not isinstance(product, dict):
            continue
        if product_list:
            prices = product.get("prices")
            if not isinstance(prices, list):
                continue
            offer = next((price for price in prices if isinstance(price, dict)
                          and price.get("chain_slug") == chain and price.get("is_offer") is True
                          and type(price.get("price")) is int and 0 < price["price"] <= 10_000_000
                          and isinstance(price.get("offer_starts"), str) and isinstance(price.get("offer_ends"), str)
                          and len(price["offer_starts"]) == len(price["offer_ends"]) == 10
                          and iso_day(price["offer_starts"]) and iso_day(price["offer_ends"])
                          and price["offer_starts"] <= today.isoformat() <= price["offer_ends"]), {})
        else:
            offer = product
        cents = offer.get("price")
        if offer.get("chain_slug") != chain or type(cents) is not int or not 0 < cents <= 10_000_000:
            continue
        name, image = product.get("name"), product.get("image_url")
        if not isinstance(name, str) or not isinstance(image, str) or len(image) > 2048:
            continue
        row = {
            "name": " ".join(name.split())[:140],
            "price": cents / 100,
            "image": image,
            "valid_from": offer.get("offer_starts"),
            "valid_until": offer.get("offer_ends"),
        }
        for field, value, limit in (
            ("description", product.get("quantity_label"), 160),
            ("category", product.get("category_name"), 60),
        ):
            if isinstance(value, str) and value.strip():
                row[field] = value.strip()[:limit]
        if current_offer(row, retailer, today):
            items.setdefault((row["name"].casefold(), row["price"], row.get("description", "")), row)
    return {"items": list(items.values())[:80]}


async def fetch_offers(url, **kwargs):
    connector = aiohttp.TCPConnector(resolver=PublicResolver(), use_dns_cache=False)
    async with aiohttp.ClientSession(connector=connector, trust_env=False) as session, asyncio.timeout(12):
        async with session.get(url, allow_redirects=False, **kwargs) as response:
            if response.status != 200:
                return response.status, response.headers.get("Retry-After"), b""
            data = bytearray()
            async for part in response.content.iter_chunked(32768):
                data.extend(part)
                if len(data) > 2 * 1024 * 1024:
                    raise ValueError("Offer response too large")
            return response.status, None, data


class Offers:
    def __init__(self, hass, entry):
        self.hass = hass
        self.entry = entry
        self.cache = {}
        self.locks = {retailer: asyncio.Lock() for retailer in URLS}
        self.prej_lock = asyncio.Lock()
        self.prej_cache = {}
        self.prej_key = ""
        self.prej_blocked_until = 0
        self.prej_status = ""

    async def get(self, retailer):
        if retailer in PREJ_CHAINS:
            return await self.get_prej(retailer)
        async with self.locks[retailer]:
            today = datetime.now(DENMARK).date()
            cached = self.cache.get(retailer)
            if cached and cached[0] == today and time.monotonic() < cached[1]:
                return cached[2]
            try:
                status, _, data = await fetch_offers(URLS[retailer])
                if status != 200:
                    raise ValueError("Retailer response unavailable")
                result = await self.hass.async_add_executor_job(
                    parse_store, retailer, data.decode("utf-8", "replace"), today,
                )
            except (aiohttp.ClientError, TimeoutError, ValueError):
                result = {"items": [], "unavailable": True}
            ttl = 1800 if result["items"] else 180
            self.cache[retailer] = (today, time.monotonic() + ttl, result)
            return result

    async def get_prej(self, retailer):
        async with self.prej_lock:
            key = self.entry.options.get("prej_api_key", "")
            if key != self.prej_key:
                self.prej_key = key
                self.prej_cache.clear()
                self.prej_blocked_until = 0
            if not key:
                return {"items": []}
            now = datetime.now(DENMARK)
            # Prej publishes its daily refresh by 04:25 Copenhagen time.
            refresh_day = (now - timedelta(hours=5)).date()
            cached = self.prej_cache.get(retailer)
            if cached and cached[0] == refresh_day and time.monotonic() < cached[1]:
                result = cached[2]
                return {**result, "items": [row for row in result["items"]
                                           if current_offer(row, retailer, now.date())]}
            if time.monotonic() < self.prej_blocked_until:
                return {"items": [], "status": self.prej_status}

            params = {"chain": PREJ_CHAINS[retailer], "limit": 100}
            path = "offers"
            if retailer == "foetex":
                path = "products"
                params.update(grocery="1", on_offer="1", sort="newest")
            result = {"items": [], "status": "prej_unavailable"}
            ttl = 6 * 3600
            try:
                status, retry_after, data = await fetch_offers(
                    PREJ_API + path, params=params, headers={"Authorization": f"Bearer {key}"},
                )
                if status == 200:
                    result = await self.hass.async_add_executor_job(
                        parse_prej, retailer, data, now.date(),
                    )
                    ttl = 26 * 3600
                elif status in (401, 403, 429):
                    delay = 3600
                    if status == 429 and retry_after and re.fullmatch(r"[0-9]{1,6}", retry_after):
                        delay = min(86400, max(60, int(retry_after)))
                    result["status"] = "prej_quota" if status == 429 else "prej_auth"
                    self.prej_status = result["status"]
                    self.prej_blocked_until = time.monotonic() + delay
                    return result
            except (aiohttp.ClientError, TimeoutError, ValueError):
                pass
            self.prej_cache[retailer] = (refresh_day, time.monotonic() + ttl, result)
            return result
