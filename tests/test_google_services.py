"""Private service responses and Drive metadata; no Google or HA credentials."""
import asyncio
from pathlib import Path
import runpy

import pytest

api = runpy.run_path(str(Path(__file__).resolve().parents[1] /
                         "custom_components/tiny_liveboard/google_services.py"))


def test_projections_are_bounded_and_do_not_return_private_source_fields():
    async def run():
        async def tasks(method, url, *, params):
            assert method == "GET" and url == api["TASKS_URL"] and params["showCompleted"] == "false"
            return {"nextPageToken": "token", "items": [
                {"id": "secret", "title": "Planlæg", "notes": "private", "due": "2027-01-03T00:00:00Z", "status": "needsAction"},
                {"title": "Done", "status": "completed"},
                {"title": "Hidden", "status": "needsAction", "hidden": True},
            ]}
        async def contacts(method, url, *, params):
            assert url == api["CONTACTS_URL"] and params["personFields"] == "names"
            return {"connections": [{"resourceName": "private", "names": [{"displayName": "Eksempel"}],
                                     "emailAddresses": ["private"], "phoneNumbers": ["private"]}]}
        assert await api["preview"](tasks, "tasks") == {"items": [{"title": "Planlæg", "due": "2027-01-03"}], "more": True}
        assert await api["preview"](contacts, "contacts") == {"items": [{"title": "Eksempel"}], "more": False}
    asyncio.run(run())


def test_drive_backup_contains_only_visual_geometry_and_reads_only_appdata():
    async def run():
        private = {"token": "secret", "camera0": "https://secret.test/live",
                   "layout": {"c0": {"x": 1, "y": 2, "w": 20, "h": 30, "secret": "secret"}},
                   "widgets": [{"kind": "calendar", "x": 1, "y": 1, "w": 10, "h": 10,
                                "title": "secret", "entity": "secret", "imageUrl": "secret"}]}
        clean = api["visual_snapshot"](private)
        assert clean == {"format": "tiny-liveboard-visual", "version": 1,
                         "layout": {"c0": {"x": 1, "y": 2, "w": 20, "h": 30}},
                         "widgets": [{"kind": "calendar", "x": 1, "y": 1, "w": 10, "h": 10, "z": 0}]}
        chunks = bytearray()

        class Writer:
            async def write(self, data):
                chunks.extend(data)

        async def upload(method, url, *, data, params):
            assert method == "POST" and url == api["UPLOAD_URL"] and params["uploadType"] == "multipart"
            await data.write(Writer())
            name = api["_BACKUP"].pattern
            import re
            title = re.search(rb"TinyLiveBoard-visual-[0-9TZ-]+[0-9a-f]{12}\.json", chunks)[0].decode()
            assert api["_BACKUP"].fullmatch(title), name
            assert b"secret" not in chunks and b"appDataFolder" in chunks
            return {"id": "fixture", "name": title}

        reply = await api["backup"](upload, private)
        allowed = True
        poisoned = False
        async def read(method, url, *, params, **kwargs):
            assert method == "GET" and url == api["DRIVE_URL"] + "/fixture"
            if params.get("alt") == "media":
                assert kwargs["max_bytes"] == 10000
                return dict(clean, title="private") if poisoned else clean
            return {"id": "fixture", "name": reply["title"], "mimeType": "application/json", "size": "200",
                    "spaces": ["appDataFolder"] if allowed else ["drive"]}

        assert (await api["read_backup"](read, "fixture"))["snapshot"] == clean
        allowed = False
        with pytest.raises(ValueError, match="Not a visual backup"):
            await api["read_backup"](read, "fixture")
        allowed, poisoned = True, True
        with pytest.raises(ValueError, match="Invalid visual backup"):
            await api["read_backup"](read, "fixture")
    asyncio.run(run())


def test_youtube_and_gmail_never_release_more_than_the_selected_metadata_or_counts():
    async def run():
        async def youtube(method, url, *, params):
            assert url == api["YOUTUBE_URL"] and params["id"] == "AbCd0123456" and method == "GET"
            return {"items": [
                {"id": "not-matching", "snippet": {"title": "wrong"}},
                {"id": "AbCd0123456", "snippet": {"title": "Eksempel", "channelTitle": "Kanal",
                                                "description": "private"},
                 "contentDetails": {"duration": "PT1M10S", "other": "private"}},
            ]}
        async def inbox(method, url, *, params):
            assert method == "GET" and url == api["GMAIL_URL"] and params["fields"] == "id,messagesTotal,messagesUnread"
            return {"id": "INBOX", "messagesTotal": 31, "messagesUnread": 0, "title": "private"}
        assert await api["youtube_lookup"](youtube, "AbCd0123456") == {
            "items": [{"title": "Eksempel", "channel": "Kanal", "duration": "PT1M10S"}], "more": False,
        }
        with pytest.raises(ValueError):
            await api["youtube_lookup"](youtube, "https://wrong.test")
        assert await api["preview"](inbox, "gmail") == {"inbox": {"total": 31, "unread": 0}, "items": [], "more": False}
    asyncio.run(run())


