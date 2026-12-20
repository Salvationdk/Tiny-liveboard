"""Local cameras only. No HA connection or network streams."""
import asyncio
from datetime import datetime, timezone
import importlib
from pathlib import Path
import shutil
import subprocess
import sys
import time
from types import ModuleType, SimpleNamespace
from unittest.mock import AsyncMock

import pytest


@pytest.fixture
def archive(tmp_path, monkeypatch):
    package = ModuleType("local_surveillance")
    package.__path__ = [str(Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard")]
    monkeypatch.setitem(sys.modules, package.__name__, package)
    rolling = importlib.import_module(package.__name__ + ".rolling")
    media = importlib.import_module(package.__name__ + ".media")
    hass = SimpleNamespace(config=SimpleNamespace(path=tmp_path.joinpath), async_add_executor_job=asyncio.to_thread)
    engine = rolling.RollingArchive(hass, media.MediaEngine(hass))
    engine.folder.mkdir(parents=True)
    return engine


def segment(archive, stamp, camera="front", size=64, duration=60, suffix=".mp4"):
    name = datetime.fromtimestamp(stamp, timezone.utc).strftime("%Y%m%d_%H%M%S")
    path = archive.folder / f"camera_{camera}_{name}_0123abcd_rewind{suffix}"
    path.write_bytes(b"x" * size)
    if suffix == ".mp4":
        path.with_suffix(".duration").write_text(str(duration))
    return path


def test_real_shared_video_bytes_and_disk_reserve(archive, monkeypatch):
    from local_surveillance.rolling import RESERVE

    now = int(time.time())
    archive.quota = 160
    older = segment(archive, now-180)
    locked = segment(archive, now-120, "back")
    newest = segment(archive, now-60)
    part = segment(archive, now, "back", 32, suffix=".part")
    archive.media.clipping.add(locked.name)
    assert archive._maintain()
    assert not older.exists() and not older.with_suffix(".duration").exists()
    assert sum(p.stat().st_size for p in (locked, newest, part)) == archive.quota
    archive.quota -= 1
    assert archive._maintain()
    assert not newest.exists() and locked.exists() and part.exists()
    archive.quota = 80
    assert not archive._maintain()
    archive.media.clipping.clear()
    assert archive._maintain() and not locked.exists()
    assert not archive.listing("camera.back")
    segment(archive, now-120, size=32)
    monkeypatch.setattr(shutil, "disk_usage", lambda _: SimpleNamespace(free=RESERVE-1))
    assert not archive._maintain()  # unlink alone does not establish free space
    assert part.exists()
    archive._discard_pending("0123abcd")
    assert not part.exists()


def test_expiry_timeline_bounds_gaps_and_maximum_clip(archive, monkeypatch):
    from local_surveillance.media import MediaError

    now = 1_798_000_000
    monkeypatch.setattr(time, "time", lambda: now)
    segment(archive, now-86401)
    first = segment(archive, now-86400)
    segment(archive, now-86339)  # one second missing
    segment(archive, now+60)
    tail = [segment(archive, now-360+i*60) for i in range(6)]
    assert len(archive.listing("camera.front")) == 8
    save = archive.media.save_clip = AsyncMock()
    for start, length in [(now-86401, 1), (now-86341, 2), (now-86340, 1),
                          (now-300, 0.9), (now-301, 301), (now-1, 2)]:
        with pytest.raises(MediaError):
            asyncio.run(archive.save_range("camera.front", start, start+length))
    save.assert_not_called()
    asyncio.run(archive.save_range("camera.front", now-86400, now-86399))
    save.assert_awaited_once_with("rolling", first.name, 0, 1, [])
    asyncio.run(archive.save_range("camera.front", now-330, now-30))
    save.assert_awaited_with("rolling", tail[0].name, 30, 330, [p.name for p in tail[1:]])


def test_publish_preserves_fractional_segment_time_and_rejects_bad_csv(archive):
    from local_surveillance.media import MediaError

    stamp = int(time.time()) - 200
    a = segment(archive, stamp, suffix=".part")
    b = segment(archive, stamp+61, suffix=".part")
    origin = archive._publish([a.name, "0", "59.7"], "0123abcd", None)
    with pytest.raises(MediaError):
        archive._publish([b.name, "59.7", "NaN"], "0123abcd", origin)
    assert b.exists()
    archive._publish([b.name, "59.7", "120"], "0123abcd", origin)
    rows = archive.listing("camera.front")
    assert rows[0]["modified"] + rows[0]["duration"] == rows[1]["modified"] == stamp+59.7
    assert rows[1]["duration"] == pytest.approx(60.3)


def generate(path, colour):
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-f", "lavfi", "-i",
                    f"color={colour}:s=160x90:r=10", "-t", "3", "-c:v", "libx264",
                    "-preset", "ultrafast", "-g", "10", "-pix_fmt", "yuv420p",
                    str(path)], timeout=15, check=True)


