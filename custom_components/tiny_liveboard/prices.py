"""Public Danish spot and OK fuel prices for the wall display."""

import asyncio
from collections import defaultdict
from datetime import datetime, timedelta, timezone
import json
import math
import time
from zoneinfo import ZoneInfo

import aiohttp

from homeassistant.helpers.storage import Store
from .news import PublicResolver

ENERGY = "https://api.energidataservice.dk/dataset/DayAheadPrices"
FUEL = "https://mobility-prices.ok.dk/api/v1/fuel-prices"
DENMARK = ZoneInfo("Europe/Copenhagen")


def finite(value):
    try:
        return type(value) in (float, int) and math.isfinite(value)
    except OverflowError:
        return False


def longitude_zone(longitude):
    # The Great Belt separates the two Danish price areas. Studio also allows
    # an explicit DK1/DK2 choice for locations close to the boundary.
    return "DK2" if longitude >= 10.95 else "DK1"


def aggregate_spot(rows, now, zone):
    hours, days, quarters = defaultdict(list), defaultdict(list), {}
    for row in rows if isinstance(rows, list) else []:
        try:
            if row["PriceArea"] != zone or not finite(row["DayAheadPriceDKK"]):
                continue
            stamp = datetime.fromisoformat(row["TimeUTC"])
            stamp = stamp.replace(tzinfo=timezone.utc) if stamp.tzinfo is None else stamp.astimezone(timezone.utc)
            amount = row["DayAheadPriceDKK"] / 1000
        except (KeyError, ValueError, TypeError, OverflowError):
            continue
        if stamp.minute % 15 or stamp.second or stamp.microsecond:
            continue
        quarters[stamp] = amount

    for stamp, amount in quarters.items():
        days[stamp.astimezone(DENMARK).date().isoformat()].append(amount)
        hours[stamp.replace(minute=0, second=0, microsecond=0)].append(amount)
    utc_now = now.astimezone(timezone.utc)
    current = utc_now.replace(minute=utc_now.minute // 15 * 15, second=0, microsecond=0)
    today = now.astimezone(DENMARK).date().isoformat()
    def avg(values):
        return sum(values) / len(values) if values else None
    return {
        "value": quarters.get(current),
        "average": avg(days.get(today)),
        "quarters": [{"date": stamp.isoformat(), "value": amount} for stamp, amount in sorted(quarters.items()) if stamp.astimezone(DENMARK).date().isoformat() == today],
        "updated": now.isoformat(),
        "today": [{"date": date.isoformat(), "value": avg(values)} for date, values in sorted(hours.items())
                  if date.astimezone(DENMARK).date().isoformat() == today],
        "history": [{"date": day, "value": avg(values)} for day, values in sorted(days.items()) if day < today][-30:],
        "zone": zone,
    }


def closest_station(rows, latitude, longitude):
    candidates = []
    if not (finite(latitude) and finite(longitude) and -90 <= latitude <= 90 and -180 <= longitude <= 180):
        return None
    for row in rows if isinstance(rows, list) else []:
        if not isinstance(row, dict):
            continue
        coordinates = row.get("coordinates")
        if not isinstance(coordinates, dict):
            continue
        lat, lon = coordinates.get("latitude"), coordinates.get("longitude")
        if not (finite(lat) and finite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
            continue
        prices = row.get("prices")
        for price in prices if isinstance(prices, list) else []:
            if not isinstance(price, dict) or "95" not in str(price.get("product_name", "")) or not finite(price.get("price")) or price["price"] <= 0:
                continue
            p1, p2 = math.radians(latitude), math.radians(lat)
            dx = math.radians(lon-longitude)
            chord = math.sin((p2-p1)/2)**2 + math.cos(p1)*math.cos(p2)*math.sin(dx/2)**2
            distance = 12742 * math.asin(math.sqrt(min(1, max(0, chord))))
            if distance <= 100:
                ident = row.get("facility_number")
                station_id = str(ident).strip() if type(ident) in (str, int) else ""
                candidates.append({"id":station_id, "value":price["price"],
                                   "name":", ".join(part for part in (
                                       " ".join(str(row.get(field,"")).strip() for field in ("street","house_number")).strip(),
                                       str(row.get("city","")).strip()) if part),
                                   "distance":distance, "updated":row.get("last_updated_time")})
            break
    station = min(candidates, key=lambda row: row["distance"], default=None)
    if station:
        station["distance"] = round(station["distance"], 1)
    return station


class WallPrices:
    def __init__(self, hass):
        self.hass = hass
        self.cache = {}
        self.lock = asyncio.Lock()
        self.fetch_locks = {key: asyncio.Lock() for key in ("ok", "DK1", "DK2")}
        self.store = Store(hass, 1, "tiny_liveboard.fuel_history", private=True, atomic_writes=True)

    async def fetch(self, url, params=None):
        data = bytearray()
        try:
            conn = aiohttp.TCPConnector(resolver=PublicResolver(), use_dns_cache=False)
            async with aiohttp.ClientSession(connector=conn, trust_env=False) as session, asyncio.timeout(12):
                async with session.get(url, params=params, allow_redirects=False) as response:
                    if response.status != 200:
                        return {}
                    async for part in response.content.iter_chunked(32768):
                        data.extend(part)
                        if len(data)>3*1024*1024:
                            return {}
            result = json.loads(data)
            return result if isinstance(result, dict) else {}
        except (aiohttp.ClientError, TimeoutError, ValueError):
            return {}

    async def cached(self, key, ttl, url, params=None):
        async with self.fetch_locks[key]:
            now = time.monotonic()
            value = self.cache.get(key)
            if value and value[2] == params and now-value[0] < (ttl if value[1] else 120):
                return value[1]
            result = await self.fetch(url, params)
            self.cache[key] = (time.monotonic(), result, params)
            return result

    async def get(self, region):
        now=datetime.now(timezone.utc)
        today=now.astimezone(DENMARK).date()
        lat, lon=self.hass.config.latitude, self.hass.config.longitude
        if region=="auto":
            region=longitude_zone(lon) if finite(lon) and 7.5 <= lon <= 16 and finite(lat) and 54.4 <= lat <= 58 else ""
        tasks=[self.cached("ok",300,FUEL)]
        if region:
            tasks.append(self.cached(region,1800,ENERGY,{
                "start":(today-timedelta(days=30)).isoformat(), "end":(today+timedelta(days=1)).isoformat(),
                "filter":json.dumps({"PriceArea":[region]}), "columns":"TimeUTC,PriceArea,DayAheadPriceDKK",
                "sort":"TimeUTC asc", "limit":"4000",
            }))
        result=await asyncio.gather(*tasks)
        now=datetime.now(timezone.utc)
        today=now.astimezone(DENMARK).date()
        station=closest_station(result[0].get("items",[]),lat,lon) if finite(lat) and finite(lon) else None
        if station and station["id"]:
            async with self.lock:
                try:
                    stored=await self.store.async_load() or {}
                    if not isinstance(stored, dict):
                        stored = {}
                    day=today.isoformat()
                    history=stored.get(station["id"],{})
                    if not isinstance(history, dict):
                        history = {}
                    clean = {}
                    for key, price in history.items():
                        try:
                            parsed = datetime.fromisoformat(key).date().isoformat()
                            if parsed == key <= day and finite(price) and price > 0:
                                clean[key] = price
                        except (TypeError, ValueError):
                            continue
                    history = clean
                    if history.get(day)!=station["value"]:
                        history={**history,day:station["value"]}
                        stored[station["id"]]=dict(sorted(history.items())[-180:])
                        await self.store.async_save(dict(list(stored.items())[-8:]))
                    station["history"]=[{"date":date,"value":price} for date,price in sorted(history.items())[-30:]]
                    months=defaultdict(list)
                    for date,price in history.items():
                        months[date[:7]].append(price)
                    station["months"]=[{"date":month,"value":sum(values)/len(values)} for month,values in sorted(months.items())[-6:]]
                except (OSError,ValueError,TypeError):
                    pass
        spot=aggregate_spot(result[1].get("records",[]),now,region) if len(result)>1 else None
        return {"electricity":spot,"fuel":station}
