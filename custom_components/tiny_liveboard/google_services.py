"""Small, explicitly requested Google projections and a visual-only Drive backup."""
import base64
from datetime import datetime, timezone
import json
import re
import secrets

from aiohttp import MultipartWriter

TASKS_URL = "https://tasks.googleapis.com/tasks/v1/lists/@default/tasks"
CONTACTS_URL = "https://people.googleapis.com/v1/people/me/connections"
DRIVE_URL = "https://www.googleapis.com/drive/v3/files"
GMAIL_URL = "https://gmail.googleapis.com/gmail/v1/users/me/labels/INBOX"
UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files"
TASK_PARAMS = {"maxResults": "20", "showCompleted": "false", "showDeleted": "false",
               "showHidden": "false", "fields": "nextPageToken,items(title,due,status,deleted,hidden)"}
CONTACT_PARAMS = {"personFields": "names", "sources": "READ_SOURCE_TYPE_CONTACT",
                  "pageSize": "20", "fields": "nextPageToken,connections(names(displayName))"}
_VISUAL_SLOTS = ("c0", "c1", "clock", "weather", "news")
_BACKUP = re.compile(r"TinyLiveBoard-visual-\d{8}T\d{6}Z-[0-9a-f]{12}\.json\Z")
_FILE_ID = re.compile(r"[a-zA-Z0-9_-]{1,128}\Z")


def bounded_text(value, size=120):
    return "".join(character for character in value if character.isprintable()).strip()[:size] if isinstance(value, str) else ""


def exact_box(value):
    if not isinstance(value, dict):
        return None
    box = {key: value.get(key) for key in ("x", "y", "w", "h")}
    if not all(type(number) in (int, float) and 0 <= number <= 100 for number in box.values()):
        return None
    if box["w"] <= 0 or box["h"] <= 0 or box["x"] + box["w"] > 100.0001 or box["y"] + box["h"] > 100.0001:
        return None
    return box


def visual_snapshot(config):
    """Export no names, URLs, credentials, applies, schedules, entities or media."""
    layout = config.get("layout")
    layout = layout if isinstance(layout, dict) else {}
    widgets = config.get("widgets")
    kinds = {"calendar", "clock", "news", "wall-weather", "wall-prices", "wall-offers",
             "wall-status", "text", "image", "lovelace", "toggle", "state", "gauge",
             "button", "brightness", "temperature", "history"}
    shells = []
    for row in widgets[:22] if isinstance(widgets, list) else ():
        if not isinstance(row, dict):
            continue
        box, kind = exact_box(row), row.get("kind")
        if box and isinstance(kind, str) and kind in kinds:
            layer = row.get("z")
            shells.append({"kind": kind, **box, "z": layer if type(layer) is int and 0 <= layer <= 29 else 0})
    return {"format": "tiny-liveboard-visual", "version": 1,
            "layout": {key: box for key in _VISUAL_SLOTS if (box := exact_box(layout.get(key)))},
            "widgets": shells}


def parse_rows(data, key):
    rows = data.get(key, [])
    if not isinstance(rows, list) or len(rows) > 20:
        raise ValueError("Invalid Google list")
    return [row for row in rows if isinstance(row, dict)]


async def preview(request, service):
    if service == "tasks":
        data = await request("GET", TASKS_URL, params=TASK_PARAMS)
        items = []
        for row in parse_rows(data, "items"):
            title = bounded_text(row.get("title"))
            if not title or row.get("status") != "needsAction" or row.get("deleted") or row.get("hidden"):
                continue
            due = row.get("due", "")
            try:
                due = datetime.fromisoformat(due.replace("Z", "+00:00")).date().isoformat() if isinstance(due, str) and due else ""
            except (ValueError, OverflowError):
                due = ""
            items.append({"title": title, "due": due})
    elif service == "contacts":
        data = await request("GET", CONTACTS_URL, params=CONTACT_PARAMS)
        items = []
        for row in parse_rows(data, "connections"):
            names = row.get("names")
            name = bounded_text(names[0].get("displayName")) if isinstance(names, list) and names and isinstance(names[0], dict) else ""
            if name:
                items.append({"title": name})
    elif service == "gmail":
        data = await request("GET", GMAIL_URL, params={"fields": "id,messagesTotal,messagesUnread"})
        total, unread = data.get("messagesTotal"), data.get("messagesUnread")
        if data.get("id") != "INBOX" or not all(type(value) is int for value in (total, unread)) or not 0 <= unread <= total:
            raise ValueError("Invalid Gmail inbox counts")
        return {"items": [], "more": False, "inbox": {"total": total, "unread": unread}}
    elif service == "drive":
        data = await request("GET", DRIVE_URL, params={
            "spaces": "appDataFolder", "q": "trashed = false and name contains 'TinyLiveBoard-visual-'",
            "pageSize": "20", "orderBy": "modifiedTime desc", "fields": "nextPageToken,files(id,name)",
        })
        items = [{"id": row["id"], "title": row["name"]} for row in parse_rows(data, "files")
                 if isinstance(row.get("id"), str) and _FILE_ID.fullmatch(row["id"])
                 and isinstance(row.get("name"), str) and _BACKUP.fullmatch(row["name"])]
    else:
        raise ValueError("Unknown Google service")
    return {"items": items, "more": bool(data.get("nextPageToken"))}