@pytest.mark.skipif(not shutil.which("ffmpeg") or not shutil.which("ffprobe"), reason="requires FFmpeg and ffprobe")
def test_real_cross_segment_clip_and_early_eof(archive):
    from local_surveillance.media import MediaError

    stamp = int(time.time()) - 120
    first = segment(archive, stamp, duration=3)
    second = segment(archive, stamp+3, duration=3)
    generate(first, "red")
    generate(second, "blue")
    result = asyncio.run(archive.save_range("camera.front", stamp+2, stamp+4))
    clip = archive.media.file("recordings", result["file"])
    duration = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                       "-of", "csv=p=0", str(clip)], timeout=10)
    assert float(duration) == pytest.approx(2, abs=0.1)
    pixels = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(clip), "-vf", "scale=1:1",
                                      "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], timeout=10)
    assert pixels[0] > 200 and pixels[2] < 30 and pixels[-1] > 200 and pixels[-3] < 30
    for start, end in [(-1, 1), (2, 5)]:
        with pytest.raises(MediaError):
            asyncio.run(archive.media.save_clip("rolling", first.name, start, end))
    assert not archive.media.clipping and len(archive.media.list_files()["items"]) == 1
    assert not list(archive.media.root.rglob("*.part")) and not list(archive.folder.glob("*.ffconcat"))


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="requires FFmpeg")
def test_two_live_recorders_retry_reuse_stop_and_cleanup(archive, tmp_path, monkeypatch):
    from local_surveillance import rolling

    for name in ("red", "blue"):
        generate(tmp_path / (name+".mp4"), name)
    sources = {"camera.front": "red", "camera.back": "blue"}
    workers = []
    launch = asyncio.create_subprocess_exec

    async def spawn(*args, **kwargs):
        proc = await launch(*args, **kwargs)
        workers.append(proc)
        return proc

    async def resolve(entity, override):
        return str(tmp_path / (sources[entity]+".mp4"))

    monkeypatch.setattr(rolling, "SEGMENT_SECONDS", 2)
    monkeypatch.setattr(rolling, "RETRY_SECONDS", 0.15)
    monkeypatch.setattr(rolling, "CHECK_SECONDS", 0.25)
    monkeypatch.setattr(rolling, "ffmpeg_input", lambda src: ["-re", "-stream_loop", "-1", "-i", src])
    monkeypatch.setattr(asyncio, "create_subprocess_exec", spawn)
    archive.media.resolve_source = resolve

    async def wait_for(condition):
        async with asyncio.timeout(18):
            while not condition():
                await asyncio.sleep(0.05)

    async def exercise():
        config = dict(camera0="camera.front", camera1="camera.back", rewind0="yes", rewind1="yes")
        try:
            await archive.configure(config)
            await wait_for(lambda: all(archive.listing(c) for c in sources))
            assert len(workers) == 2
            await archive.configure(config)
            assert len(workers) == 2
            before = len(list(archive.folder.glob("*.mp4")))
            workers[0].kill()
            await wait_for(lambda: len(workers) >= 3)
            assert len(workers) == 3 and workers[1].returncode is None
            await wait_for(lambda: len(list(archive.folder.glob("*.mp4"))) >= before+2
                           and len({p.name.split("_")[-2] for p in archive.folder.glob("*.mp4")}) >= 3)
            await archive.configure({**config, "camera1": "camera.front"})
            assert list(archive.tasks) == ["camera.front"]
        finally:
            await archive.close()
        assert all(w.returncode is not None for w in workers)
        assert not list(archive.folder.glob("*.part")) and not archive.tasks and not archive.states

    asyncio.run(exercise())


