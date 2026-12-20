"""Administrator-controlled local camera media capture."""
import asyncio
import shutil
import time
import re
import threading
import tempfile
import logging
from urllib.parse import urlsplit
from pathlib import Path
from datetime import datetime, timedelta, timezone
from uuid import uuid4

_LOGGER = logging.getLogger(__name__)

MEDIA_FILENAME = re.compile(r"[a-zA-Z0-9_]{1,230}\.(jpg|png|mp4)")
MEDIA_KINDS = ("snapshots", "recordings")
async def async_get_image(hass, entity):
    from homeassistant.components.camera import async_get_image as capture
    return await capture(hass, entity)
async def async_get_stream_source(hass, entity):
    from homeassistant.components.camera import async_get_stream_source as resolve
    return await resolve(hass, entity)

class MediaError(Exception):
    """A camera error with a fixed, safe message for the dashboard."""


def ffmpeg_input(source):
    scheme = urlsplit(source).scheme.lower()
    if scheme in ("rtsp", "rtsps"):
        return ["-rtsp_transport", "tcp", "-timeout", "12000000", "-i", source]
    if scheme in ("http", "https"):
        return ["-rw_timeout", "12000000", "-i", source]
    return ["-i", source]


async def kill_process(proc):
    if proc.returncode is None:
        try:
            proc.kill()
        except ProcessLookupError:
            pass
    await proc.wait()