async def backup(request, config):
    snapshot = visual_snapshot(config)
    if not snapshot["widgets"] and not snapshot["layout"]:
        raise ValueError("No explicitly saved positions")
    name = "TinyLiveBoard-visual-" + datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + secrets.token_hex(6) + ".json"
    body = MultipartWriter("related")
    body.append_json({"name": name, "parents": ["appDataFolder"], "mimeType": "application/json"})
    body.append(json.dumps(snapshot, ensure_ascii=False).encode(), {"Content-Type": "application/json"})
    result = await request("POST", UPLOAD_URL, data=body, params={
        "uploadType": "multipart", "fields": "id,name",
    })
    key = result.get("id")
    if result.get("name") != name or not isinstance(key, str) or not _FILE_ID.fullmatch(key):
        raise ValueError("Google did not confirm the layout backup")
    return {"title": name}


async def read_backup(request, file_id):
    if not isinstance(file_id, str) or not _FILE_ID.fullmatch(file_id):
        raise ValueError("Invalid backup ID")
    metadata = await request("GET", DRIVE_URL + "/" + file_id, params={"fields": "id,name,spaces,mimeType,size"})
    name, size = metadata.get("name"), metadata.get("size")
    if (metadata.get("id") != file_id or metadata.get("spaces") != ["appDataFolder"]
            or metadata.get("mimeType") != "application/json"
            or not isinstance(name, str) or not _BACKUP.fullmatch(name)
            or not isinstance(size, str) or not re.fullmatch(r"[1-9][0-9]{0,4}", size) or int(size) > 10000):
        raise ValueError("Not a visual backup")
    data = await request("GET", DRIVE_URL + "/" + file_id, params={"alt": "media"}, max_bytes=10000)
    if data != visual_snapshot(data):
        raise ValueError("Invalid visual backup")
    return {"title": name, "snapshot": data}


YOUTUBE_URL = "https://youtube.googleapis.com/youtube/v3/videos"
PICKER_URL = "https://photospicker.googleapis.com/v1"
_VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}\Z")


async def youtube_lookup(request, video):
    if not isinstance(video, str) or not _VIDEO_ID.fullmatch(video):
        raise ValueError("Invalid video ID")
    data = await request("GET", YOUTUBE_URL, params={
        "id": video, "part": "snippet,contentDetails",
        "fields": "items(id,snippet(title,channelTitle),contentDetails(duration))",
    })
    for row in parse_rows(data, "items"):
        if row.get("id") != video or not isinstance(row.get("snippet"), dict):
            continue
        details = row.get("contentDetails")
        duration = bounded_text(details.get("duration"), 32) if isinstance(details, dict) else ""
        return {"items": [{"title": bounded_text(row["snippet"].get("title")),
                           "channel": bounded_text(row["snippet"].get("channelTitle")),
                           "duration": duration}], "more": False}
    return {"items": [], "more": False}


def photos_url(value, *, picker):
    """Only Google's selection page or first-party generated image hosts."""
    from urllib.parse import urlsplit
    if not isinstance(value, str) or len(value) > 1600 or any(c.isspace() for c in value) or "\\" in value:
        raise ValueError("Invalid Photos URL")
    url = urlsplit(value)
    if (url.scheme != "https" or url.username or url.password or url.port is not None
            or url.query or url.fragment):
        raise ValueError("Invalid Photos URL")
    if picker:
        if url.hostname != "photos.google.com" or not re.fullmatch(r"/picker(?:/[A-Za-z0-9_-]+){0,4}/?", url.path):
            raise ValueError("Invalid Picker URL")
    elif not (re.fullmatch(r"lh[3-6]\.googleusercontent\.com", url.hostname or "")
              and re.fullmatch(r"/[A-Za-z0-9_/.-]+", url.path) and ".." not in url.path):
        raise ValueError("Invalid Photos content URL")
    return value