def test_full_day_with_two_cameras_rolls_forward(archive, monkeypatch):
    # Simulate a day of finalized minute segments, with actual files at reduced bitrate.
    now = 1_798_000_000
    monkeypatch.setattr(time, "time", lambda: now)
    for camera in ("front", "back"):
        for age in range(60, 86401, 60):
            segment(archive, now-age, camera)
    archive.quota = 2 * 1440 * 64
    assert archive._maintain()
    assert len(archive.listing("camera.front")) == len(archive.listing("camera.back")) == 1440
    now += 60
    for camera in ("front", "back"):
        segment(archive, now-60, camera)
    assert archive._maintain()
    for camera in ("front", "back"):
        rows = archive.listing("camera."+camera)
        assert [row["modified"] for row in rows] == list(range(now-86400, now, 60))
    archive.quota //= 2
    assert archive._maintain()
    assert sum(path.stat().st_size for path in archive.folder.glob("*.mp4")) == archive.quota
    assert len(list(archive.folder.glob("*.duration"))) == 1440
    assert archive.listing("camera.back")[0]["modified"] == now-43200


def test_rewind_ws_motion_events_filter_and_permissions(archive):
    """Run the actual websocket handler without loading HA's decorators."""
    import ast
    from unittest.mock import Mock
    from local_surveillance.media import configured_stream

    source = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/__init__.py"
    fn = next(n for n in ast.parse(source.read_text()).body if isinstance(n, ast.AsyncFunctionDef)
              and n.name == "rewind_history")
    fn.decorator_list = []
    config = dict(camera0="camera.front", rewind0="yes", captureUsers="viewer", captureAllowGallery="yes",
                  captureAllowPlayback="yes", captureAllowRecord="no")
    env = dict(request_config=lambda *_: config, configured_stream=configured_stream,
               camera_readable=lambda user, entity: entity == "camera.front", time=time, DOMAIN="test")
    exec(compile(ast.Module(body=[fn], type_ignores=[]), str(source), "exec"), env)
    now = time.time()
    history = [{"camera":"camera.front", "time":now-age, "level":100} for age in (10, 86401, -60)]
    history.append({"camera":"camera.back", "time":now-5})
    archive.hass.data = {"test":dict(rolling=archive, motion=SimpleNamespace(history=history))}
    connection = Mock(user=SimpleNamespace(id="viewer", is_admin=False))
    msg = dict(id=1, slot=0, action="list")
    asyncio.run(env["rewind_history"](archive.hass, connection, msg))
    assert connection.send_result.call_args.args[1]["markers"] == [{"time":now-10}]
    asyncio.run(env["rewind_history"](archive.hass, connection, dict(msg, action="clip")))
    assert connection.send_error.call_args.args[1] == "unauthorized"
    config["camera0"] = "camera.back"
    asyncio.run(env["rewind_history"](archive.hass, connection, msg))
    assert connection.send_error.call_count == 2 and connection.send_result.call_count == 1


def test_selftest_archive_measures_each_camera_without_assuming_duration(archive):
    now = 1_800_000_000
    cfg = {"camera0": "camera.front", "camera1": "camera.back", "rewind0": "yes", "rewind1": "yes"}
    start = now - 86400
    for camera in ("front", "back"):
        for t in range(start, now, 300):
            segment(archive, t, camera, duration=300)
    # Overlap must not be added twice, and a segment straddling the cutoff is clipped.
    segment(archive, start-150, "front", duration=300)
    marker = segment(archive, now-150, "back", duration=300).with_suffix(".duration")
    marker.unlink()
    status, _, values = archive.selftest_coverage(cfg, now)
    assert status == "passed"
    assert [r["coverage_seconds"] for r in values] == [86400, 86400]
    last = next(p for p in archive.folder.glob("camera_back_*_rewind.mp4")
                if p.name.startswith("camera_back_"+datetime.fromtimestamp(now-300, timezone.utc).strftime("%Y%m%d_%H%M%S")))
    last.with_suffix(".duration").unlink()
    snapshot = set(archive.folder.iterdir())
    status, reason, values = archive.selftest_coverage(cfg, now)
    assert (status, reason) == ("failed", "insufficient_coverage")
    assert [r["max_gap_seconds"] for r in values] == [0, 300]
    assert set(archive.folder.iterdir()) == snapshot
    assert "front" not in repr(values) and ".mp4" not in repr(values)
    cfg["camera1"] = "camera.front"
    assert archive.selftest_coverage(cfg, now)[:2] == ("blocked", "two_archives_required")
