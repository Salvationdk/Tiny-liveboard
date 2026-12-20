"""Optional Google authorization for Tiny LiveBoard, separate from HA sign-in."""
import asyncio
import base64
import hashlib
import json
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode, urlsplit

from aiohttp import ClientError, ClientTimeout, web

CALLBACK_PATH = "/api/tiny_liveboard/google/callback"
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
REVOKE_URL = "https://oauth2.googleapis.com/revoke"
USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
SCOPE = "openid email"
IDENTITY_SCOPES = {"openid", "email", "https://www.googleapis.com/auth/userinfo.email"}
CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events.owned.readonly"
CALENDAR_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events"
TTL = 600
DRIVE_INSTALL = "https://www.googleapis.com/auth/drive.install"
SERVICE_SCOPES = {
    "tasks": "https://www.googleapis.com/auth/tasks.readonly",
    "contacts": "https://www.googleapis.com/auth/contacts.readonly",
    "drive": "https://www.googleapis.com/auth/drive.appdata",
    "drive_media": "https://www.googleapis.com/auth/drive.file",
    "photos": "https://www.googleapis.com/auth/photospicker.mediaitems.readonly",
    "youtube": "https://www.googleapis.com/auth/youtube.readonly",
    "gmail": "https://www.googleapis.com/auth/gmail.labels",
}


class GoogleLinkError(Exception):
    """Fixed message that is safe to show in Studio."""


class GoogleCalendarReconnectError(GoogleLinkError):
    """The owner must explicitly renew the existing calendar grant."""

    def __init__(self):
        super().__init__("Godkend Google Kalender igen for at se dine aftaler.")


def validate_client(client_id, client_secret, redirect):
    if not re.fullmatch(r"[a-zA-Z0-9._-]{1,220}\.apps\.googleusercontent\.com", client_id):
        raise GoogleLinkError("Ugyldigt Google OAuth-klient-id.")
    if not re.fullmatch(r"[a-zA-Z0-9_-]{1,256}", client_secret):
        raise GoogleLinkError("Ugyldig klienthemmelighed.")
    try:
        url = urlsplit(redirect)
        valid = (url.scheme == "https" and url.hostname and "." in url.hostname
                 and not url.username and not url.password and url.port in (None, 443)
                 and url.path == CALLBACK_PATH and not url.query and not url.fragment
                 and not any(ch.isspace() for ch in redirect))
    except ValueError:
        valid = False
    if not valid:
        raise GoogleLinkError("Brug den registrerede HTTPS-adresse med " + CALLBACK_PATH + ".")
    return {"client_id": client_id, "client_secret": client_secret, "redirect": redirect}


