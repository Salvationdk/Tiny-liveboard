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

    async def frames(self):
        async with self.lock:
            if self.updated is not None and time.monotonic() - self.updated < 300:
                return self.cached
            now = datetime.now(timezone.utc)
            start = now - timedelta(hours=2)
            params = {"limit": 40, "sortorder": "datetime,DESC",
                      "datetime": f"{start.isoformat()}/{now.isoformat()}"}
            try:
                async with self.session.get(
                    BASE + "/collections/composite/items", params=params,
                    timeout=aiohttp.ClientTimeout(total=15)
                ) as response:
                    response.raise_for_status()
                    payload = await response.json(content_type=None)
                frames = {}
                for feature in payload.get("features", []):
                    try:
                        scan = feature["id"]
                        stamp = datetime.fromisoformat(feature["properties"]["datetime"].replace("Z", "+00:00"))
                        if not SCAN_ID.fullmatch(scan) or not start <= stamp <= now:
                            continue
                        frames[scan] = {"id": scan, "datetime": stamp.isoformat(),
                                        "scan_type": feature["properties"].get("scanType"),
                                        "source": "DMI", "format": "HDF5"}
                    except (KeyError, TypeError, ValueError, AttributeError):
                        continue
                self.cached = sorted(frames.values(), key=lambda row: row["datetime"])
                self.updated = time.monotonic()
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, TypeError, AttributeError):
                return []
            return self.cached