def test_photos_picker_never_passes_provider_credentials_to_an_arbitrary_host():
    root = api["PICKER_URL"]
    async def run():
        async def create(method, url, *, json):
            assert (method, url, json) == ("POST", root + "/sessions", {"pickingConfig": {"maxItemCount": "3"}})
            return {"id": "fixture", "pickerUri": "https://photos.google.com/picker/example"}
        assert await api["photos_start"](create) == ("fixture", "https://photos.google.com/picker/example")
        calls = []
        async def get(method, url, **kwargs):
            calls.append((method, url, kwargs))
            if url == root + "/sessions/fixture":
                return {"id": "fixture", "mediaItemsSet": True}
            if url == root + "/mediaItems":
                return {"mediaItems": [
                    {"type": "VIDEO", "mediaFile": {"baseUrl": "https://lh3.googleusercontent.com/lr/video"}},
                    {"type": "PHOTO", "mediaFile": {"baseUrl": "https://untrusted.test/private"}},
                    {"type": "PHOTO", "mediaFile": {"baseUrl": "https://lh3.googleusercontent.com/lr/photo", "filename": "billede.jpg"}},
                ]}
            assert url == "https://lh3.googleusercontent.com/lr/photo=w480-h320" and kwargs == {"picture": True}
            return {"mime": "image/jpeg", "image": "fixture-data"}
        assert await api["photos_finish"](get, "fixture") == {
            "ready": True, "items": [{"mime": "image/jpeg", "image": "fixture-data", "title": "billede.jpg"}]}
        assert len(calls) == 3
        for bad in ["https://photos.google.com@untrusted.test/picker/example",
                    "https://photos.google.com:123/picker/example",
                    "https://photos.google.com/other/example"]:
            with pytest.raises(ValueError):
                api["photos_url"](bad, picker=True)
    asyncio.run(run())


def test_private_websocket_denies_user_or_discard_result_when_role_changes():
    import ast
    from types import SimpleNamespace
    source = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/__init__.py"
    command = next(node for node in ast.parse(source.read_text()).body
                   if getattr(node, "name", "") == "google_service_command")
    class LinkError(Exception):
        pass
    ns = {"DOMAIN": "tiny_liveboard", "GoogleLinkError": LinkError, "GOOGLE_SERVICE_SCOPES": {"tasks": "scope"},
          "google_service_preview": api["preview"]}
    exec(compile(ast.Module(body=[command], type_ignores=[]), str(source), "exec"), ns)

    async def run():
        user = SimpleNamespace(id="owner", is_admin=False, is_active=True)
        sent, errors, calls = [], [], []
        async def auth(key):
            assert key == "owner"
            return user
        hass = SimpleNamespace(auth=SimpleNamespace(async_get_user=auth),
                               data={"tiny_liveboard": {"config": {}}})
        path = {"id": 8, "action": "service_preview", "service": "tasks"}
        connection = SimpleNamespace(user=SimpleNamespace(id="owner"),
                                     send_result=lambda *args: sent.append(args),
                                     send_error=lambda *args: errors.append(args))
        async def use(owner, selected, *, revalidate, action):
            assert await revalidate() and owner == "owner" and selected == "tasks"
            async def fetch(method, url, *, params):
                calls.append(url)
                user.is_admin = False
                return {"items": [{"title": "private", "status": "needsAction"}]}
            return await action(fetch)
        stamp = object()
        service = SimpleNamespace(use_service=use, status=lambda _: {}, service_stamp=lambda *a: stamp)
        handle = ns["google_service_command"]
        await handle(hass, connection, service, path)
        assert not calls and not sent
        user.is_admin = True
        await handle(hass, connection, service, path)
        assert calls == [api["TASKS_URL"]]
        assert not sent and len(errors) == 2 and errors[-1][:2] == (8, "unauthorized")
    asyncio.run(run())


def test_drive_media_exact_file_and_real_bytes_are_required():
    import base64

    async def run():
        raw = bytes.fromhex("000000186674797069736f6d0000000069736f6d6d703432")
        meta = {"id": "Media_123", "name": "Kort film", "mimeType": "video/mp4",
                "size": str(len(raw)), "trashed": False, "isAppAuthorized": True,
                "capabilities": {"canDownload": True}, "webContentLink": "not-returned"}
        calls = []
        data = raw

        async def request(method, url, **kwargs):
            calls.append(kwargs)
            assert method == "GET" and url == api["DRIVE_URL"] + "/Media_123"
            if kwargs["params"].get("alt") == "media":
                assert kwargs["media"] == ("video/mp4", len(raw))
                return {"data": data}
            assert kwargs["max_bytes"] == 8192
            return dict(meta)

        actual = await api["read_drive_media"](request, "Media_123")
        assert actual == {"title": "Kort film", "mime": "video/mp4",
                          "data": base64.b64encode(raw).decode()}
        assert len(calls) == 2
        for key, invalid in (("id", "other"), ("isAppAuthorized", False), ("trashed", True),
                              ("mimeType", "text/html"), ("size", "8388609"),
                              ("capabilities", {"canDownload": False})):
            original, meta[key] = meta[key], invalid
            calls.clear()
            with pytest.raises(ValueError):
                await api["read_drive_media"](request, "Media_123")
            assert len(calls) == 1
            meta[key] = original
        calls.clear()
        with pytest.raises(ValueError):
            await api["read_drive_media"](request, "https://anything.invalid")
        assert not calls
        data = b"<script>" + b" " * (len(raw) - 8)
        with pytest.raises(ValueError):
            await api["read_drive_media"](request, "Media_123")
    asyncio.run(run())
