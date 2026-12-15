"""Low-resolution motion analysis using FFmpeg, without Python image dependencies."""
import asyncio
import shutil
import time
import re
from collections import deque
from homeassistant.helpers.storage import Store
from .media import configured_stream, ffmpeg_input
import json
import logging
import math

HISTORY_SECONDS = 86400
HISTORY_PER_KIND = 4096
HISTORY_TOTAL = 16384

def prune_history(items, now):
    """Keep recent valid events, with independent camera/type budgets."""
    valid = [item for item in items if isinstance(item, dict)
             and isinstance(item.get("camera"), str)
             and type(item.get("time")) in (int, float)
             and math.isfinite(item["time"])
             and now - HISTORY_SECONDS <= item["time"] <= now]
    counts = {}
    result = []
    for item in sorted(valid, key=lambda x: x["time"], reverse=True):
        key = (item["camera"], "person" if item.get("kind") == "person" else "motion")
        if counts.get(key, 0) >= HISTORY_PER_KIND:
            continue
        counts[key] = counts.get(key, 0) + 1
        result.append(item)
        if len(result) >= HISTORY_TOTAL:
            break
    return list(reversed(result))

_LOGGER = logging.getLogger(__name__)

def motion_level(previous, current, mask=None):
    if not previous or len(previous) != len(current):
        return 0.0
    indices = mask if mask is not None else range(len(current))
    return 100 * sum(abs(previous[i]-current[i]) >= 25 for i in indices) / max(1,len(indices))

