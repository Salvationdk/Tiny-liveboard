"""Queue locally finalized camera files for the configured Google Drive account."""

import asyncio
import hashlib
import logging
from urllib.parse import urlsplit

from homeassistant.helpers.config_entry_oauth2_flow import (
    OAuth2Session,
    async_get_config_entry_implementation,
)
from homeassistant.helpers.storage import Store

LOGGER = logging.getLogger(__name__)
API = "https://www.googleapis.com/drive/v3/files"
UPLOAD = "https://www.googleapis.com/upload/drive/v3/files"
LIMIT = 256


class DriveUploads:
    def __init__(self, hass, entry, media):
        self.hass = hass
        self.entry = entry
        self.media = media
        self.store = Store(hass, 1, "tiny_liveboard.drive_uploads", private=True, atomic_writes=True)
        self.lock = asyncio.Lock()
        self.pending = []
        self.worker = None
        self.state = ""
        self.closed = False
        self.account = self.enabled_account

    @property
    def enabled_account(self):
        return self.entry.options.get("drive_account", "")

    async def load(self):
        try:
            self.pending = (await self.store.async_load() or [])[:LIMIT]
        except (OSError, TypeError):
            self.state = "queue_unavailable"

    async def enqueue(self, path):
        account = self.enabled_account
        if not account:
            return ""
        row = {"account": account, "kind": path.parent.name, "file": path.name}
        async with self.lock:
            if len(self.pending) >= LIMIT:
                self.state = "queue_full"
                return self.state
            try:
                staged = [*self.pending, row]
                await self.store.async_save(staged)
                self.pending = staged
            except OSError:
                self.state = "queue_unavailable"
                return self.state
        self.start()
        return "queued"

    def start(self):
        account = self.enabled_account
        if self.closed or not account or (self.worker and not self.worker.done()):
            return
        if any(row.get("account") == account for row in self.pending):
            self.worker = self.hass.async_create_background_task(
                self.flush(account), "Tiny LiveBoard Google Drive uploads"
            )

    async def update_options(self, _hass, _entry):
        if self.account != self.enabled_account:
            await self.stop_worker()
            self.account = self.enabled_account
            self.state = ""
        self.start()

    async def stop_worker(self):
        if self.worker and not self.worker.done():
            self.worker.cancel()
            await asyncio.gather(self.worker, return_exceptions=True)
        self.worker = None

    async def close(self):
        self.closed = True
        await self.stop_worker()

    async def flush(self, account):
        entry = next((entry for entry in self.hass.config_entries.async_loaded_entries("google_drive")
                      if entry.entry_id == account), None)
        if not entry:
            self.state = "account_unavailable"
            return
        try:
            implementation = await async_get_config_entry_implementation(self.hass, entry)
            auth = OAuth2Session(self.hass, entry, implementation)
            async with asyncio.timeout(30):
                folder = await self.folder(auth)
            for row in tuple(self.pending):
                if row.get("account") != account:
                    continue
                if self.closed or self.enabled_account != account:
                    return
                try:
                    path = await self.hass.async_add_executor_job(self.media.file, row["kind"], row["file"])
                except ValueError:
                    self.state = "local_file_missing"
                else:
                    self.state = "uploading"
                    async with asyncio.timeout(900):
                        await self.upload(auth, folder, path)
                    self.state = "uploaded"
                async with self.lock:
                    staged = [item for item in self.pending if item is not row]
                    await self.store.async_save(staged)
                    self.pending = staged
        except Exception as error:
            self.state = "retry_pending"
            LOGGER.debug("Google Drive upload deferred (%s)", type(error).__name__)

    async def folder(self, auth):
        query = "name = 'Tiny LiveBoard' and mimeType = 'application/vnd.google-apps.folder' and 'root' in parents and trashed = false"
        async with await auth.async_request(
            "GET", API, params={"q": query, "fields": "files(id)"}, allow_redirects=False
        ) as response:
            response.raise_for_status()
            rows = (await response.json())["files"]
        if rows:
            return rows[0]["id"]
        async with await auth.async_request(
            "POST", API, params={"fields": "id"},
            json={"name": "Tiny LiveBoard", "mimeType": "application/vnd.google-apps.folder"},
            allow_redirects=False,
        ) as response:
            response.raise_for_status()
            return (await response.json())["id"]

    async def upload(self, auth, folder, path):
        # On reconnect, check if Google completed the previous transfer first.
        key = hashlib.sha256(path.name.encode()).hexdigest()
        if not all(char.isalnum() or char in "_-" for char in folder):
            raise ValueError("Invalid Drive folder")
        query = f"'{folder}' in parents and trashed = false and appProperties has {{ key='tlbMedia' and value='{key}' }}"
        async with await auth.async_request(
            "GET", API, params={"q": query, "fields": "files(id)"}, allow_redirects=False
        ) as response:
            response.raise_for_status()
            if (await response.json())["files"]:
                return
        stat = await self.hass.async_add_executor_job(path.stat)
        mime = {".jpg": "image/jpeg", ".png": "image/png", ".mp4": "video/mp4"}[path.suffix]
        async with await auth.async_request(
            "POST", UPLOAD, params={"uploadType": "resumable"},
            headers={"X-Upload-Content-Type": mime, "X-Upload-Content-Length": str(stat.st_size)},
            json={"name": path.name, "parents": [folder], "appProperties": {"tlbMedia": key}},
            allow_redirects=False,
        ) as response:
            response.raise_for_status()
            url = response.headers["Location"]
        target = urlsplit(url)
        if (target.scheme != "https" or target.netloc not in ("www.googleapis.com", "upload.googleapis.com")
                or target.path != "/upload/drive/v3/files"):
            raise ValueError("Invalid Google upload endpoint")
        handle = await self.hass.async_add_executor_job(path.open, "rb")
        try:
            async with await auth.async_request(
                "PUT", url, data=handle, headers={"Content-Type": mime, "Content-Length": str(stat.st_size)},
                timeout=900, allow_redirects=False,
            ) as response:
                if response.status not in (200, 201):
                    raise ValueError("Google Drive did not commit the upload")
        finally:
            await self.hass.async_add_executor_job(handle.close)
