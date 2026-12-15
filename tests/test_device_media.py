import ast
import asyncio
import importlib.util
from pathlib import Path
import re
from types import SimpleNamespace

import pytest

component = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard"


def load_part(filename, names, namespace):
    path = component / filename
    source = ast.parse(path.read_text(encoding="utf-8"))
    nodes = [part for part in source.body if getattr(part, "name", None) in names]
    exec(compile(ast.Module(body=nodes, type_ignores=[]), str(path), "exec"), namespace)
    return namespace


def test_contacts_validate_external_email_recipients():
    parse = load_part("config_flow.py", {"parse_contacts"}, {"re": re})["parse_contacts"]
    assert parse(" Nicolaj | person+test@example.org\n") == [{"name": "Nicolaj", "email": "person+test@example.org"}]
    for invalid in ["missing", "Person | https://example.org", "Person | one@example.org,two@example.org"]:
        with pytest.raises(ValueError):
            parse(invalid)


def test_recording_label_survives_reopening_and_keeps_media_identity(tmp_path):
    spec = importlib.util.spec_from_file_location("tiny_liveboard_media", component / "media.py")
    media = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(media)
    hass = SimpleNamespace(config=SimpleNamespace(path=lambda suffix: tmp_path / suffix))
    engine = media.MediaEngine(hass)
    path = engine.root / "recordings" / "camera_a_20261130_013000_b5be378c.mp4"
    path.parent.mkdir(parents=True)
    path.write_bytes(b"fixture")
    assert engine.rename_label("recordings", path.name, "Forhave – besøg") == {"label": "Forhave – besøg"}
    reopened = media.MediaEngine(hass)
    row = reopened.list_files()["items"][0]
    assert row["file"] == path.name and row["label"] == "Forhave – besøg"
    assert reopened.file("recordings", path.name).read_bytes() == b"fixture"
    reopened.delete_file("recordings", path.name)
    assert list(path.parent.iterdir()) == []


def test_local_save_updates_own_device_profile_and_rejects_stale_revision():
    source = ast.parse((component / "remote.py").read_text())
    remote = next(part for part in source.body if getattr(part, "name", None) == "RemoteStudio")
    remote.body = [item for item in remote.body if getattr(item, "name", None) in {
        "local_layout", "save_local", "store_layout", "check_owner", "effective_saved",
    }]
    error = next(part for part in source.body if getattr(part, "name", None) == "RemoteError")
    import json
    namespace = load_part("remote.py", {"without_layout"}, {
        "VISUAL_KEYS": {"widgets"}, "visual_settings": lambda cfg: cfg, "json": json,
        "LAYOUT_FIELDS": {"layout", "widgets", "visibility", "layers", "dockNews"},
    })
    exec(compile(ast.Module(body=[error, remote], type_ignores=[]), "remote.py", "exec"), namespace)

    async def exercise():
        writes = []
        async def save(data):
            writes.append(data)
        wall = namespace["RemoteStudio"]()
        base = {"_revision": 3}
        wall.config = lambda: base
        wall.profile_config = lambda cfg, name: {"widgets": ["old"]}
        wall.allowed_profile = lambda *_: True
        wall.clean_patch = lambda value: value
        wall.publish = lambda _: None
        wall.config_lock = asyncio.Lock()
        wall.lock = asyncio.Lock()
        wall.edits = {}
        wall.devices = {"appc": {"owner": "owner", "name": "APPC", "profile": "night",
                                 "revision": 2, "saved": {"other": {"widgets": ["untouched"]}}}}
        wall.primary = "appc"
        wall.store = SimpleNamespace(async_save=save)
        msg = {"device": "appc", "profile": "night", "revision": 2, "base_revision": 3,
               "layout": {"widgets": ["saved for APPC"]}}
        with pytest.raises(namespace["RemoteError"], match="anden"):
            await wall.save_local(SimpleNamespace(id="other"), msg)
        current = await wall.save_local(SimpleNamespace(id="owner"), msg)
        assert current["revision"] == 3 and current["layout"]["widgets"] == ["saved for APPC"]
        assert writes[0]["devices"]["appc"]["saved"]["other"]["widgets"] == ["untouched"]
        with pytest.raises(namespace["RemoteError"], match="ændret"):
            await wall.save_local(SimpleNamespace(id="owner"), msg)
        base["_layout_generation"] = 1
        assert wall.local_layout(SimpleNamespace(id="owner"), "appc")["layout"]["widgets"] == ["old"]
        assert "widgets" not in wall.effective_saved(wall.devices["appc"])["other"]
    asyncio.run(exercise())


