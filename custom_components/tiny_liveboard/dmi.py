"""Optional DMI observations. Data: DMI, CC BY 4.0."""
from __future__ import annotations

import asyncio
import json
import math
import time
from datetime import datetime, timedelta, timezone

import aiohttp

BASE = "https://opendataapi.dmi.dk/v2/metObs/collections/observation/items"
FORECAST_URL = "https://opendataapi.dmi.dk/v1/forecastedr/collections/harmonie_dini_sf/position"
FORECAST_WINDOW = timedelta(hours=48)
FORECAST_BYTES = 192 * 1024
PARAMETERS = ("temp_dry", "humidity", "wind_speed", "wind_dir", "precip_past1h", "pressure_at_sea", "wind_max", "temp_dew", "visibility", "sun_last1h_glob", "precip_past10min", "radia_glob")
CACHE_SECONDS = 600
MAX_AGE = 7200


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
            distance = distance_km(lat, lon, float(y), float(x))
            if p["parameterId"] != parameter or not 0 <= age <= MAX_AGE or not math.isfinite(value) or distance > 75:
                continue
            candidates.append((distance, age, {"value": value, "observed": observed.isoformat(),
                "station": p["stationId"], "distance_km": round(distance, 1), "source": "DMI"}))
        except (KeyError, TypeError, ValueError, OverflowError, AttributeError):
            continue
    return min(candidates, key=lambda row: row[:2])[2] if candidates else None


def temperature_rows(data, now):
    """Normalize documented DMI EDR GeoJSON steps, ignoring missing or invalid values."""
    features = data.get("features") if isinstance(data, dict) and data.get("type") == "FeatureCollection" else None
    if not isinstance(features, list) or len(features) > 160:
        return []
    rows = {}
    for item in features:
        try:
            props = item["properties"]
            time_at = datetime.fromisoformat(props["step"].replace("Z", "+00:00"))
            value = props["temperature-2m"]
            if (time_at.utcoffset() is None or not now <= time_at <= now + FORECAST_WINDOW
                    or type(value) not in (int, float) or not 170 <= value <= 340):
                continue
            rows[time_at.astimezone(timezone.utc).isoformat()] = round(value - 273.15, 2)
        except (KeyError, ValueError, TypeError, AttributeError, OverflowError):
            continue
    return [{"datetime": key, "temperature": rows[key]} for key in sorted(rows)[:49]]


class DMIClient:
    def __init__(self, session):
        self.session = session
        self.cache = {}
        self.lock = asyncio.Lock()
        self.forecast_cache = {}
        self.forecast_lock = asyncio.Lock()

    async def observations(self, lat, lon):
        lat, lon = float(lat), float(lon)
        if not (54 <= lat <= 58 and 7 <= lon <= 16):
            return {}
        key = (round(lat, 2), round(lon, 2))
        # Request a coarse region; match stations to the configured site locally.
        region_lat, region_lon = round(lat, 1), round(lon, 1)
        async with self.lock:
            cached = self.cache.get(key)
            if cached and time.monotonic()-cached[0] < CACHE_SECONDS:
                return cached[1]
            semaphore = asyncio.Semaphore(4)
            async def fetch(parameter):
                params = {"parameterId": parameter, "period": "latest-hour",
                          "bbox": f"{region_lon-1.4:.1f},{region_lat-.8:.1f},{region_lon+1.4:.1f},{region_lat+.8:.1f}",
                          "limit": 1000, "sortorder": "observed,DESC"}
                try:
                    async with semaphore, self.session.get(BASE, params=params, timeout=aiohttp.ClientTimeout(total=15)) as response:
                        response.raise_for_status()
                        payload = await response.json(content_type=None)
                    return parameter, nearest_observation(payload.get("features", []), lat, lon, parameter, datetime.now(timezone.utc))
                except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, TypeError, AttributeError):
                    return parameter, None
            rows = await asyncio.gather(*(fetch(p) for p in PARAMETERS))
            result = {p: v for p, v in rows if v is not None}
            if len(self.cache) >= 32:
                self.cache.pop(next(iter(self.cache)))
            self.cache[key] = (time.monotonic(), result)
            return result


    async def hourly_forecast(self, lat, lon):
        try:
            lat, lon = float(lat), float(lon)
        except (TypeError, ValueError):
            return []
        if not (54 <= lat <= 58 and 7 <= lon <= 16):
            return []
        key = (round(lat, 1), round(lon, 1))
        async with self.forecast_lock:
            cached = self.forecast_cache.get(key)
            if cached and time.monotonic() - cached[0] < (1800 if cached[1] else 120):
                return cached[1]
            now = datetime.now(timezone.utc)
            to_utc = lambda instant: instant.isoformat(timespec="seconds").replace("+00:00", "Z")
            params = {"coords": f"POINT({key[1]:.1f} {key[0]:.1f})", "crs": "crs84",
                      "parameter-name": "temperature-2m", "f": "GeoJSON",
                      "datetime": to_utc(now) + "/" + to_utc(now + FORECAST_WINDOW)}
            result = []
            try:
                async with self.session.get(FORECAST_URL, params=params, timeout=aiohttp.ClientTimeout(total=10),
                                            allow_redirects=False) as response:
                    response.raise_for_status()
                    if response.status == 200:
                        body = bytearray()
                        async for chunk in response.content.iter_chunked(16384):
                            body.extend(chunk)
                            if len(body) > FORECAST_BYTES:
                                raise ValueError("DMI forecast exceeded size bound")
                        result = temperature_rows(json.loads(body), now)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, TypeError):
                pass
            if len(self.forecast_cache) >= 8:
                self.forecast_cache.pop(next(iter(self.forecast_cache)))
            self.forecast_cache[key] = (time.monotonic(), result)
            return result