def valid_token(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[!-~]{1,4096}", value))


def bearer(response):
    access = response.get("access_token")
    if not valid_token(access) or str(response.get("token_type", "")).lower() != "bearer":
        raise GoogleLinkError("Google gav ikke en gyldig adgang.")
    return {"Authorization": "Bearer " + access}


class GoogleLink:
    def __init__(self, store, session, clock=time.monotonic):
        self.store = store
        self.session = session
        self.clock = clock
        self._data = {}
        self.pending = {}
        self.service_requests = set()
        self.lock = asyncio.Lock()

    async def load(self):
        value = await self.store.async_load() or {}
        rows = value.get("owners", {}) if isinstance(value, dict) else None
        if not isinstance(rows, dict) or any(
            not isinstance(row, dict) or not isinstance(row.get("client"), dict)
            or not isinstance(row.get("account", {}), dict)
            or not isinstance(row.get("services", {}), dict) for row in rows.values()
        ):
            raise ValueError("Invalid Google account store")
        self._data = rows

    async def _save(self, owner, row):
        next_data = {**self._data, owner: row}
        try:
            await self.store.async_save({"owners": next_data})
        except (OSError, ValueError, TypeError) as err:
            raise GoogleLinkError("Google-indstillingerne kunne ikke gemmes.") from err
        self._data = next_data

    def _expire(self):
        now = self.clock()
        for owner in list(self.pending):
            if self.pending[owner]["until"] <= now:
                del self.pending[owner]

    def status(self, owner):
        self._expire()
        row = self._data.get(owner, {})
        linked = row.get("account", {})
        pending = self.pending.get(owner, {})
        staged = pending.get("account", {})
        return {"configured": bool(row.get("client")), "linked": bool(linked),
                "email": linked.get("email", ""), "pending": bool(pending),
                "calendar_linked": linked.get("calendar_read") is True,
                "calendar_pending": pending.get("calendar") is True,
                "services": {name: bool(self._service_grant(row, name)) for name in SERVICE_SCOPES},
                "service_pending": pending.get("service", ""),
                "confirm_email": staged.get("email", ""),
                "redirect": row.get("client", {}).get("redirect", "")}

    @staticmethod
    def _display_revision(row):
        revision = row.get("display_revision", 0)
        return revision if type(revision) is int and revision >= 0 else 0

    @staticmethod
    def _display_id(value):
        return isinstance(value, str) and re.fullmatch(r"[a-f0-9]{32}", value) is not None

    def calendar_display_settings(self, owner):
        """Return safe settings only to the owner's authenticated admin view."""
        row = self._data.get(owner, {})
        safe = {"revision": self._display_revision(row), "enabled": False}
        grant, account = row.get("display_grant"), row.get("account", {})
        subject = account.get("subject")
        if (isinstance(grant, dict) and isinstance(subject, str) and subject
                and account.get("calendar_read") is True and grant.get("subject") == subject
                and self._display_id(grant.get("board_id")) and self._display_id(grant.get("device_id"))):
            safe.update(enabled=True, board_id=grant["board_id"], device_id=grant["device_id"])
        return safe

    async def set_calendar_display(self, owner, *, expected_revision, enabled,
                                   can_use_target, board_id=None, device_id=None):
        """Private settings write; the caller must authorize HA owner and target."""
        async with self.lock:
            row = self._data.get(owner)
            if row is None:
                raise GoogleLinkError("Knyt først din Google-konto til Studio.")
            revision = self._display_revision(row)
            if type(expected_revision) is not int or expected_revision != revision:
                raise GoogleLinkError("Kalendervalget er ændret. Genindlæs og prøv igen.")
            if type(enabled) is not bool:
                raise GoogleLinkError("Kalendervalget er ugyldigt.")
            proposed = {**row, "display_revision": revision + 1}
            if enabled:
                account = row.get("account", {})
                subject = account.get("subject")
                if account.get("calendar_read") is not True or not isinstance(subject, str) or not subject:
                    raise GoogleLinkError("Godkend først læseadgang til din Google Kalender.")
                if (not self._display_id(board_id) or not self._display_id(device_id)
                        or can_use_target(owner, board_id, device_id) is not True):
                    raise GoogleLinkError("Vælg en registreret skærm og et LiveBoard, du har adgang til.")
                # Copy only the confirmed subject and exact target, never event data.
                proposed["display_grant"] = {"subject": subject, "board_id": board_id, "device_id": device_id}
            else:
                proposed.pop("display_grant", None)
            await self._save(owner, proposed)
            return self.calendar_display_settings(owner)

    async def configure(self, owner, client_id, secret, redirect):
        client = validate_client(client_id, secret, redirect)
        async with self.lock:
            row = self._data.get(owner, {})
            if row.get("account"):
                raise GoogleLinkError("Frakobl den eksisterende Google-konto først.")
            if owner not in self._data and len(self._data) >= 16:
                raise GoogleLinkError("Der er ikke plads til flere kontotilknytninger.")
            configured = {"client": client}
            if "display_revision" in row:
                configured["display_revision"] = self._display_revision(row) + 1
            await self._save(owner, configured)
            self.pending.pop(owner, None)

    async def begin(self, owner, calendar=False, *, service=None):
        async with self.lock:
            self._expire()
            row = self._data.get(owner, {})
            client = row.get("client")
            previous = row.get("account", {})
            if (service is not None and (service not in SERVICE_SCOPES or calendar or not previous)):
                raise GoogleLinkError("Knyt først en Google-konto til Studio.")
            if not client or (previous and not calendar and not service):
                raise GoogleLinkError("Indstil OAuth-klienten, eller frakobl den nuværende konto først.")
            if owner in self.pending:
                raise GoogleLinkError("Afslut eller annullér den ventende godkendelse først.")
            state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
            challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode()
            self.pending[owner] = {"state": state, "verifier": verifier,
                                   "calendar": calendar, "service": service or "", "until": self.clock() + TTL}
            return AUTH_URL + "?" + urlencode({
                "client_id": client["client_id"], "redirect_uri": client["redirect"],
                "response_type": "code",
                "scope": SCOPE + (" " + CALENDAR_SCOPE if calendar else
                                  " " + SERVICE_SCOPES[service] if service else "")
                         + (" " + DRIVE_INSTALL if service == "drive_media" else ""),
                "access_type": "offline", "prompt": "consent",
                "state": state, "code_challenge": challenge, "code_challenge_method": "S256",
            })

    async def _json(self, method, url, *, max_bytes=None, picture=False, media=None, **kwargs):
        try:
            async with self.session.request(method, url, allow_redirects=False,
                                            timeout=ClientTimeout(total=30 if media is not None else 10), **kwargs) as result:
                if method == "DELETE" and result.status in (200, 204):
                    return {}
                if result.status != 200:
                    if (result.status == 400 and method == "POST" and url == TOKEN_URL
                            and kwargs.get("data", {}).get("grant_type") == "refresh_token"):
                        error = await result.json()
                        if isinstance(error, dict) and error.get("error") == "invalid_grant":
                            raise GoogleCalendarReconnectError()
                    raise GoogleLinkError("Google gennemførte ikke godkendelsen.")
                if media is not None:
                    mime, expected = media
                    if result.content_type not in (mime, "application/octet-stream"):
                        raise GoogleLinkError("Google returnerede ikke det valgte medieformat.")
                    chunks = bytearray()
                    async for chunk in result.content.iter_chunked(65536):
                        if len(chunks) + len(chunk) > expected:
                            raise GoogleLinkError("Drive-filen ændrede størrelse eller er for stor.")
                        chunks.extend(chunk)
                    if len(chunks) != expected:
                        raise GoogleLinkError("Drive-filen blev ikke hentet helt.")
                    data = {"data": bytes(chunks)}
                elif picture:
                    mime = result.content_type
                    if mime not in ("image/jpeg", "image/png", "image/webp"):
                        raise GoogleLinkError("Google returnerede ikke et understøttet billede.")
                    chunks = bytearray()
                    async for chunk in result.content.iter_chunked(4096):
                        if len(chunks) + len(chunk) > 160000:
                            raise GoogleLinkError("Billedforhåndsvisningen er for stor.")
                        chunks.extend(chunk)
                    magic = (mime == "image/jpeg" and chunks.startswith(b"\xff\xd8\xff") or
                             mime == "image/png" and chunks.startswith(b"\x89PNG\r\n\x1a\n") or
                             mime == "image/webp" and chunks.startswith(b"RIFF") and chunks[8:12] == b"WEBP")
                    if not magic:
                        raise GoogleLinkError("Google returnerede ikke et gyldigt billede.")
                    data = {"mime": mime, "image": base64.b64encode(chunks).decode("ascii")}
                elif max_bytes is None:
                    data = await result.json()
                else:
                    chunks = bytearray()
                    async for chunk in result.content.iter_chunked(4096):
                        if len(chunks) + len(chunk) > max_bytes:
                            raise GoogleLinkError("Google-filen er for stor.")
                        chunks.extend(chunk)
                    data = json.loads(chunks.decode("utf-8"))
        except (ClientError, TimeoutError, ValueError) as err:
            raise GoogleLinkError("Google svarer ikke eller gav et ugyldigt svar.") from err
        if not isinstance(data, dict):
            raise GoogleLinkError("Google gav et ugyldigt svar.")
        return data

    async def complete(self, state, code, error, authorize):
        async with self.lock:
            self._expire()
            if not re.fullmatch(r"[a-zA-Z0-9_-]{43}", state):
                return False
            owner = next((key for key, value in self.pending.items()
                          if value.get("state") and secrets.compare_digest(value["state"], state)), None)
            if owner is None:
                return False
            request = self.pending.pop(owner)
            if error or not code or len(code) > 2048 or not await authorize(owner):
                return False
            client = self._data[owner]["client"]
            token = await self._json("POST", TOKEN_URL, data={
                "grant_type": "authorization_code", "code": code, "code_verifier": request["verifier"],
                "client_id": client["client_id"], "client_secret": client["client_secret"],
                "redirect_uri": client["redirect"],
            })
            headers = bearer(token)
            granted = token.get("scope")
            scopes = set(granted.split()) if isinstance(granted, str) else set()
            calendar = request["calendar"]
            service = request.get("service", "")
            required = CALENDAR_SCOPE if calendar else SERVICE_SCOPES.get(service)
            allowed = IDENTITY_SCOPES | ({required} if required else set())
            if service == "drive_media":
                allowed |= {DRIVE_INSTALL}
            if (not scopes or not scopes <= allowed or (required and required not in scopes)
                    or (service == "drive_media" and DRIVE_INSTALL not in scopes)):
                return False
            identity = await self._json("GET", USERINFO_URL, headers=headers)
            email, subject = identity.get("email"), identity.get("sub")
            if (identity.get("email_verified") is not True or not isinstance(email, str)
                    or not re.fullmatch(r"[^\s@]+@[^\s@]+", email) or len(email) > 254
                    or not isinstance(subject, str) or not subject or len(subject) > 255):
                return False
            previous = self._data[owner].get("account", {})
            if ((previous and subject != previous.get("subject")) or (service and not previous)
                    or not await authorize(owner)):
                return False
            refresh = token.get("refresh_token")
            if required and not valid_token(refresh):
                return False
            revocable = refresh if valid_token(refresh) else token["access_token"]
            self.pending[owner] = {"until": self.clock() + TTL, "calendar": calendar,
                                   "service": service, "upgrade": bool(previous), "account": {
                "email": email, "subject": subject, "revocation_token": revocable,
                "calendar_read": calendar,
            }}
            return True

    async def confirm(self, owner):
        async with self.lock:
            self._expire()
            staged = self.pending.get(owner, {})
            account = staged.get("account")
            if not account:
                raise GoogleLinkError("Der er ingen godkendt konto at bekræfte.")
            row = self._data[owner]
            service = staged.get("service")
            if service:
                if account["subject"] != row.get("account", {}).get("subject"):
                    raise GoogleLinkError("Tjenesten skal bruge samme Google-konto.")
                grant = {"subject": account["subject"], "revocation_token": account["revocation_token"]}
                await self._save(owner, {**row, "services": {**row.get("services", {}), service: grant}})
            else:
                await self._save(owner, {**row, "account": account})
            self.pending.pop(owner, None)

    @staticmethod
    def _service_grant(row, service):
        grant = row.get("services", {}).get(service)
        if (service in SERVICE_SCOPES and isinstance(grant, dict) and grant.get("subject")
                and grant.get("subject") == row.get("account", {}).get("subject")
                and valid_token(grant.get("revocation_token"))):
            return grant
        return None

    def service_stamp(self, owner, service):
        row = self._data.get(owner)
        return row if row and self._service_grant(row, service) else None

    async def disable_service(self, owner, service):
        async with self.lock:
            row = self._data.get(owner, {})
            if service not in SERVICE_SCOPES or "client" not in row:
                raise GoogleLinkError("Google-tjenesten er ikke tilgængelig.")
            services = dict(row.get("services", {}))
            services.pop(service, None)
            await self._save(owner, {**row, "services": services})
            if self.pending.get(owner, {}).get("service") == service:
                self.pending.pop(owner, None)

    async def use_service(self, owner, service, *, revalidate, action):
        """One private operation, with the exact grant checked at each network boundary."""
        row = self._data.get(owner, {})
        grant = self._service_grant(row, service)
        if grant is None:
            raise GoogleLinkError("Godkend først den valgte Google-tjeneste.")
        key = (owner, service)
        if key in self.service_requests:
            raise GoogleLinkError("Den valgte Google-tjeneste arbejder allerede.")
        self.service_requests.add(key)
        try:
            async def check():
                if self._data.get(owner) is not row or not await revalidate() or self._data.get(owner) is not row:
                    raise GoogleLinkError("Adgangen blev ændret. Ingen data vises.")
            await check()
            client = row["client"]
            token = await self._json("POST", TOKEN_URL, data={
                "grant_type": "refresh_token", "refresh_token": grant["revocation_token"],
                "client_id": client["client_id"], "client_secret": client["client_secret"],
            })
            await check()
            scope = token.get("scope")
            required = SERVICE_SCOPES[service]
            allowed = IDENTITY_SCOPES | {required}
            if service == "drive_media":
                allowed |= {DRIVE_INSTALL}
            if scope is not None and (not isinstance(scope, str) or required not in scope.split()
                                      or not set(scope.split()) <= allowed):
                raise GoogleLinkError("Godkend den valgte Google-tjeneste igen.")
            headers = bearer(token)

            async def request(method, url, **kwargs):
                await check()
                reply = await self._json(method, url, headers={**headers, **kwargs.pop("headers", {})}, **kwargs)
                await check()
                return reply

            result = await action(request)
            await check()
            return result
        except GoogleCalendarReconnectError as exc:
            raise GoogleLinkError("Godkend den valgte Google-tjeneste igen.") from exc
        finally:
            self.service_requests.discard(key)

    async def _calendar_headers(self, client, refresh):
        token = await self._json("POST", TOKEN_URL, data={
            "grant_type": "refresh_token", "refresh_token": refresh,
            "client_id": client["client_id"], "client_secret": client["client_secret"],
        })
        headers = bearer(token)
        scopes = token.get("scope")
        if scopes is not None and (not isinstance(scopes, str) or
                CALENDAR_SCOPE not in scopes.split() or
                not set(scopes.split()) <= IDENTITY_SCOPES | {CALENDAR_SCOPE}):
            raise GoogleCalendarReconnectError()
        return headers

    async def calendar_preview(self, owner):
        """Read an intentionally small preview; never expose tokens or store event data."""
        async with self.lock:
            row = self._data.get(owner, {})
            account = row.get("account", {})
            refresh = account.get("revocation_token")
            if account.get("calendar_read") is not True or not valid_token(refresh):
                raise GoogleLinkError("Godkend først læseadgang til Google Kalender.")
            client = row["client"]
            headers = await self._calendar_headers(client, refresh)
            now = datetime.now(timezone.utc)
            data = await self._json("GET", CALENDAR_URL, headers=headers, params={
                "timeMin": now.isoformat(timespec="seconds"),
                "timeMax": (now + timedelta(days=14)).isoformat(timespec="seconds"),
                "singleEvents": "true", "orderBy": "startTime", "showDeleted": "false",
                "maxResults": "20", "fields": "nextPageToken,items(status,summary,start(date,dateTime))",
            })
            items = data.get("items", [])
            if not isinstance(items, list):
                raise GoogleLinkError("Google Kalender gav et ugyldigt svar.")
            preview = []
            for item in items[:20]:
                if not isinstance(item, dict) or item.get("status") == "cancelled":
                    continue
                start = item.get("start")
                if not isinstance(start, dict):
                    continue
                when = start.get("dateTime") or start.get("date")
                if not isinstance(when, str) or not re.fullmatch(r"[0-9T:Z+.-]{10,40}", when):
                    continue
                title = item.get("summary")
                preview.append({"when": when, "title": title[:180] if isinstance(title, str) and title else "Aftale"})
            return {"items": preview, "more": bool(data.get("nextPageToken"))}

    async def calendar_display_window(self, owner, *, authorize, project, revalidate=None):
        """Read a small busy window for a trusted, current server-side screen.

        No lock is held during the provider calls: a disable or disconnect can
        take effect immediately. Recheck the exact settings/account row and the
        screen after each await. The projector must return only the allowed
        window, never return the provider response to a client.
        """
        unavailable = {"status": "unavailable", "blocks": []}
        row = self._data.get(owner)
        if row is None:
            return unavailable
        choice = self.calendar_display_settings(owner)
        account = row.get("account", {})
        subject = account.get("subject")
        refresh = account.get("revocation_token")
        if not choice["enabled"] or not valid_token(refresh):
            return unavailable

        def still_allowed():
            return (self._data.get(owner) is row
                    and authorize(owner, subject, choice["board_id"], choice["device_id"]) is True)

        if not still_allowed() or (revalidate is not None and not await revalidate()):
            return unavailable
        if not still_allowed():
            return unavailable
        now = datetime.now(timezone.utc)
        params = {
            "timeMin": now.isoformat(timespec="seconds"),
            "timeMax": (now + timedelta(hours=48)).isoformat(timespec="seconds"),
            "singleEvents": "true", "orderBy": "startTime", "showDeleted": "false",
            "maxResults": "20",
            "fields": "nextPageToken,items(status,transparency,start(date,dateTime),end(date,dateTime))",
        }
        blocks = []
        seen_tokens = set()
        try:
            headers = await self._calendar_headers(row["client"], refresh)
            for _ in range(3):
                if (not still_allowed() or (revalidate is not None and not await revalidate())
                        or not still_allowed()):
                    return unavailable
                data = await self._json("GET", CALENDAR_URL, headers=headers, params=dict(params))
                if (not still_allowed() or (revalidate is not None and not await revalidate())
                        or not still_allowed()):
                    return unavailable
                if not isinstance(data, dict):
                    return unavailable
                items = data.get("items", [])
                if not isinstance(items, list) or len(items) > 20:
                    return unavailable
                blocks.extend(project(owner, subject, choice["board_id"], choice["device_id"], items))
                token = data.get("nextPageToken")
                if token is not None and not valid_token(token):
                    return unavailable
                if len(blocks) > 20:
                    return {"status": "incomplete", "blocks": blocks[:20]}
                if token is None:
                    return {"status": "complete", "blocks": blocks}
                if token in seen_tokens:
                    break
                seen_tokens.add(token)
                params["pageToken"] = token
        except GoogleLinkError:
            return unavailable
        return {"status": "incomplete", "blocks": blocks}

    async def _revoke(self, account):
        token = account.get("revocation_token")
        if not token:
            return False
        try:
            async with self.session.request("POST", REVOKE_URL, data={"token": token},
                                            allow_redirects=False, timeout=ClientTimeout(total=10)) as response:
                return response.status == 200
        except (ClientError, TimeoutError):
            return False

    async def cancel(self, owner):
        async with self.lock:
            pending = self.pending.pop(owner, {})
            account = pending.get("account")
            # Revocation can revoke the existing Google grant too; do not do this on upgrade cancellation.
            if account and pending.get("upgrade"):
                return False
            return await self._revoke(account) if account else None

    async def disconnect(self, owner):
        async with self.lock:
            row = self._data.get(owner, {})
            account = row.get("account")
            if not account:
                raise GoogleLinkError("Der er ingen tilknyttet Google-konto.")
            cleared = {"client": row["client"]}
            if "display_revision" in row:
                cleared["display_revision"] = self._display_revision(row) + 1
            await self._save(owner, cleared)
            self.pending.pop(owner, None)
            # Provider revocation may remove every scope for one OAuth client. The
            # explicit full disconnect is the only place where we do this.
            revocables = {item["revocation_token"]: item
                          for item in [account, *(row.get("services", {}).values())]
                          if isinstance(item, dict) and valid_token(item.get("revocation_token"))}
            results = await asyncio.gather(*(self._revoke(item) for item in revocables.values()))
            return bool(results) and all(results)

    def close(self):
        self.pending.clear()


def callback_response(success):
    message = ("Google svarede. Gå tilbage til Tiny LiveBoard Studio og bekræft kontonavnet."
               if success else "Tilknytningen blev ikke gennemført. Start igen i Tiny LiveBoard Studio.")
    return web.Response(text=message, status=200 if success else 400, headers={
        "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
        "X-Content-Type-Options": "nosniff",
    })