def test_drive_upload_avoids_repeat_and_uses_resumable_file_stream(tmp_path):
    import hashlib
    from urllib.parse import urlsplit

    calls = []
    class Response:
        def __init__(self, status=200, json=None, headers=None):
            self.status = status
            self.value = json
            self.headers = headers or {}
        async def __aenter__(self):
            return self
        async def __aexit__(self, *_):
            return False
        async def json(self):
            return self.value
        def raise_for_status(self):
            assert self.status < 400

    class Auth:
        files = []
        async def async_request(self, method, url, **kwargs):
            calls.append((method, url))
            if method == "GET":
                return Response(json={"files": self.files})
            if method == "POST":
                assert kwargs["params"]["uploadType"] == "resumable"
                return Response(headers={"Location": "https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture"})
            assert kwargs["data"].read() == b"image"
            assert kwargs["headers"]["Content-Type"] == "image/jpeg"
            return Response(status=201)

    async def executor(function, *args):
        return function(*args)
    drive_class = load_part("drive.py", {"DriveUploads"}, {
        "hashlib": hashlib, "urlsplit": urlsplit, "API": "https://www.googleapis.com/drive/v3/files",
        "UPLOAD": "https://www.googleapis.com/upload/drive/v3/files",
    })["DriveUploads"]
    drive = object.__new__(drive_class)
    drive.hass = SimpleNamespace(async_add_executor_job=executor)
    path = tmp_path / "camera_snapshot.jpg"
    path.write_bytes(b"image")
    auth = Auth()
    asyncio.run(drive.upload(auth, "folder_123", path))
    auth.files = [{"id": "already-uploaded"}]
    asyncio.run(drive.upload(auth, "folder_123", path))
    assert [method for method, _ in calls] == ["GET", "POST", "PUT", "GET"]


def test_drive_queues_only_when_enabled_and_saves_before_start(tmp_path):
    loaded = load_part("drive.py", {"DriveUploads"}, {"LIMIT": 256})
    drive = object.__new__(loaded["DriveUploads"])
    drive.entry = SimpleNamespace(options={})
    drive.lock = asyncio.Lock()
    drive.pending = []
    writes = []

    async def persist(rows):
        writes.append(rows)

    def start():
        assert drive.pending == writes[-1]

    drive.store = SimpleNamespace(async_save=persist)
    drive.start = start
    path = tmp_path / "snapshots" / "camera_a.jpg"
    assert asyncio.run(drive.enqueue(path)) == ""
    assert not writes
    drive.entry.options["drive_account"] = "configured"
    assert asyncio.run(drive.enqueue(path)) == "queued"
    assert writes == [[{"account": "configured", "kind": "snapshots", "file": "camera_a.jpg"}]]


def test_reset_layout_keeps_camera_display_names_and_unrelated_configuration():
    reset = load_part("remote.py", {"without_layout"}, {
        "LAYOUT_FIELDS": {"layout", "widgets", "visibility", "layers", "dockNews"},
    })["without_layout"]
    before = {"camera0": "camera.front", "boardTheme": "midnight", "sources": ["DR"], "widgets": [{"title": "Custom"}],
              "elementSettings": {"c0": {"title": "Indkørsel", "locked": False, "removed": True}}}
    assert reset(before) == {"camera0": "camera.front", "boardTheme": "midnight", "sources": ["DR"],
                             "elementSettings": {"c0": {"title": "Indkørsel"}}}
    assert before["elementSettings"]["c0"]["removed"]


