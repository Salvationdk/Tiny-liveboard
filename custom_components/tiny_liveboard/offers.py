"""Read public offer listings from fixed retailer URLs."""
import asyncio
from html.parser import HTMLParser
import re
import time
from urllib.parse import urljoin

import aiohttp

from .news import PublicResolver

URLS = {
    "rema": "https://shop.rema1000.dk/avisvarer",
    "netto": "https://netto.dk/netto-avisen/",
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


class Offers:
    def __init__(self, hass):
        self.hass = hass
        self.cache = {}
        self.lock = asyncio.Lock()

    async def get(self, retailer):
        async with self.lock:
            cached = self.cache.get(retailer)
            if cached and time.monotonic() - cached[0] < (1800 if cached[1] else 180):
                return cached[1]
            data = bytearray()
            try:
                connector = aiohttp.TCPConnector(resolver=PublicResolver(), use_dns_cache=False)
                async with aiohttp.ClientSession(connector=connector, trust_env=False) as session, asyncio.timeout(12):
                    async with session.get(URLS[retailer], allow_redirects=False) as response:
                        if response.status != 200:
                            return []
                        async for part in response.content.iter_chunked(32768):
                            data.extend(part)
                            if len(data) > 2 * 1024 * 1024:
                                return []
                result = await self.hass.async_add_executor_job(parse_offers, retailer, data.decode("utf-8", "replace"))
            except (aiohttp.ClientError, TimeoutError, ValueError):
                result = []
            self.cache[retailer] = (time.monotonic(), result)
            return result
