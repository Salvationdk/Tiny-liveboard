"""DMI radar catalog; raw HDF5 scans require a separate renderer."""
from __future__ import annotations

import asyncio
import re
import time
from datetime import datetime, timedelta, timezone

import aiohttp

BASE = "https://opendataapi.dmi.dk/v1/radardata"
SCAN_ID = re.compile(r"dk\.com\.\d{12}\.500_max\.h5")


class RadarCatalog:
    def __init__(self, session):
        self.session = session
        self.lock = asyncio.Lock()
        self.cached = []
        self.updated = None
        self.failed = None

    async def frames(self):
        async with self.lock:
            if self.updated is not None and time.monotonic() - self.updated < 300:
                return self.cached
            if self.failed is not None and time.monotonic() - self.failed < 60:
                return self.stale_frames()
            now = datetime.now(timezone.utc)
            start = now - timedelta(hours=2)
            params = {"limit": 40, "sortorder": "datetime,DESC",
                      "datetime": f"{start.isoformat(timespec='seconds').replace('+00:00', 'Z')}/{now.isoformat(timespec='seconds').replace('+00:00', 'Z')}"}
            try:
                async with self.session.get(
                    BASE + "/collections/composite/items", params=params,
                    allow_redirects=False, timeout=aiohttp.ClientTimeout(total=15)
                ) as response:
                    response.raise_for_status()
                    payload = await response.json(content_type=None)
                if not isinstance(payload, dict) or not isinstance(payload.get("features"), list):
                    raise ValueError("Invalid DMI radar catalog")
                frames = {}
                for feature in payload.get("features", [])[:40]:
                    try:
                        scan = feature["id"]
                        stamp = datetime.fromisoformat(feature["properties"]["datetime"].replace("Z", "+00:00"))
                        if not SCAN_ID.fullmatch(scan) or not start <= stamp <= now:
                            continue
                        assets = feature.get("asset") or feature.get("assets") or {}
                        resource = assets.get("data") or {}
                        href = resource.get("href")
                        if href and href != BASE + "/download/" + scan:
                            continue
                        frames[scan] = {"id": scan, "datetime": stamp.isoformat(),
                                        "scan_type": feature["properties"].get("scanType"),
                                        "source": "DMI", "format": "HDF5"}
                    except (KeyError, TypeError, ValueError, AttributeError):
                        continue
                if not frames and self.cached and self.stale_frames():
                    self.failed = time.monotonic()
                    return self.stale_frames()
                self.cached = sorted(frames.values(), key=lambda row: row["datetime"])
                self.updated = time.monotonic()
                self.failed = None
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, TypeError, AttributeError):
                self.failed = time.monotonic()
                return self.stale_frames()
            return self.cached

    def stale_frames(self):
        if self.updated is None or time.monotonic() - self.updated > 7200:
            return []
        return [dict(row, stale=True) for row in self.cached]