class MotionEngine:
    def __init__(self, hass, media):
        self.hass, self.media = hass, media
        self.tasks = []
        self.person_unsub = None
        self.history = deque(maxlen=HISTORY_TOTAL)
        self.owned = {}
        self.store = Store(hass, 1, 'tiny_liveboard_motion', private=True, atomic_writes=True)
        self.loaded = False

    def record_event(self, item):
        self.history = deque(prune_history([*self.history, item], time.time()), maxlen=HISTORY_TOTAL)
        self.store.async_delay_save(lambda: {"items": self.recent_history()}, 5)

    def recent_history(self):
        return prune_history(self.history, time.time())

    async def configure(self, cfg):
        await self.close()
        if not self.loaded:
            self.history.extend(prune_history((await self.store.async_load() or {}).get('items', []), time.time()))
            self.loaded = True
        persons = {}
        for i in range(2):
            sensor = cfg.get(f"motionPersonSensor{i}", "")
            entity = f"camera.tiny_liveboard_direct_{i}" if configured_stream(cfg, i) else cfg.get(f"camera{i}", "")
            if re.fullmatch(r"binary_sensor\.[a-z0-9_]+", sensor or "") and re.fullmatch(r"camera\.[a-z0-9_]+", entity or ""):
                persons.setdefault(sensor, set()).add(entity)
        if persons:
            from homeassistant.core import callback
            from homeassistant.helpers.event import async_track_state_change_event
            @callback
            def person_changed(event):
                old, new = event.data.get("old_state"), event.data.get("new_state")
                if new is None or new.state != "on" or old is None or old.state != "off":
                    return
                for entity in persons.get(event.data.get("entity_id"), ()):
                    self.record_event({"camera": entity, "time": time.time(), "kind": "person"})
            self.person_unsub = async_track_state_change_event(self.hass, list(persons), person_changed)
        seen = set()
        for i in range(2):
            source = configured_stream(cfg, i)
            entity = f"camera.tiny_liveboard_direct_{i}" if source else cfg.get(f"camera{i}", "")
            if cfg.get("motion"+str(i)) == "yes" and re.fullmatch(r"camera\.[a-z0-9_]+", entity or "") and entity not in seen:
                seen.add(entity)
                try:
                    seconds = max(0,min(30,int(cfg.get('motionPre'+str(i),0))))
                    if seconds and cfg.get('motionRecord'+str(i)) == 'yes':
                        self.tasks.append(asyncio.create_task(self.keep_buffer(entity,seconds,source)))
                except (ValueError,TypeError):
                    pass
                external = cfg.get("motionSensor"+str(i), "")
                if cfg.get("motionMethod"+str(i)) == "external" and re.fullmatch(r"binary_sensor\.[a-z0-9_]+", external or ""):
                    self.tasks.append(asyncio.create_task(self.run_external(entity, external, cfg, str(i), source)))
                else:
                    self.tasks.append(asyncio.create_task(self.run(entity, cfg, str(i), source)))

    async def close(self):
        if self.person_unsub is not None:
            self.person_unsub()
            self.person_unsub = None
        for task in self.tasks:
            task.cancel()
        await asyncio.gather(*self.tasks, return_exceptions=True)
        self.tasks.clear()
        for entity in list(self.media.buffers):
            await self.media.stop_buffer(entity)

    async def keep_buffer(self, entity, seconds, source):
        delay = 10
        try:
            while True:
                started = time.monotonic()
                try:
                    await asyncio.wait_for(self.media.start_buffer(entity,seconds,source),30)
                    job=self.media.buffers.get(entity)
                    if job:
                        await job[0].wait()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    _LOGGER.warning("Pre-recording buffer unavailable for %s",entity)
                if time.monotonic() - started > 60:
                    delay = 10
                await asyncio.sleep(delay)
                delay = min(delay * 2, 120)
        finally:
            await self.media.stop_buffer(entity)

    async def run(self, entity, cfg, i, source_override):
        sensor = "binary_sensor.tiny_liveboard_camera_"+str(int(i)+1)+"_motion"
        level_sensor = "sensor.tiny_liveboard_camera_"+str(int(i)+1)+"_motion_level"
        def number(key, default, low, high):
            try:
                return max(low,min(high,int(cfg.get(key+i,default))))
            except (ValueError,TypeError):
                return default
        sensitivity = number("motionSensitivity",65,1,100)
        threshold = 1 + (100-sensitivity)*0.19
        post = number("motionPost",20,5,120)
        fps = number("motionFps",2,1,5)
        mask = zone_mask(cfg.get('motionZones'+i,'[]'), cfg.get('motionExclude'+i,'[]'))
        delay = 10
        try:
            while True:
                proc = None
                try:
                    source = await self.media.resolve_source(entity, source_override)
                    ffmpeg = await self.hass.async_add_executor_job(shutil.which,"ffmpeg")
                    if not source or not ffmpeg:
                        raise ValueError("Stream unavailable")
                    proc = await asyncio.create_subprocess_exec(ffmpeg,"-nostdin","-loglevel","error",*ffmpeg_input(source),"-an","-vf",f"fps={fps},scale=160:90,format=gray","-f","rawvideo","-pix_fmt","gray","pipe:1",stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL)
                    previous = None
                    last = 0
                    hits = 0
                    active = False
                    while True:
                        frame = await asyncio.wait_for(proc.stdout.readexactly(14400),15)
                        delay = 10
                        level = motion_level(previous,frame,mask)
                        bounds = motion_bounds(previous,frame,mask)
                        previous = frame
                        now = time.monotonic()
                        hits = hits+1 if level >= threshold else 0
                        self.hass.states.async_set(level_sensor,round(level,2),{"unit_of_measurement":"%","camera":entity,"bounds":bounds})
                        if hits >= 2:
                            last = now
                            if not active:
                                active = True
                                self.record_event({"camera":entity,"time":time.time(),"level":level})
                                self.hass.bus.async_fire("tiny_liveboard_motion",{"camera":entity,"level":level})
                                self.hass.states.async_set(sensor,"on",{"device_class":"motion","camera":entity})
                                if cfg.get("motionSnapshot"+i) == "yes":
                                    try:
                                        await self.media.snapshot(entity, source_override)
                                    except Exception:
                                        pass
                                if cfg.get("motionRecord"+i) == "yes" and entity not in self.media.jobs:
                                    try:
                                        await self.media.start(entity,30,source_override)
                                        self.owned[entity] = self.media.jobs[entity][0]
                                    except Exception:
                                        pass
                        if active and now-last >= post:
                            active = False
                            self.hass.states.async_set(sensor,"off",{"device_class":"motion","camera":entity})
                            await self.stop_owned(entity)
                        elif not active:
                            self.hass.states.async_set(sensor,"off",{"device_class":"motion","camera":entity})
                except asyncio.CancelledError:
                    raise
                except Exception:
                    _LOGGER.warning('Motion analysis unavailable for %s; retrying', entity)
                    self.hass.states.async_set(sensor,"unavailable",{"device_class":"motion"})
                    self.hass.states.async_set(level_sensor,"unavailable")
                finally:
                    if proc and proc.returncode is None:
                        try:
                            proc.kill()
                        except ProcessLookupError:
                            pass
                        await proc.wait()
                    await self.stop_owned(entity)
                await asyncio.sleep(delay)
                delay = min(delay * 2, 120)
        finally:
            self.hass.states.async_remove(sensor)
            self.hass.states.async_remove(level_sensor)

    async def run_external(self, entity, external, cfg, i, source):
        sensor = "binary_sensor.tiny_liveboard_camera_"+str(int(i)+1)+"_motion"
        active = False
        last = 0
        try:
            post = max(5,min(120,int(cfg.get("motionPost"+i,20))))
        except (ValueError,TypeError):
            post = 20
        try:
            while True:
                state = self.hass.states.get(external)
                now = time.monotonic()
                if state and state.state == "on":
                    last = now
                    if not active:
                        active = True
                        self.record_event({"camera":entity,"time":time.time(),"level":100})
                        self.hass.bus.async_fire("tiny_liveboard_motion",{"camera":entity,"level":100,"source":external})
                        for action in ("snapshot","record"):
                            try:
                                if action == "snapshot" and cfg.get("motionSnapshot"+i) == "yes":
                                    await self.media.snapshot(entity, source)
                                if action == "record" and cfg.get("motionRecord"+i) == "yes" and entity not in self.media.jobs:
                                    await self.media.start(entity,30,source)
                                    self.owned[entity] = self.media.jobs[entity][0]
                            except Exception:
                                _LOGGER.warning("External motion capture failed for %s",entity)
                elif active and now-last >= post:
                    active = False
                    await self.stop_owned(entity)
                self.hass.states.async_set(sensor,"on" if active else "off" if state and state.state in ("on","off") else "unavailable",{"device_class":"motion","camera":entity,"source":external})
                await asyncio.sleep(1)
        finally:
            await self.stop_owned(entity)
            self.hass.states.async_remove(sensor)

    async def stop_owned(self, entity):
        proc = self.owned.pop(entity,None)
        if proc is not None and self.media.jobs.get(entity,(None,))[0] is proc:
            await self.media.stop(entity)