def test_rewind_archive_expiry_and_protected_clip_source(tmp_path, monkeypatch):
    from datetime import datetime, timedelta, timezone
    import importlib
    import sys
    import threading
    from types import ModuleType

    package = ModuleType("test_rewind_components")
    package.__path__ = [str(component)]
    monkeypatch.setitem(sys.modules, package.__name__, package)
    rolling = importlib.import_module(package.__name__ + ".rolling")
    now = datetime.now(timezone.utc).replace(microsecond=0)
    monkeypatch.setattr(rolling.time, "time", lambda: now.timestamp())
    engine = SimpleNamespace(root=tmp_path, file_lock=threading.RLock(), clipping=set())
    archive = rolling.RollingArchive(None, engine)
    archive.folder.mkdir()

    def segment(camera, age, ext=".mp4"):
        stamp = (now - timedelta(seconds=age)).strftime("%Y%m%d_%H%M%S")
        target = archive.folder / f"camera_{camera}_{stamp}_abcdef12_rewind{ext}"
        target.write_bytes(b"fixture")
        return target

    expired = segment("a", 90000)
    saved = segment("a", 120)
    saved.with_suffix(".duration").write_text("57.2")
    segment("b", 30)
    segment("a", 1, ".part")
    assert [row["file"] for row in archive.listing("camera.a")] == [saved.name]
    assert archive.listing("camera.a")[0]["duration"] == 57.2
    engine.clipping.add(expired.name)
    archive._maintain()
    assert expired.exists()
    engine.clipping.clear()
    archive._maintain()
    assert not expired.exists() and saved.exists()


def test_archive_forecast_measured_rate_and_disk_reserve(tmp_path, monkeypatch):
    import importlib
    import sys
    from types import ModuleType
    package = ModuleType('test_forecast_components')
    package.__path__ = [str(component)]
    monkeypatch.setitem(sys.modules, package.__name__, package)
    rolling = importlib.import_module(package.__name__ + '.rolling')
    archive = rolling.RollingArchive(None, SimpleNamespace(root=tmp_path))
    now = 100000
    monkeypatch.setattr(rolling.time, 'time', lambda: now)
    monkeypatch.setattr(rolling.shutil, 'disk_usage', lambda _: SimpleNamespace(free=3*1024**3))
    monkeypatch.setattr(archive, '_entries', lambda: [(now-120, None, 1000000, 'camera_a')])
    samples = {'camera.a': [{'modified': now-120, 'duration': 60, 'size': 15000000}],
               'camera.b': [{'modified': now-120, 'duration': 60, 'size': 7500000}]}
    monkeypatch.setattr(archive, 'listing', lambda entity: samples.get(entity, []))
    result = archive.storage_forecast(tuple(samples), 8*1024**3)
    assert result['cameras'][0]['bytes_per_second'] == 250000
    assert result['daily_bytes'] == 32400000000
    assert result['budget_bytes'] == 2*1024**3+1000000
    assert result['estimated_hours'] == result['budget_bytes']/375000/3600
    assert archive.storage_forecast(('camera.a','camera.c'), 8*1024**3)['estimated_hours'] is None
    assert archive.storage_forecast((), 8*1024**3)['daily_bytes'] is None
    samples['camera.a'][0]['duration'] = 59
    assert archive.storage_forecast(('camera.a',), 8*1024**3)['estimated_hours'] is None
    samples['camera.a'][0]['duration'] = 60
    samples['camera.a'][0]['modified'] = now-3601
    assert archive.storage_forecast(('camera.a',), 8*1024**3)['estimated_hours'] is None
