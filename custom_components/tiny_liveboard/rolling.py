"""Opt-in rolling camera archive. Publish only finalized FFmpeg segments."""
import asyncio
import csv
from datetime import datetime, timezone
import math
import os
from pathlib import Path
import re
import shutil
import time
from uuid import uuid4

from .media import MediaError, configured_stream, ffmpeg_input, kill_process

HOURS = 24
SEGMENT_SECONDS = 60
RESERVE = 1024**3
CHECK_SECONDS = 10
RETRY_SECONDS = 15
REWIND_NAME = re.compile(r"(camera_[a-z0-9_]+)_(\d{8}_\d{6})_([a-f0-9]{8})_rewind\.mp4")


def segment_time(match):
    return datetime.strptime(match[2], "%Y%m%d_%H%M%S").replace(tzinfo=timezone.utc).timestamp()


class RollingArchive:
    def __init__(self, hass, media):
        self.hass = hass
        self.media = media
        self.folder = media.root / "rolling"
        self.tasks = {}
        self.states = {}
        self.lock = asyncio.Lock()
        self.quota = 8 * 1024**3
        self._finalized_bytes = None

    async def configure(self, config):
        wanted = {}
        for slot in (0, 1):
            if config.get(f"rewind{slot}") != "yes":
                continue
            override = configured_stream(config, slot)
            entity = f"camera.tiny_liveboard_direct_{slot}" if override else config.get(f"camera{slot}")
            if isinstance(entity, str) and re.fullmatch(r"camera\.[a-z0-9_]{1,120}", entity):
                wanted.setdefault(entity, override)
        async with self.lock:
            try:
                quota = int(config.get("rewindQuotaGB", 8) or 8)
            except (TypeError, ValueError):
                quota = 8
            self.quota = max(1, min(128, quota)) * 1024**3
            stopped = []
            for entity, (source, task) in list(self.tasks.items()):
                if task.done() or entity not in wanted or wanted[entity] != source:
                    task.cancel()
                    stopped.append(task)
                    self.tasks.pop(entity)

            if stopped:
                await asyncio.gather(*stopped, return_exceptions=True)
                for entity in set(self.states) - self.tasks.keys():
                    self.states.pop(entity)
            for entity, source in wanted.items():
                if entity not in self.tasks:
                    self.tasks[entity] = source, asyncio.create_task(self._record(entity, source))

    async def close(self):
        await self.configure({})

    def _entries(self):
        if self.media.root.is_symlink() or self.folder.is_symlink() or not self.folder.is_dir():
            return []
        rows = []
        for path in self.folder.iterdir():
            match = REWIND_NAME.fullmatch(path.name)
            if not match or path.is_symlink():
                continue
            try:
                size = path.stat().st_size
                stamp = segment_time(match)
            except (OSError, ValueError):
                continue
            if size > 0 and path.is_file():
                rows.append((stamp, path, size, match[1]))
        return sorted(rows, key=lambda row: row[0])

    def listing(self, entity):
        prefix = entity.replace(".", "_")
        now = time.time()
        threshold = now - HOURS * 3600
        items = []
        for stamp, path, size, camera in self._entries():
            if camera != prefix:
                continue
            duration = SEGMENT_SECONDS
            sidecar = path.with_suffix(".duration")
            if not sidecar.is_symlink():
                try:
                    values = sidecar.read_text(encoding="ascii").splitlines()
                    duration = float(values[0])
                    # Older markers contain only the duration.
                    if len(values) == 2:
                        precise = float(values[1])
                        if abs(precise - stamp) < 1:
                            stamp = precise
                except (OSError, ValueError, IndexError):
                    pass
            if not threshold <= stamp <= now:
                continue
            if not 0 < duration <= 600:
                duration = SEGMENT_SECONDS
            items.append({"kind": "rolling", "file": path.name, "modified": stamp, "size": size, "duration": duration})
        return items

    def selftest_coverage(self, config, now=None):
        """Read finalized duration markers, never infer coverage from settings."""
        now = time.time() if now is None else now
        start = now - HOURS * 3600
        sources = {}
        for slot in (0, 1):
            if config.get(f"rewind{slot}") != "yes":
                continue
            entity = (f"camera.tiny_liveboard_direct_{slot}" if configured_stream(config, slot)
                      else config.get(f"camera{slot}"))
            if isinstance(entity, str) and re.fullmatch(r"camera\.[a-z0-9_]{1,120}", entity):
                sources[slot + 1] = entity.replace(".", "_")
        if not sources:
            return ("blocked", "archive_disabled", [])
        intervals = {source: [] for source in sources.values()}
        used = 0
        for stamp, path, size, source in self._entries():
            used += size
            if source not in intervals or not start - 600 <= stamp <= now:
                continue
            marker = path.with_suffix(".duration")
            if marker.is_symlink():
                continue
            try:
                lines = marker.read_text(encoding="ascii").splitlines()
                duration = float(lines[0])
                if len(lines) == 2:
                    precise = float(lines[1])
                    if abs(precise - stamp) < 1:
                        stamp = precise
            except (OSError, ValueError, IndexError):
                continue
            if 0 < duration <= 600 and stamp < now and stamp + duration > start:
                intervals[source].append((max(stamp, start), min(stamp + duration, now)))
        results = []
        for slot, source in sources.items():
            covered = gap = 0
            end = start
            for left, right in sorted(intervals[source]):
                gap = max(gap, left - end)
                covered += max(0, right - max(left, end))
                end = max(end, right)
            gap = max(gap, now - end)
            results.append({"slot": slot, "coverage_seconds": int(covered),
                            "max_gap_seconds": math.ceil(gap),
                            "archive_bytes": used, "shared_quota_bytes": self.quota})
        near_complete = all(row["coverage_seconds"] >= HOURS * 3600 - 120
                            and row["max_gap_seconds"] <= 90 for row in results)
        if len(set(sources.values())) < 2:
            return ("blocked", "two_archives_required", results)
        if not any(row["coverage_seconds"] for row in results):
            return ("blocked", "no_finalized_evidence", results)
        if not near_complete:
            return ("failed", "insufficient_coverage", results)
        return ("passed", "measured_coverage", results)

    async def save_range(self, entity, start, end):
        if not 1 <= end - start <= 300:
            raise MediaError("Vælg mellem 1 sekund og 5 minutter på tidslinjen.")
        rows = await self.hass.async_add_executor_job(self.listing, entity)
        first = next((index for index in range(len(rows) - 1, -1, -1)
                      if rows[index]["modified"] <= start < rows[index]["modified"] + rows[index]["duration"]), None)
        if first is None:
            raise MediaError("Der er ingen optagelse ved det valgte starttidspunkt.")
        start_offset = start - rows[first]["modified"]
        filenames = [rows[first]["file"]]
        covered = rows[first]["modified"] + rows[first]["duration"]
        for row in rows[first + 1:]:
            if covered >= end:
                break
            if abs(row["modified"] - covered) > 0.001:
                break
            filenames.append(row["file"])
            covered = row["modified"] + row["duration"]
        if covered + 0.001 < end:
            raise MediaError("Den valgte periode går over et hul i optagelserne eller er endnu ikke gemt.")
        return await self.media.save_clip("rolling", filenames[0], start_offset,
                                         start_offset + (end - start), filenames[1:])

    def maintain_if_present(self):
        if self.folder.is_dir() and not self.folder.is_symlink() and not self.media.root.is_symlink():
            self._maintain()

    def _maintain(self, check_pending=False):
        if self.media.root.is_symlink() or self.folder.is_symlink():
            raise MediaError("Ugyldigt mappevalg til tilbagespoling.")
        self.folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        now = time.time()
        threshold = now - HOURS * 3600
        with self.media.file_lock:
            # Both recorders share one budget. Unfinished runs also use real space.
            pending = 0
            for path in self.folder.glob("*.part"):
                if not REWIND_NAME.fullmatch(path.with_suffix(".mp4").name) or path.is_symlink():
                    continue
                try:
                    stat = path.stat()
                    if stat.st_mtime < now - 600:
                        path.unlink()
                    else:
                        pending += stat.st_size
                except FileNotFoundError:
                    continue
            if pending > self.quota:
                return False
            free = shutil.disk_usage(self.folder).free
            # Recount the entire archive at each publication. Between segments,
            # inspect only growing files unless the disk or quota is under pressure.
            if (check_pending and self._finalized_bytes is not None and free >= RESERVE
                    and pending + self._finalized_bytes <= self.quota):
                return True
            rows = self._entries()
            total = pending + sum(row[2] for row in rows)
            for stamp, path, size, _camera in rows:
                if stamp >= threshold and total <= self.quota and free >= RESERVE:
                    break
                if path.name in self.media.clipping:
                    continue
                try:
                    path.unlink()
                except OSError:
                    continue
                total -= size
                path.with_suffix(".duration").unlink(missing_ok=True)
                # A reader may still hold the deleted file open.
                free = shutil.disk_usage(self.folder).free
            self._finalized_bytes = total - pending
            return free >= RESERVE and total <= self.quota

    def _discard_pending(self, run):
        if self.folder.is_symlink() or self.media.root.is_symlink():
            return
        with self.media.file_lock:
            for path in self.folder.glob(f"*_{run}_rewind.part"):
                if REWIND_NAME.fullmatch(path.with_suffix(".mp4").name) and not path.is_symlink():
                    path.unlink(missing_ok=True)

    def _publish(self, row, run, origin):
        path = self.folder / Path(row[0]).name
        match = REWIND_NAME.fullmatch(path.with_suffix(".mp4").name)
        if not match or match[3] != run or path.suffix != ".part" or len(row) != 3:
            raise MediaError("Ugyldigt arkivsegment.")
        start, end = float(row[1]), float(row[2])
        if not math.isfinite(start) or not 0 < end - start <= 600:
            raise MediaError("Ugyldig segmentlængde.")
        # FFmpeg opens the next file at a keyframe. Derive the timeline from
        # its CSV timestamps, independent of write delays and whole-second names.
        if origin is None:
            origin = segment_time(match) - start
        stamp = origin + start
        name = datetime.fromtimestamp(stamp, timezone.utc).strftime("%Y%m%d_%H%M%S")
        final = self.folder / f"{match[1]}_{name}_{run}_rewind.mp4"
        with self.media.file_lock:
            if path.is_symlink() or not path.is_file() or not path.stat().st_size or final.exists():
                raise MediaError("Ugyldig videofil.")
            if not self._maintain():
                return None
            marker = final.with_suffix(".duration")
            with marker.open("x", encoding="ascii") as handle:
                handle.write(f"{end - start}\n{stamp}")
            try:
                path.replace(final)
                self._finalized_bytes += final.stat().st_size
            except OSError:
                marker.unlink(missing_ok=True)
                raise
        return origin

    async def _record(self, entity, source_override):
        prefix = entity.replace(".", "_")
        while True:
            worker = run = origin = None
            try:
                if not await self.hass.async_add_executor_job(self._maintain):
                    self.states[entity] = "Mangler lagerplads"
                    await asyncio.sleep(45)
                    continue
                source = await self.media.resolve_source(entity, source_override)
                if not source:
                    raise MediaError("Kameraet leverede ingen stream.")
                binary = await self.media.ffmpeg()
                run = uuid4().hex[:8]
                output = self.folder / f"{prefix}_%Y%m%d_%H%M%S_{run}_rewind.part"
                self.states[entity] = "Optager · gemmer cirka hvert minut"
                worker = await asyncio.create_subprocess_exec(
                    binary, "-hide_banner", "-loglevel", "error", "-nostdin", *ffmpeg_input(source),
                    "-map", "0:v:0", "-c:v", "copy", "-an", "-f", "segment",
                    "-segment_time", str(SEGMENT_SECONDS), "-reset_timestamps", "1",
                    "-strftime", "1", "-segment_format", "mp4", "-segment_list_type", "csv",
                    "-segment_list", "pipe:1", str(output),
                    stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL,
                    env={**os.environ, "TZ": "UTC"},
                )
                deadline = time.monotonic() + 180
                while True:
                    try:
                        line = await asyncio.wait_for(worker.stdout.readline(), CHECK_SECONDS)
                    except TimeoutError:
                        if time.monotonic() >= deadline:
                            raise
                        if not await self.hass.async_add_executor_job(self._maintain, True):
                            self.states[entity] = "Mangler lagerplads"
                            break
                        continue
                    if not line:
                        break
                    row = next(csv.reader([line.decode("utf-8", "replace")]), [])
                    if not row:
                        continue
                    origin = await self.hass.async_add_executor_job(self._publish, row, run, origin)
                    if origin is None:
                        self.states[entity] = "Mangler lagerplads"
                        break
                    deadline = time.monotonic() + 180
                if self.states[entity].startswith("Optager"):
                    self.states[entity] = "Stream afbrudt · prøver igen"
            except (MediaError, OSError, ValueError, TimeoutError, OverflowError, csv.Error):
                self.states[entity] = "Stream utilgængelig · prøver igen"
            finally:
                if worker is not None:
                    await kill_process(worker)
                if run:
                    try:
                        await self.hass.async_add_executor_job(self._discard_pending, run)
                    except OSError:
                        self.states[entity] = "Mangler lagerplads"
            await asyncio.sleep(RETRY_SECONDS)