def zone_mask(include, exclude):
    def parse(value):
        try:
            zones = json.loads(value) if isinstance(value,str) else value
            return [z for z in zones[:20] if isinstance(z,list) and len(z)==4 and all(type(n) in (int,float) and 0<=n<=100 for n in z) and z[2]>0 and z[3]>0 and z[0]+z[2]<=100 and z[1]+z[3]<=100]
        except (TypeError,ValueError):
            return []
    inc, exc = parse(include), parse(exclude)
    def inside(x,y,z):
        return z[0]<=x<z[0]+z[2] and z[1]<=y<z[1]+z[3]
    return [i for i in range(14400) if (not inc or any(inside((i%160+.5)/1.6,(i//160+.5)/.9,z) for z in inc)) and not any(inside((i%160+.5)/1.6,(i//160+.5)/.9,z) for z in exc)]

def motion_bounds(previous,current,mask):
    if previous is None or len(previous)!=len(current):
        return None
    points = [i for i in mask if abs(previous[i]-current[i])>=25]
    if len(points)<12:
        return None
    xs,ys=[i%160 for i in points],[i//160 for i in points]
    return [min(xs)/1.6,min(ys)/.9,(max(xs)-min(xs)+1)/1.6,(max(ys)-min(ys)+1)/.9]