class MediaEngine:
    def __init__(self, hass):
        self.hass = hass
        self.root = Path(hass.config.path(".tiny_liveboard_media"))
        self.upload = None
        self.jobs = {}
        self.buffers = {}
        self.started = {}
        self.finalizing = set()
        self.file_lock = threading.RLock()
        self.recording_locks = {}
        self.starting = set()
        self.source_locks = {}
        self.captures = set()
        self.recording_errors = {}
        self.snapshot_slots = asyncio.Semaphore(2)
        self.thumbnail_slots = asyncio.Semaphore(1)
        self.validation_slots = asyncio.Semaphore(2)
        self.clip_lock = asyncio.Lock()
        self.clipping = set()

    def migrate(self):
        """Move existing captures out of the shared Home Assistant media source."""
        legacy = Path("/media/tiny_liveboard")
        if legacy.is_symlink():
            return
        for kind in MEDIA_KINDS:
            source = legacy / kind
            if not source.is_dir() or source.is_symlink():
                continue
            target = self.root / kind
            target.mkdir(parents=True, exist_ok=True, mode=0o700)
            if target.is_symlink():
                raise ValueError("Invalid media storage directory")
            for item in source.iterdir():
                name = item.name.removesuffix(".lock")
                if item.is_symlink() or not item.is_file() or not MEDIA_FILENAME.fullmatch(name):
                    continue
                destination = target / item.name
                if not destination.exists():
                    shutil.move(item, destination)

    def file(self, kind, name):
        if kind not in (*MEDIA_KINDS, "rolling") or not MEDIA_FILENAME.fullmatch(name):
            raise ValueError("Invalid media file")
        folder = self.root / kind
        path = folder / name
        if self.root.is_symlink() or folder.is_symlink() or path.is_symlink() or not path.is_file():
            raise ValueError("Media unavailable")
        return path

    def active_files(self):
        active = {path.name for _, path in self.jobs.values()}
        return active | {Path(name).stem + "_pre.mp4" for name in active} | self.finalizing

    def playback_file(self, kind, name):
        with self.file_lock:
            if name in self.active_files():
                raise ValueError("Recording active")
            return self.file(kind, name)

    def destination(self, entity, kind, suffix, when=None):
        folder = self.root / kind
        folder.mkdir(parents=True, exist_ok=True, mode=0o700)
        if self.root.is_symlink() or folder.is_symlink():
            raise ValueError("Invalid media storage directory")
        if shutil.disk_usage(folder).free < 512 * 1024**2:
            raise ValueError("Insufficient free disk space")
        name = entity.replace(".", "_") + "_" + (when or datetime.now(timezone.utc)).strftime("%Y%m%d_%H%M%S") + "_" + uuid4().hex[:8]
        return folder / (name + suffix)

    async def resolve_source(self, entity, override=None):
        if override:
            return override
        lock = self.source_locks.setdefault(entity, asyncio.Lock())
        async with lock:
            state = self.hass.states.get(entity)
            if state is None or state.state in ("unknown", "unavailable"):
                raise MediaError("Home Assistant-kameraet er utilgængeligt.")
            try:
                return await asyncio.wait_for(async_get_stream_source(self.hass, entity), 12)
            except TimeoutError as err:
                raise MediaError("Home Assistant-kameraet svarede ikke med en streamadresse.") from err
            except Exception as err:
                raise MediaError("Home Assistant-kameraets streamadresse kunne ikke hentes.") from err

    async def ffmpeg(self):
        binary = await self.hass.async_add_executor_job(shutil.which, "ffmpeg")
        if not binary:
            raise MediaError("FFmpeg mangler i Home Assistant-miljøet.")
        return binary

    async def remove_file(self, path):
        await self.hass.async_add_executor_job(lambda: path.unlink(missing_ok=True))

    async def snapshot(self, entity, source=None):
        if entity in self.jobs or entity in self.captures or self.snapshot_slots.locked():
            raise MediaError("Kameraet optager eller er optaget af en anden handling.")
        self.captures.add(entity)
        try:
            async with self.snapshot_slots:
                return await self._snapshot(entity, source)
        finally:
            self.captures.discard(entity)

    async def queue_upload(self, path):
        if self.upload is not None:
            try:
                return await self.upload(path)
            except Exception as error:
                _LOGGER.debug("Could not queue Drive upload (%s)", type(error).__name__)
                return "queue_unavailable"
        return ""

    async def _snapshot(self, entity, override):
        source = await self.resolve_source(entity, override)
        if not source:
            # Snapshot-only cameras have no FFmpeg stream. Leave their reader
            # lifecycle to HA and never call it concurrently for this entity.
            try:
                image = await async_get_image(self.hass, entity)
            except Exception as err:
                raise MediaError("Home Assistant kunne ikke hente et billede fra kameraet.") from err
            content = image.content
            if not content or len(content) > 16 * 1024**2:
                raise MediaError("Kameraet returnerede et tomt eller for stort billede.")
            suffix = ".png" if image.content_type == "image/png" else ".jpg"
            path = await self.hass.async_add_executor_job(self.destination, entity, "snapshots", suffix)
            await self.hass.async_add_executor_job(path.write_bytes, content)
            return {"file": path.name, "drive": await self.queue_upload(path)}

        ffmpeg = await self.ffmpeg()
        path = await self.hass.async_add_executor_job(self.destination, entity, "snapshots", ".jpg")
        for attempt in range(1 if override else 2):
            if attempt:
                source = await self.resolve_source(entity)
                if not source:
                    break
            proc = await asyncio.create_subprocess_exec(
                ffmpeg, "-nostdin", "-loglevel", "error", *ffmpeg_input(source),
                "-frames:v", "1", "-y", str(path),
                stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL,
            )
            saved = False
            try:
                result = await asyncio.wait_for(proc.wait(), 18)
                if result == 0 and await self.hass.async_add_executor_job(
                    lambda: path.is_file() and path.stat().st_size > 0
                ):
                    saved = True
                    return {"file": path.name, "drive": await self.queue_upload(path)}
            except TimeoutError:
                pass
            finally:
                await kill_process(proc)
                if not saved:
                    await self.remove_file(path)
        raise MediaError("Kameraets stream leverede intet billede. Kontrollér kilden i Home Assistant eller go2rtc.")

    async def _read_progress(self, proc, ready):
        """One reader owns FFmpeg's stdout until the process ends."""
        try:
            async for line in proc.stdout:
                if line.startswith(b"frame=") and line.strip()[6:].isdigit() and int(line[6:]) > 0:
                    if not ready.done():
                        ready.set_result(True)
        finally:
            if not ready.done():
                ready.set_result(False)

    async def start(self, entity, minutes, source_override=None):
        lock = self.recording_locks.setdefault(entity, asyncio.Lock())
        if entity in self.captures or entity in self.jobs or lock.locked():
            raise MediaError("Kameraet optager eller tager et billede.")
        if len(self.jobs.keys() | self.starting) >= 2:
            raise MediaError("Der kan højst køre to optagelser samtidigt.")
        self.captures.add(entity)
        self.starting.add(entity)
        self.recording_errors.pop(entity, None)
        try:
            async with lock:
                return await self._start(entity, minutes, source_override)
        finally:
            self.starting.discard(entity)
            self.captures.discard(entity)

    async def _start(self, entity, minutes, source_override):
        ffmpeg = await self.ffmpeg()
        path = await self.hass.async_add_executor_job(self.destination, entity, "recordings", ".mp4")
        with self.file_lock:
            self.finalizing.add(path.name)
        try:
            for _ in range(1 if source_override else 2):
                source = await self.resolve_source(entity, source_override)
                if not source:
                    raise MediaError("Kameraet har ingen optagelig streamadresse i Home Assistant.")
                proc = await asyncio.create_subprocess_exec(
                    ffmpeg, "-hide_banner", "-loglevel", "error", "-nostdin", "-progress", "pipe:1",
                    *ffmpeg_input(source), "-map", "0:v:0", "-c:v", "copy", "-an",
                    "-t", str(minutes * 60), "-fs", str(512 * 1024**2),
                    "-movflags", "+frag_keyframe+empty_moov", "-y", str(path),
                    stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.DEVNULL,
                )
                ready = asyncio.get_running_loop().create_future()
                reader = asyncio.create_task(self._read_progress(proc, ready))
                started = False
                try:
                    started = await asyncio.wait_for(ready, 18)
                except TimeoutError:
                    pass
                finally:
                    if not started:
                        await kill_process(proc)
                        await reader
                        await self.remove_file(path)
                if not started:
                    continue
                with self.file_lock:
                    self.jobs[entity] = (proc, path)
                    self.started[entity] = time.monotonic()
                self.hass.async_create_task(self.watch(entity, proc, path, minutes, reader))
                try:
                    await self.save_preroll(entity, path)
                except Exception:
                    _LOGGER.warning("Pre-recording export failed")
                return {"recording": True}
            raise MediaError("Optagelsen fik ingen videobilleder. Kontrollér kameraets stream eller go2rtc.")
        finally:
            with self.file_lock:
                self.finalizing.discard(path.name)

    async def has_video(self, path):
        if not await self.hass.async_add_executor_job(lambda: path.is_file() and path.stat().st_size > 0):
            return False
        ffmpeg = await self.ffmpeg()
        proc = await asyncio.create_subprocess_exec(
            ffmpeg, "-nostdin", "-loglevel", "error", "-progress", "pipe:1",
            "-i", str(path), "-map", "0:v:0", "-frames:v", "1", "-f", "null", "-",
            stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL,
        )
        ready = asyncio.get_running_loop().create_future()
        reader = asyncio.create_task(self._read_progress(proc, ready))
        try:
            result = await asyncio.wait_for(proc.wait(), 12)
            return result == 0 and await ready
        except TimeoutError:
            return False
        finally:
            await kill_process(proc)
            await reader

    async def verify_playback(self, kind, name):
        path = await self.hass.async_add_executor_job(self.playback_file, kind, name)
        if kind not in ("recordings", "rolling"):
            return
        async with self.validation_slots:
            if not await self.has_video(path):
                raise MediaError("Filen indeholder ingen afspillelige videobilleder.")

    async def save_clip(self, kind, name, start, end, following=()):
        match = re.fullmatch(r"(camera_[a-z0-9_]+)_(\d{8}_\d{6})_[a-f0-9]{8}(?:_pre|_rewind)?\.mp4", name)
        if not match or kind not in ("recordings", "rolling") or start < 0 or not 1 <= end - start <= 300:
            raise MediaError("Vælg et klip mellem 1 sekund og 5 minutter.")
        if self.clip_lock.locked():
            raise MediaError("Der gemmes allerede et klip. Prøv igen om lidt.")
        names = (name, *following)
        if len(names) > 10 or following and kind != "rolling":
            raise MediaError("Markér et kortere udsnit af arkivet.")
        if any(not re.fullmatch(match[1] + r"_\d{8}_\d{6}_[a-f0-9]{8}_rewind\.mp4", part)
               for part in following):
            raise MediaError("Alle segmenter skal være fra samme kamera.")
        async with self.clip_lock:
            def reserve_source():
                with self.file_lock:
                    paths = [self.playback_file(kind, filename) for filename in names]
                    self.clipping.update(names)
                    return paths

            reserved = asyncio.ensure_future(self.hass.async_add_executor_job(reserve_source))
            temporary = playlist = None
            try:
                sources = await asyncio.shield(reserved)
                when = datetime.strptime(match[2], "%Y%m%d_%H%M%S").replace(tzinfo=timezone.utc) + timedelta(seconds=start)
                target = await self.hass.async_add_executor_job(self.destination, match[1], "recordings", ".mp4", when)
                temporary = target.with_suffix(".part")
                binary = await self.ffmpeg()
                if len(sources) == 1:
                    seek = ["-ss", str(start), "-i", str(sources[0])]
                else:
                    def create_playlist():
                        with tempfile.NamedTemporaryFile(mode="w", encoding="ascii", dir=sources[0].parent,
                                                         prefix=".clip-", suffix=".ffconcat", delete=False) as handle:
                            handle.write("ffconcat version 1.0\n")
                            for path in sources:
                                handle.write(f"file {path.name}\n")
                            return Path(handle.name)
                    playlist = await self.hass.async_add_executor_job(create_playlist)
                    seek = ["-f", "concat", "-safe", "1", "-protocol_whitelist", "file",
                            "-i", str(playlist), "-ss", str(start)]
                proc = await asyncio.create_subprocess_exec(
                    binary, "-nostdin", "-loglevel", "error", "-threads", "2", "-progress", "pipe:1", *seek,
                    "-t", str(end-start), "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "libx264",
                    "-preset", "ultrafast", "-crf", "23", "-threads", "2", "-pix_fmt", "yuv420p",
                    "-maxrate", "5M", "-bufsize", "10M", "-c:a", "aac", "-b:a", "128k",
                    "-movflags", "+faststart", "-f", "mp4", str(temporary),
                    stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL,
                )
                try:
                    progress, _ = await asyncio.wait_for(proc.communicate(), 180)
                finally:
                    await kill_process(proc)
                # FFmpeg can exit successfully on early EOF. Never publish a
                # truncated clip just because it has one decodable frame.
                times = re.findall(rb"^out_time_us=(\d+)$", progress, re.MULTILINE)
                if (proc.returncode or not times or int(times[-1]) / 1_000_000 < end - start - 0.25
                        or not await self.has_video(temporary)):
                    raise MediaError("Den markerede del kunne ikke gemmes som video.")
                await self.hass.async_add_executor_job(temporary.replace, target)
                return {"file": target.name, "drive": await self.queue_upload(target)}
            finally:
                if not reserved.done():
                    await asyncio.gather(reserved, return_exceptions=True)
                with self.file_lock:
                    self.clipping.difference_update(names)
                for pending in (temporary, playlist):
                    if pending is not None:
                        await self.remove_file(pending)

    async def _finalize(self, entity, path):
        try:
            await self.merge_preroll(path)
            if await self.has_video(path):
                return {"recording": False, "file": path.name, "drive": await self.queue_upload(path)}
            await self.remove_file(path)
            error = "Optagelsen indeholdt ingen afspillelige videobilleder."
        except Exception:
            error = "Kunne ikke kontrollere optagelsen."
            await self.remove_file(path)
        finally:
            with self.file_lock:
                self.jobs.pop(entity, None)
                self.started.pop(entity, None)
        self.recording_errors[entity] = error
        return {"recording": False, "error": error}

    async def watch(self, entity, proc, path, minutes, reader):
        try:
            await asyncio.wait_for(proc.wait(), minutes * 60 + 30)
        except TimeoutError:
            if self.jobs.get(entity, (None,))[0] is proc:
                await self.stop(entity, expected=proc)
        else:
            async with self.recording_locks[entity]:
                if self.jobs.get(entity, (None,))[0] is proc:
                    await self._finalize(entity, path)
        finally:
            await reader

    async def stop(self, entity, expected=None):
        if entity in self.starting and not expected:
            raise MediaError("Vent til kameraet har startet optagelsen.")
        async with self.recording_locks.setdefault(entity, asyncio.Lock()):
            job = self.jobs.get(entity)
            if not job or (expected is not None and job[0] is not expected):
                return {"recording": False, "error": self.recording_errors.get(entity)}
            proc, path = job
            if proc.returncode is None:
                try:
                    proc.terminate()
                except ProcessLookupError:
                    pass
                try:
                    await asyncio.wait_for(proc.wait(), 10)
                except TimeoutError:
                    await kill_process(proc)
            return await self._finalize(entity, path)

    async def close(self):
        for entity in list(self.buffers):
            await self.stop_buffer(entity)
        for entity in list(self.jobs):
            await self.stop(entity)

    def list_files(self, limit=500):
        with self.file_lock:
            return self._list_files(limit)

    def _list_files(self, limit):
        active = self.active_files()
        result = []
        for kind in ("snapshots", "recordings"):
            folder = self.root / kind
            if self.root.is_symlink() or folder.is_symlink() or not folder.is_dir():
                continue
            for path in folder.iterdir():
                if path.is_symlink() or not path.is_file() or not MEDIA_FILENAME.fullmatch(path.name) or path.name in active:
                    continue
                stat = path.stat()
                label_path = path.with_suffix(path.suffix + ".label")
                label = ""
                if not label_path.is_symlink() and label_path.is_file():
                    try:
                        with label_path.open("rb") as handle:
                            label = handle.read(640).decode("utf-8")
                    except (OSError, UnicodeDecodeError):
                        pass
                result.append({"kind": kind, "file": path.name, "label": label,
                               "size": stat.st_size, "modified": stat.st_mtime,
                               "locked": path.with_suffix(path.suffix + ".lock").is_file()})
        return {"items": sorted(result, key=lambda x: x["modified"], reverse=True)[:limit], "bytes": sum(x["size"] for x in result)}

    def delete_file(self, kind, name):
        with self.file_lock:
            self._delete_file(kind, name)

    def _delete_file(self, kind, name):
        if kind not in ("snapshots", "recordings") or not re.fullmatch(r"[a-zA-Z0-9_]+\.(jpg|png|mp4)", name):
            raise ValueError("Invalid media file")
        if name in self.clipping or name in self.finalizing or any(name in (path.name,path.stem+'_pre.mp4') for _, path in self.jobs.values()):
            raise ValueError("Recording active")
        path = self.file(kind, name)
        if path.with_suffix(path.suffix + ".lock").exists():
            raise ValueError("Media is locked")
        path.unlink()
        path.with_suffix(path.suffix + ".label").unlink(missing_ok=True)

    def cleanup(self, days):
        cutoff = time.time() - days * 86400
        count = 0
        for item in self.list_files(None)["items"]:
            if item["modified"] < cutoff and not item["locked"]:
                try:
                    self.delete_file(item["kind"], item["file"])
                    count += 1
                except (ValueError, FileNotFoundError):
                    continue
        return count

    def enforce_quota(self, max_bytes):
        listing = self.list_files(None)
        total = listing["bytes"]
        removed = 0
        for item in reversed(listing["items"]):
            if total <= max_bytes:
                break
            if item["locked"]:
                continue
            try:
                self.delete_file(item["kind"], item["file"])
                total -= item["size"]
                removed += 1
            except (ValueError, OSError):
                continue
        return {"bytes": total, "removed": removed, "over_limit": total > max_bytes}

    def rename_label(self, kind, name, label):
        label = label.strip()
        if len(label) > 120 or any(ord(char) < 32 or ord(char) == 127 for char in label):
            raise ValueError("Invalid media label")
        with self.file_lock:
            if name in self.active_files():
                raise ValueError("Recording active")
            path = self.file(kind, name)
            marker = path.with_suffix(path.suffix + ".label")
            if not label:
                marker.unlink(missing_ok=True)
                return {"label": ""}
            with tempfile.NamedTemporaryFile(dir=path.parent, prefix=".label-", delete=False) as handle:
                pending = Path(handle.name)
                try:
                    handle.write(label.encode("utf-8"))
                    handle.close()
                    pending.replace(marker)
                finally:
                    pending.unlink(missing_ok=True)
            return {"label": label}

    def set_locked(self, kind, name, locked):
        with self.file_lock:
            if kind not in ("snapshots", "recordings") or not re.fullmatch(r"[a-zA-Z0-9_]+\.(jpg|png|mp4)", name):
                raise ValueError("Invalid media file")
            path = self.file(kind, name)
            marker = path.with_suffix(path.suffix + ".lock")
            if marker.is_symlink():
                raise ValueError("Invalid media marker")
            if locked:
                marker.touch(exist_ok=True)
            else:
                marker.unlink(missing_ok=True)
            return {"locked": locked}

    async def start_buffer(self, entity, seconds, source_override=None):
        await self.stop_buffer(entity)
        if not seconds:
            return
        source = await self.resolve_source(entity, source_override)
        ffmpeg = await self.hass.async_add_executor_job(shutil.which, "ffmpeg")
        if not source or not ffmpeg:
            raise ValueError("Buffer source unavailable")
        folder = tempfile.TemporaryDirectory(prefix="tiny-motion-")
        try:
            proc = await asyncio.create_subprocess_exec(ffmpeg,"-nostdin","-loglevel","error",*ffmpeg_input(source),"-map","0:v:0","-an","-vf","scale=640:-2","-c:v","libx264","-preset","ultrafast","-b:v","600k","-maxrate","800k","-bufsize","800k","-force_key_frames","expr:gte(t,n_forced*2)","-f","hls","-hls_time","2","-hls_list_size",str((seconds+1)//2),"-hls_flags","delete_segments+omit_endlist","-hls_segment_filename",folder.name+"/part%09d.ts",folder.name+"/index.m3u8",stdout=asyncio.subprocess.DEVNULL,stderr=asyncio.subprocess.DEVNULL)
        except BaseException:
            folder.cleanup()
            raise
        self.buffers[entity]=(proc,folder,seconds)

    async def stop_buffer(self, entity):
        job=self.buffers.pop(entity,None)
        if not job:
            return
        proc,folder,_=job
        if proc.returncode is None:
            try:
                proc.kill()
            except ProcessLookupError:
                pass
            await proc.wait()
        await self.hass.async_add_executor_job(folder.cleanup)

    async def save_preroll(self, entity, recording):
        job=self.buffers.get(entity)
        if not job:
            return
        proc,folder,seconds=job
        if proc.returncode is not None:
            return
        def collect():
            root=Path(folder.name)
            try:
                names=[line.strip() for line in (root/"index.m3u8").read_text().splitlines() if re.fullmatch(r"part[0-9]+\.ts",line.strip())]
                return b"".join((root/name).read_bytes() for name in names[-((seconds+1)//2):])
            except OSError:
                return b""
        data=await self.hass.async_add_executor_job(collect)
        if not data or len(data)>16*1024**2:
            return
        ffmpeg=await self.hass.async_add_executor_job(shutil.which,"ffmpeg")
        if not ffmpeg:
            return
        target=recording.with_name(recording.stem+"_pre.mp4")
        worker=await asyncio.create_subprocess_exec(ffmpeg,"-nostdin","-loglevel","error","-f","mpegts","-i","pipe:0","-c","copy","-movflags","+faststart",str(target),stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.DEVNULL,stderr=asyncio.subprocess.DEVNULL)
        try:
            await asyncio.wait_for(worker.communicate(data),15)
        finally:
            if worker.returncode is None:
                worker.kill()
                await worker.wait()
            if worker.returncode:
                await self.hass.async_add_executor_job(lambda:target.unlink(missing_ok=True))

    async def merge_preroll(self, path):
        pre = path.with_name(path.stem+"_pre.mp4")
        tmp = path.with_name(path.stem+"_merge.tmp")
        with self.file_lock:
            self.finalizing.update((path.name, pre.name))
        worker = None
        try:
            def ready():
                return all(p.is_file() and not p.is_symlink() and p.stat().st_size > 0 for p in (pre,path)) and shutil.disk_usage(path.parent).free > 512*1024**2 and not any(p.with_suffix(p.suffix+".lock").exists() for p in (pre,path))
            if not await self.hass.async_add_executor_job(ready):
                return
            ffmpeg = await self.hass.async_add_executor_job(shutil.which,"ffmpeg")
            if not ffmpeg:
                return
            # Normalize dimensions, sample aspect ratio, frame rate and timestamps.
            graph = "[0:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,setpts=PTS-STARTPTS[a];[1:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=25,setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[out]"
            worker = await asyncio.create_subprocess_exec(ffmpeg,"-nostdin","-loglevel","error","-y","-i",str(pre),"-i",str(path),"-filter_complex",graph,"-map","[out]","-c:v","libx264","-preset","ultrafast","-crf","23","-threads","2","-pix_fmt","yuv420p","-movflags","+faststart","-f","mp4",str(tmp),stdout=asyncio.subprocess.DEVNULL,stderr=asyncio.subprocess.DEVNULL)
            await asyncio.wait_for(worker.wait(),900)
            if worker.returncode:
                raise ValueError("FFmpeg merge failed")
            def commit():
                with self.file_lock:
                    if not tmp.is_file() or tmp.stat().st_size == 0 or any(p.with_suffix(p.suffix+".lock").exists() for p in (pre,path)):
                        return
                    tmp.replace(path)
                    pre.unlink(missing_ok=True)
            await self.hass.async_add_executor_job(commit)
        except Exception:
            _LOGGER.warning("Recording merge failed; retaining original clips")
        finally:
            if worker is not None and worker.returncode is None:
                try:
                    worker.kill()
                except ProcessLookupError:
                    pass
                await worker.wait()
            await self.hass.async_add_executor_job(lambda:tmp.unlink(missing_ok=True))
            with self.file_lock:
                self.finalizing.difference_update((path.name, pre.name))

    async def thumbnail(self, name, kind="recordings"):
        if self.thumbnail_slots.locked():
            raise ValueError("Thumbnail worker busy")
        async with self.thumbnail_slots:
            return await self._thumbnail(name, kind)

    async def _thumbnail(self, name, kind):
        if not re.fullmatch(r"[a-zA-Z0-9_]+\.mp4", name):
            raise ValueError("Invalid recording")
        source = await self.hass.async_add_executor_job(self.playback_file, kind, name)
        ffmpeg = await self.hass.async_add_executor_job(shutil.which,"ffmpeg")
        if not ffmpeg:
            raise ValueError("FFmpeg unavailable")
        proc = await asyncio.create_subprocess_exec(ffmpeg,"-nostdin","-loglevel","error","-i",str(source),"-frames:v","1","-vf","scale=320:-2","-f","image2pipe","-vcodec","mjpeg","pipe:1",stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL)
        try:
            output,_ = await asyncio.wait_for(proc.communicate(),15)
            if proc.returncode or not output or len(output)>512*1024:
                raise ValueError("Thumbnail unavailable")
            import base64
            return {"image":"data:image/jpeg;base64,"+base64.b64encode(output).decode("ascii")}
        finally:
            if proc.returncode is None:
                proc.kill()
                await proc.wait()

def configured_stream(cfg, slot):
    value = cfg.get("captureRtsp"+str(slot),"")
    if not isinstance(value, str) or not value or len(value) > 2048 or any(ord(c) < 32 for c in value):
        return None
    try:
        parsed = urlsplit(value)
        parsed.port
    except ValueError:
        return None
    if parsed.scheme not in ("rtsp","rtsps") or not parsed.hostname:
        return None
    return value
