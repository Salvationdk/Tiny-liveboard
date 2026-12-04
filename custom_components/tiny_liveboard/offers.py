"""Read public offer listings from fixed retailer URLs."""
import asyncio
from datetime import date, datetime, timedelta
from html import unescape
import json
from html.parser import HTMLParser
import re
import time
from urllib.parse import urljoin
from zoneinfo import ZoneInfo

import aiohttp

from .news import PublicResolver

URLS = {
    "rema": "https://shop.rema1000.dk/avisvarer",
    "netto": "https://netto.dk/netto-avisen/",
    "kvickly": "https://kvickly.coop.dk/avis/",
    "discount365": "https://365discount.coop.dk/365avis/",
    "lidl": "https://www.lidl.dk/c/tilbudsavis/s10013730",
    "foetex": "https://www.foetex.dk/foetex-avis/",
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
MONTHS = "januar februar marts april maj juni juli august september oktober november december".split()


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


def printed_period(text, today, numeric=False):
    """Read the dates printed in a leaflet, resolving dates around New Year."""
    if numeric:
        match = re.search(r"fra\s+\w+\s+(\d{1,2})\.(\d{1,2})\.\s+til\s+(\d{1,2})\.(\d{1,2})\.", text, re.I)
    else:
        months = "|".join(MONTHS)
        point = rf"(?:\w+\s+(?:den |d\. )?)?(\d{{1,2}})\.\s+({months})"
        match = re.search(rf"gælder fra\s+{point}\s+til(?: og med)?\s+{point}(?:\s+(20\d\d))?", text, re.I)
    if not match:
        return {}
    first_day, first_month, last_day, last_month = match.groups()[:4]
    first_month, last_month = (int(first_month), int(last_month)) if numeric else (
        MONTHS.index(first_month.lower()) + 1, MONTHS.index(last_month.lower()) + 1)
    year = match[5] if not numeric else None
    candidates = []
    for end_year in (int(year),) if year else (today.year - 1, today.year, today.year + 1):
        try:
            last = date(end_year, last_month, int(last_day))
            first = date(end_year - (last_month < first_month), first_month, int(first_day))
        except ValueError:
            continue
        if first <= last:
            candidates.append((first, last))
    if not candidates:
        return {}
    first, last = min(candidates, key=lambda span: min(abs((d - today).days) for d in span))
    return period(first, last)


def rema_metadata(source, rows, today):
    script = re.search(r'<script[^>]+id="__NUXT_DATA__"[^>]*>(.*?)</script>', source, re.S)
    if not script:
        return []
    try:
        values = json.loads(script[1])
    except ValueError:
        return []
    if not isinstance(values, list):
        return []

    def read(record, key):
        index = record.get(key)
        return values[index] if type(index) is int and 0 <= index < len(values) else None

    products = {}
    catalogues = []
    for entry in values:
        if not isinstance(entry, dict):
            continue
        if all(key in entry for key in ("run_from", "run_till", "label")):
            label = read(entry, "label")
            if isinstance(label, str) and re.fullmatch(r"Uge \d{1,2}", label):
                dates = period(iso_day(read(entry, "run_from")), iso_day(read(entry, "run_till")))
                if dates:
                    catalogues.append(dates)
        if isinstance(read(entry, "prices"), list):
            products[str(read(entry, "id"))] = entry

    for row in rows:
        item = re.search(r"/(\d+)-[^/]+$", row["url"])
        if not item:
            continue
        product = products.get(item[1])
        if product is None:
            continue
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
                    or read(value, "price") != row["price"]):
                continue
            start, end = iso_day(read(value, "starting_at")), iso_day(read(value, "ending_at"))
            if start and end and start <= today <= end:
                row.update(period(start, end))
                break
    return catalogues


def netto_metadata(source, rows):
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
        if dates:
            key = (" ".join(item["title"].split()).casefold(), price)
            image = item.get("offerImage")
            if isinstance(image, str) and image.startswith("https://digitalassets.sallinggroup.com/"):
                dates["image"] = image
            offers[key] = dates if key not in offers or offers[key] == dates else {}
    for row in rows:
        dates = offers.get((row["name"].casefold(), row["price"]))
        if dates:
            row.update(dates)
            row["note"] = " · ".join(part for part in row["note"].split(" · ") if not part.startswith("Udløber"))
    return catalogues


def parse_store(retailer, source, today):
    items = parse_offers(retailer, source) if retailer in ("rema", "netto") else []
    if retailer == "rema":
        catalogues = rema_metadata(source, items, today)
    elif retailer == "netto":
        catalogues = netto_metadata(source, items)
    elif retailer == "lidl":
        catalogues = []
        for tag in re.findall(r'<a\b[^>]*\bclass="flyer"[^>]*>', source, re.S):
            label = re.search(r'data-track-name="([^"]+)"', tag)
            url = re.search(r'href="(https://www\.lidl\.dk/l/da/tilbudsavis/d-[^"]+)"', tag)
            if label and url and (dates := printed_period(unescape(label[1]), today, numeric=True)):
                catalogues.append(dict(dates, url=unescape(url[1])))
    else:
        if retailer == "foetex":
            matches = re.findall(r">\s*(Gælder fra[^<>]{1,200})<", source, re.I)
        else:
            matches = re.findall(r"<span>(Avisen gælder fra.*?)</span>", source, re.I | re.S)
        catalogues = [dates for match in matches
                      if (dates := printed_period(" ".join(unescape(re.sub(r"<[^>]+>", " ", match)).split()), today))]
    current = today.isoformat()
    catalogue = next((entry for entry in catalogues if entry["valid_from"] <= current <= entry["valid_until"]), None)
    if catalogue is None:
        catalogue = min((entry for entry in catalogues if entry["valid_from"] > current),
                        key=lambda entry: entry["valid_from"], default=None)
    return {"items": items, "catalogue": catalogue}


class Offers:
    def __init__(self, hass):
        self.hass = hass
        self.cache = {}
        self.locks = {retailer: asyncio.Lock() for retailer in URLS}

    async def get(self, retailer):
        async with self.locks[retailer]:
            today = datetime.now(DENMARK).date()
            cached = self.cache.get(retailer)
            if cached and cached[0] == today and time.monotonic() < cached[1]:
                return cached[2]
            data = bytearray()
            try:
                connector = aiohttp.TCPConnector(resolver=PublicResolver(), use_dns_cache=False)
                async with aiohttp.ClientSession(connector=connector, trust_env=False) as session, asyncio.timeout(12):
                    async with session.get(URLS[retailer], allow_redirects=False) as response:
                        if response.status != 200:
                            raise ValueError("Retailer response unavailable")
                        async for part in response.content.iter_chunked(32768):
                            data.extend(part)
                            if len(data) > 2 * 1024 * 1024:
                                raise ValueError("Retailer response unavailable")
                result = await self.hass.async_add_executor_job(
                    parse_store, retailer, data.decode("utf-8", "replace"), today,
                )
            except (aiohttp.ClientError, TimeoutError, ValueError):
                result = {"items": [], "catalogue": None, "unavailable": True}
            ttl = 1800 if result["items"] or result["catalogue"] else 180
            self.cache[retailer] = (today, time.monotonic() + ttl, result)
            return result
