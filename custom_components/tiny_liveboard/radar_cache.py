"""Download and render catalogued DMI radar scans on demand."""
from __future__ import annotations

import asyncio
import time
from collections import OrderedDict

import aiohttp

from .radar import BASE, SCAN_ID, RadarCatalog
from .radar_render import render_scan

MAX_DOWNLOAD = 40 * 1024 * 1024
MAX_CACHE = 64 * 1024 * 1024
MAX_FRAMES = 40
TTL = 7200


class RadarCache:
    """Shared bounded memory cache; serialize downloads and CPU rendering."""

    def __init__(self, hass, session):
        self.hass = hass
        self.session = session
        self.catalog = RadarCatalog(session)
        self.lock = asyncio.Lock()
        self.cache = OrderedDict()
        self.size = 0

    async def frames(self):
        return await self.catalog.frames()

    def _remove(self, key):
        _, png, _ = self.cache.pop(key)
        self.size -= len(png)

    async def image(self, scan):
        if not isinstance(scan, str) or not SCAN_ID.fullmatch(scan):
            raise ValueError("Invalid radar scan ID")
        async with self.lock:
            now = time.monotonic()
            for key, (created, _, _) in list(self.cache.items()):
                if now - created >= TTL:
                    self._remove(key)
            frames = await self.frames()
            if not any(frame["id"] == scan for frame in frames):
                raise ValueError("Radar scan outside current catalog")
            if scan in self.cache:
                self.cache.move_to_end(scan)
                _, png, metadata = self.cache[scan]
                return png, metadata
            payload = bytearray()
            async with self.session.get(
                BASE + "/collections/composite/items/" + scan,
                headers={"Accept": "application/x-hdf5"},
                params={"f": "HDF5"},
                timeout=aiohttp.ClientTimeout(total=45),
                allow_redirects=False,
            ) as response:
                if response.status != 200:
                    raise ValueError("Radar download failed")
                if response.content_length and response.content_length > MAX_DOWNLOAD:
                    raise ValueError("Radar scan exceeds size limit")
                async for chunk in response.content.iter_chunked(65536):
                    if len(payload) + len(chunk) > MAX_DOWNLOAD:
                        raise ValueError("Radar scan exceeds size limit")
                    payload.extend(chunk)
            if not payload.startswith(b"\x89HDF\r\n\x1a\n"):
                raise ValueError("DMI response is not HDF5")
            png, metadata = await self.hass.async_add_executor_job(
                render_scan, bytes(payload)
            )
            if len(png) <= MAX_CACHE:
                while self.cache and (
                    self.size + len(png) > MAX_CACHE or len(self.cache) >= MAX_FRAMES
                ):
                    self._remove(next(iter(self.cache)))
                self.cache[scan] = (time.monotonic(), png, metadata)
                self.size += len(png)
            return png, metadata