async def photos_start(request):
    data = await request("POST", PICKER_URL + "/sessions", json={"pickingConfig": {"maxItemCount": "3"}})
    key = data.get("id")
    if not isinstance(key, str) or not _FILE_ID.fullmatch(key):
        raise ValueError("Invalid Picker session")
    return key, photos_url(data.get("pickerUri"), picker=True)


async def photos_finish(request, key):
    """Explicit check only; no background poll, download or stored media."""
    path = PICKER_URL + "/sessions/" + key
    status = await request("GET", path)
    if status.get("id") != key:
        raise ValueError("Invalid Picker session response")
    if status.get("mediaItemsSet") is not True:
        config = status.get("pollingConfig", {})
        delay = config.get("pollInterval") if isinstance(config, dict) else None
        match = re.fullmatch(r"(\d{1,3})(?:\.\d{1,9})?s", delay or "") if isinstance(delay, str) else None
        seconds = max(5, min(300, int(match[1]) + 1)) if match else 10
        return {"ready": False, "delay": seconds}
    data = await request("GET", PICKER_URL + "/mediaItems", params={"sessionId": key, "pageSize": "3"})
    items = []
    for row in parse_rows(data, "mediaItems")[:3]:
        media = row.get("mediaFile")
        if row.get("type") != "PHOTO" or not isinstance(media, dict):
            continue
        try:
            url = photos_url(media.get("baseUrl"), picker=False)
        except ValueError:
            continue
        photo = await request("GET", url + "=w480-h320", picture=True)
        items.append({**photo, "title": bounded_text(media.get("filename"))})
    return {"ready": True, "items": items}


async def photos_cleanup(request, key):
    await request("DELETE", PICKER_URL + "/sessions/" + key)


DRIVE_MEDIA_MAX = 8 * 1024 * 1024
DRIVE_MEDIA_TYPES = frozenset(("video/mp4", "audio/mp4", "audio/mpeg", "audio/wav",
                               "video/webm", "audio/webm", "audio/ogg"))


def drive_media_header(mime, content):
    """Match the actual media container before handing it to a browser decoder."""
    if len(content) < 12:
        return False
    if mime in ("video/mp4", "audio/mp4"):
        return content[4:8] == b"ftyp" and 12 <= int.from_bytes(content[:4], "big") <= len(content)
    if mime == "audio/mpeg":
        return content[:3] == b"ID3" or content[0] == 255 and content[1] & 224 == 224
    if mime == "audio/wav":
        return content[:4] == b"RIFF" and content[8:12] == b"WAVE"
    if mime in ("video/webm", "audio/webm"):
        return content[:4] == bytes.fromhex("1a45dfa3")
    return mime == "audio/ogg" and content[:4] == b"OggS"


async def read_drive_media(request, key):
    """Read precisely one file previously opened with this OAuth application."""
    if not isinstance(key, str) or not _FILE_ID.fullmatch(key):
        raise ValueError("Invalid Drive media ID")
    url = DRIVE_URL + "/" + key
    metadata = await request("GET", url, max_bytes=8192, params={
        "fields": "id,name,mimeType,size,trashed,isAppAuthorized,capabilities(canDownload)",
    })
    mime = metadata.get("mimeType")
    size = metadata.get("size")
    capabilities = metadata.get("capabilities")
    if (metadata.get("id") != key or metadata.get("trashed") is not False
            or metadata.get("isAppAuthorized") is not True
            or not isinstance(capabilities, dict) or capabilities.get("canDownload") is not True
            or not isinstance(mime, str) or mime not in DRIVE_MEDIA_TYPES
            or not isinstance(size, str) or not re.fullmatch(r"[1-9][0-9]{0,7}", size)
            or not 12 <= int(size) <= DRIVE_MEDIA_MAX):
        raise ValueError("Unsupported or unauthorized Drive media")
    raw = (await request("GET", url, params={"alt": "media"}, media=(mime, int(size)))).get("data")
    if not isinstance(raw, bytes) or len(raw) != int(size) or not drive_media_header(mime, raw):
        raise ValueError("Drive media content did not match metadata")
    return {"title": bounded_text(metadata.get("name")) or "Valgt medie", "mime": mime,
            "data": base64.b64encode(raw).decode("ascii")}
