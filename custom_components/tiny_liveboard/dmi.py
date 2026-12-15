"""Optional DMI observations. Data: DMI, CC BY 4.0."""
from __future__ import annotations

import asyncio
import math
import time
from datetime import datetime, timezone

import aiohttp

BASE = "https://opendataapi.dmi.dk/v2/metObs/collections/observation/items"
PARAMETERS = ("temp_dry", "humidity", "wind_speed", "wind_dir", "precip_past1h", "pressure_at_sea", "wind_max", "temp_dew", "visibility", "sun_last1h_glob", "precip_past10min", "radia_glob")
CACHE_SECONDS = 600
MAX_AGE = 7200
RETRY_SECONDS = 60


def distance_km(lat, lon, other_lat, other_lon):
    a = math.sin(math.radians(other_lat-lat)/2)**2
    a += math.cos(math.radians(lat))*math.cos(math.radians(other_lat))*math.sin(math.radians(other_lon-lon)/2)**2
    return 6371*2*math.asin(math.sqrt(min(1, max(0, a))))


def nearest_observation(features, lat, lon, parameter, now):
    candidates = []
    for feature in features:
        try:
            p = feature["properties"]
            x, y = feature["geometry"]["coordinates"][:2]
            observed = datetime.fromisoformat(p["observed"].replace("Z", "+00:00"))
            age = (now-observed).total_seconds()
            value = float(p["value"])
            y, x = float(y), float(x)
            if not (math.isfinite(y) and math.isfinite(x) and -90 <= y <= 90 and -180 <= x <= 180):
                continue
            distance = distance_km(lat, lon, y, x)
            if p["parameterId"] != parameter or not 0 <= age <= MAX_AGE or not math.isfinite(value) or distance > 75:
                continue
            candidates.append((distance, age, {"value": value, "observed": observed.isoformat(),
                "station": p["stationId"], "distance_km": round(distance, 1), "source": "DMI"}))
        except (KeyError, TypeError, ValueError, OverflowError, AttributeError):
            continue
    return min(candidates, key=lambda row: row[:2])[2] if candidates else None


class DMIClient:
    def __init__(self, session):
        self.session = session
        self.cache = {}
        self.lock = asyncio.Lock()

    async def observations(self, lat, lon):
        try:
            lat, lon = float(lat), float(lon)
        except (TypeError, ValueError, OverflowError):
            return {}
        if not (54 <= lat <= 58 and 7 <= lon <= 16):
            return {}
        key = (round(lat, 2), round(lon, 2))
        async with self.lock:
            cached = self.cache.get(key, {}).copy()
            now = datetime.now(timezone.utc)
            clock = time.monotonic()
            def fresh(row):
                return row is not None and 0 <= (now-datetime.fromisoformat(row["observed"])).total_seconds() <= MAX_AGE
            needed = [p for p in PARAMETERS if p not in cached or
                      clock-cached[p][0] >= (CACHE_SECONDS if fresh(cached[p][1]) else RETRY_SECONDS)]
            semaphore = asyncio.Semaphore(4)
            async def fetch(parameter):
                params = {"parameterId": parameter, "period": "latest-hour",
                          "bbox": f"{lon-1.3},{lat-.7},{lon+1.3},{lat+.7}",
                          "limit": 1000, "sortorder": "observed,DESC"}
                try:
                    async with semaphore, self.session.get(BASE, params=params, allow_redirects=False, timeout=aiohttp.ClientTimeout(total=15)) as response:
                        response.raise_for_status()
                        payload = await response.json(content_type=None)
                    if not isinstance(payload, dict) or not isinstance(payload.get("features"), list):
                        raise ValueError("Invalid DMI observations")
                    return parameter, nearest_observation(payload["features"][:1000], lat, lon, parameter, datetime.now(timezone.utc))
                except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, TypeError, AttributeError):
                    return parameter, None
            rows = await asyncio.gather(*(fetch(p) for p in needed))
            for parameter, row in rows:
                cached[parameter] = (time.monotonic(), row)
            if key not in self.cache and len(self.cache) >= 32:
                self.cache.pop(next(iter(self.cache)))
            self.cache[key] = cached
            now = datetime.now(timezone.utc)
            return {p: row for p, (_, row) in cached.items() if fresh(row)}
