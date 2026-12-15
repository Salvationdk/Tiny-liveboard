"""DMI lightning observations, CC BY 4.0."""
import asyncio
import math
import time
from datetime import datetime, timezone, timedelta

import aiohttp

URL = "https://opendataapi.dmi.dk/v2/lightningdata/collections/observation/items"


class Lightning:
    def __init__(self, session):
        self.session = session
        self.lock = asyncio.Lock()
        self.cached = None
        self.failed = None

    async def observations(self):
        async with self.lock:
            if self.cached and time.monotonic() - self.cached[0] < 120:
                return self.cached[1]
            now = datetime.now(timezone.utc)
            start = now - timedelta(hours=3)
            if self.failed is not None and time.monotonic() - self.failed < 60:
                return self.stale()
            try:
                async with self.session.get(URL, params={"datetime": start.isoformat(timespec="seconds").replace("+00:00", "Z")+"/"+now.isoformat(timespec="seconds").replace("+00:00", "Z"),
                        "bbox": "0,50,24,61", "limit": 2000, "sortorder": "observed,DESC"},
                        allow_redirects=False, timeout=aiohttp.ClientTimeout(total=15)) as response:
                    response.raise_for_status()
                    payload = await response.json(content_type=None)
                if not isinstance(payload, dict) or not isinstance(payload.get("features"), list):
                    raise ValueError("Invalid lightning response")
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, TypeError):
                self.failed = time.monotonic()
                return self.stale()
            now = datetime.now(timezone.utc)
            rows = []
            seen = set()
            for feature in payload.get("features", [])[:2000]:
                try:
                    lon, lat = map(float, feature["geometry"]["coordinates"][:2])
                    observed = datetime.fromisoformat(feature["properties"]["observed"].replace("Z", "+00:00"))
                    if not (math.isfinite(lon) and math.isfinite(lat) and 0 <= (now-observed).total_seconds() <= 10800):
                        continue
                    key = (lon, lat, observed)
                    if key in seen or not (0 <= lon <= 24 and 50 <= lat <= 61):
                        continue
                    seen.add(key)
                    rows.append({"lon": lon, "lat": lat, "observed": observed.isoformat()})
                except (KeyError, ValueError, TypeError, AttributeError, OverflowError):
                    continue
            result = {"observations": rows, "source": "DMI", "truncated": len(payload.get("features", [])) >= 2000}
            result["updated"] = now.isoformat()
            self.failed = None
            self.cached = (time.monotonic(), result)
            return result

    def stale(self):
        if self.cached and time.monotonic() - self.cached[0] <= 1800:
            return {**self.cached[1], "stale": True}
        return {"observations": [], "source": "DMI", "unavailable": True}
