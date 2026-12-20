"""Persistent screen registry and transient, connection-owned Studio sessions."""
import asyncio
from dataclasses import dataclass, field
import json
import re
import secrets
import time

from homeassistant.core import callback
from homeassistant.helpers.storage import Store
import voluptuous as vol

from .control_switch import validate_switch

DOMAIN = "tiny_liveboard"
DEVICE = vol.Match(r"^[0-9a-f]{32}\Z")
PROFILE = vol.All(str, vol.Length(max=64))
DIMENSION = vol.All(int, vol.Range(min=1, max=16384))
SIZE = {vol.Required("width"): DIMENSION, vol.Required("height"): DIMENSION}
METRICS = {
    vol.Required("viewport"): SIZE,
    vol.Required("screen"): SIZE,
    vol.Required("available"): SIZE,
    vol.Optional("resolution"): SIZE,
    vol.Required("dpr"): vol.All(vol.Coerce(float), vol.Range(min=.1, max=20)),
    vol.Required("orientation"): vol.In(("landscape", "portrait")),
    vol.Required("browser"): vol.All(str, vol.Length(max=180)),
    vol.Required("version"): vol.All(str, vol.Length(max=20)),
    vol.Optional("error", default=""): vol.All(str, vol.Length(max=100)),
}
VISUAL_KEYS = frozenset("""
    layout widgets visibility layers elementSettings dockNews screenFormat screenScale news newsColor breakingColor
    newsSpeed boardTheme themebg themesurface themetext themeaccent themeRadius themeGlass
    themeBlur themeFont themeWeight themeBackground themeDay themeNight themeDayStart
    themeNightStart nightStart nightEnd nightBrightness scaleBoard scaleTicker scaleReader scaleCapture
""".split())

LEASE = 20
MIN_UPDATE = .09
CONTROL_TIMEOUT = 15
CONTROL_RETENTION = 90
CONTROL_LIMIT = 128
GROUP_LIMIT = 32
GROUP_MEMBER_LIMIT = 16
GROUP_NAME_LIMIT = 64
GROUP_ID = re.compile(r"[0-9a-f]{32}\Z")


class RemoteError(Exception):
    """A fixed-length user-facing error without config data."""

    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def visual_settings(config):
    return {key: value for key, value in config.items() if key in VISUAL_KEYS}


LAYOUT_FIELDS = {"layout", "widgets", "visibility", "layers", "dockNews"}


def without_layout(config):
    """Restore standard geometry/widgets while retaining independent settings."""
    clean = {key: value for key, value in config.items() if key not in LAYOUT_FIELDS}
    if isinstance(clean.get("elementSettings"), dict):
        clean["elementSettings"] = {
            slot: {key: value for key, value in options.items()
                   if key not in {"removed", "hidden", "locked"}}
            for slot, options in clean["elementSettings"].items()
        }
    return clean


@dataclass
class Watcher:
    connection: object
    message_id: int
    profile: str
    seen: float = field(default_factory=time.monotonic)


@dataclass
class ControlRequest:
    owner: str
    device: str
    watch: Watcher
    profile: str
    board_id: str
    expected_profile: str
    deadline: float
    switched: bool = False
    applied: bool = False


@dataclass
class Edit:
    token: str
    connection: object
    message_id: int
    profile: str
    revision: int
    device_revision: int
    deadline: float = field(default_factory=lambda: time.monotonic() + LEASE)
    updated: float = 0
    live: dict | None = None


class RemoteStudio:
    def __init__(self, hass, config, profile_config, allowed_profile, validate_layout, config_lock):
        self.hass = hass
        self.store = Store(hass, 1, DOMAIN + ".devices", private=True, atomic_writes=True)
        self.group_store = Store(hass, 1, DOMAIN + ".screen_groups", private=True, atomic_writes=True)
        self.groups = {}
        self.group_revision = 0
        self.group_lock = asyncio.Lock()
        self.config = config
        self.profile_config = profile_config
        self.allowed_profile = allowed_profile
        self.validate_layout = validate_layout
        self.devices = {}
        self.primary = ""
        self.watchers = {}
        self.edits = {}
        self.debug_requests = {}
        self.control_requests = {}
        self.lock = asyncio.Lock()
        self.config_lock = config_lock

    @property
    def news_communication(self):
        if not hasattr(self, "_news_communication"):
            from homeassistant.auth.permissions.const import POLICY_READ
            from .news_communication import NewsCommunication
            storage = Store(self.hass, 1, DOMAIN + ".news_communication", private=True, atomic_writes=True)
            self._news_communication = NewsCommunication(storage, self.hass.states, POLICY_READ, RemoteError)
        return self._news_communication

    async def load(self, migrate_patch=None):
        stored = await self.store.async_load() or {}
        self.devices = stored.get("devices", {})
        self.primary = stored.get("primary", "")
        if migrate_patch is not None:
            changed = False
            for record in self.devices.values():
                saved = record.get("saved", {})
                migrated = {profile: visual_settings(migrate_patch(profile, patch))
                            for profile, patch in saved.items()}
                if migrated != saved:
                    record["saved"] = migrated
                    changed = True
            if changed:
                await self.store.async_save(self.storage())

        await self.load_groups()

    def group_data(self, name, members, *, require_known=True):
        name = name.strip() if isinstance(name, str) else ""
        if not name or len(name) > GROUP_NAME_LIMIT or not name.isprintable():
            raise RemoteError("invalid_group", "Gruppen skal have et navn på 1–64 tegn.")
        if (not isinstance(members, list) or not 1 <= len(members) <= GROUP_MEMBER_LIMIT
                or any(not isinstance(member, str) or not GROUP_ID.fullmatch(member)
                       or (require_known and member not in self.devices) for member in members)
                or len(members) != len(set(members))):
            raise RemoteError("invalid_group", "Vælg 1–16 forskellige registrerede skærme.")
        return {"name": name, "members": list(members)}

    async def load_groups(self):
        raw = await self.group_store.async_load()
        if not isinstance(raw, dict):
            return
        revision = raw.get("revision")
        rows = raw.get("groups")
        if type(revision) is not int or revision < 0 or not isinstance(rows, dict):
            return
        self.group_revision = revision
        names = set()
        for key, row in list(rows.items())[:GROUP_LIMIT]:
            if not isinstance(key, str) or not GROUP_ID.fullmatch(key) or not isinstance(row, dict):
                continue
            try:
                # Previously registered IDs can be temporarily absent after a hard restart.
                group = self.group_data(row.get("name"), row.get("members"), require_known=False)
            except RemoteError:
                continue
            name = group["name"].casefold()
            if name not in names:
                self.groups[key] = group
                names.add(name)

    def group_snapshot(self):
        return {"revision": self.group_revision, "groups": [
            {"id": key, "name": item["name"], "members": list(item["members"])}
            for key, item in self.groups.items()
        ]}

    async def update_group(self, msg, *, remove=False):
        async with self.group_lock:
            revision = msg["revision"]
            if type(revision) is not int or revision != self.group_revision:
                raise RemoteError("conflict", "Skærmgrupperne er ændret. Genindlæs og prøv igen.")
            key = msg.get("group_id")
            if (remove or key is not None) and (not isinstance(key, str) or key not in self.groups):
                raise RemoteError("not_found", "Skærmgruppen blev ikke fundet.")
            staged = dict(self.groups)
            if remove:
                del staged[key]
            else:
                item = self.group_data(msg["name"], msg["members"])
                if any(k != key and v["name"].casefold() == item["name"].casefold()
                       for k, v in staged.items()):
                    raise RemoteError("conflict", "Der findes allerede en skærmgruppe med det navn.")
                if key is None:
                    if len(staged) >= GROUP_LIMIT:
                        raise RemoteError("limit", "Der kan gemmes højst 32 skærmgrupper.")
                    key = secrets.token_hex(16)
                    if key in staged:
                        raise RemoteError("conflict", "Gruppen kunne ikke oprettes. Prøv igen.")
                staged[key] = item
            try:
                await self.group_store.async_save({"revision": revision + 1, "groups": staged})
            except OSError as err:
                raise RemoteError("storage_error", "Skærmgruppen kunne ikke gemmes.") from err
            self.groups = staged
            self.group_revision = revision + 1
            return self.group_snapshot()

    def storage(self):
        return {"devices": self.devices, "primary": self.primary}

    def check_owner(self, device, user):
        record = self.devices.get(device)
        if record and record["owner"] != user.id:
            raise RemoteError("unauthorized", "Denne skærm er registreret til en anden HA-bruger.")
        return record

    def register(self, device, user, metrics, profile):
        record = self.check_owner(device, user)
        if not self.allowed_profile(self.config(), user, profile):
            raise RemoteError("unauthorized", "Skærmprofilen er ikke tilladt.")
        if record is None:
            if len(self.devices) >= 128:
                raise RemoteError("limit", "Der kan registreres højst 128 skærme.")
            record = self.devices[device] = {"owner": user.id, "name": "", "revision": 0, "saved": {}}
        if record.get("metrics") != metrics or record.get("profile") != profile:
            record.update(metrics=metrics, profile=profile)
            self.store.async_delay_save(self.storage, 2)
        return record

    def effective_saved(self, record):
        saved = record["saved"]
        if record.get("layout_generation", 0) == self.config().get("_layout_generation", 0):
            return saved
        return {name: without_layout(patch) for name, patch in saved.items()}

    def reset_layout_sessions(self):
        for device in list(self.edits):
            self.end(device, "Layoutet er nulstillet.")
        for device in self.watchers:
            self.publish(device, layouts_reset=True)

    def snapshot(self, device, profile):
        saved = self.effective_saved(self.devices[device]).get(profile, {})
        edit = self.edits.get(device)
        live = edit.live if edit and edit.profile == profile else None
        return {"saved": saved, "live": live, "profile": profile,
                "editing": bool(edit and edit.profile == profile)}

    @staticmethod
    def _notify_closed(subscription, data):
        """A socket may already be gone while its subscription is being removed."""
        try:
            subscription.connection.send_event(subscription.message_id, data)
        except (OSError, RuntimeError):
            pass

    def publish(self, device, layouts_reset=False, *, closing=False):
        watch = self.watchers.get(device)
        if not watch:
            return
        if self.allowed_profile(self.config(), watch.connection.user, watch.profile):
            state = self.snapshot(device, watch.profile)
            if layouts_reset:
                state["layouts_reset"] = True
        else:
            state = {"saved": {}, "live": None, "profile": watch.profile, "editing": True}
        if closing:
            self._notify_closed(watch, state)
        else:
            watch.connection.send_event(watch.message_id, state)

    def watch(self, connection, msg):
        device, profile = msg["device"], msg["profile"]
        self.register(device, connection.user, msg["metrics"], profile)
        previous = self.watchers.get(device)
        if previous:
            self.end(device, "Forbindelsen til målskærmen blev erstattet.")
            previous.connection.subscriptions.pop(previous.message_id, None)
            self._notify_closed(previous, {"saved": {}, "live": None, "superseded": True})
        watch = self.watchers[device] = Watcher(connection, msg["id"], profile)

        def unsubscribe():
            if self.watchers.get(device) is watch:
                del self.watchers[device]
                self.end(device, "Forbindelsen til målskærmen blev afbrudt.",
                         unsubscribing=connection)

        connection.subscriptions[msg["id"]] = unsubscribe
        connection.send_result(msg["id"])
        self.publish(device)

    def measure(self, connection, msg):
        device, profile = msg["device"], msg["profile"]
        watch = self.watchers.get(device)
        if not watch or watch.connection is not connection:
            raise RemoteError("offline", "Skærmforbindelsen skal genetableres.")
        previous = self.devices[device]["metrics"]["viewport"]
        record = self.register(device, connection.user, msg["metrics"], profile)
        watch.seen = time.monotonic()
        if watch.profile != profile:
            watch.profile = profile
            self.end(device, "Målskærmen skiftede profil.")
            self.publish(device)
        elif previous != record["metrics"]["viewport"]:
            edit = self.edits.get(device)
            if edit:
                edit.connection.send_event(edit.message_id, {
                    "type": "target", "viewport": record["metrics"]["viewport"],
                })

    def switch_profile(self, connection, msg):
        device, profile = msg["device"], msg["profile"]
        watch = self.watchers.get(device)
        if not watch or watch.connection is not connection:
            raise RemoteError("offline", "Skærmforbindelsen skal genetableres.")
        if device in self.edits:
            raise RemoteError("busy", "Afslut live-redigeringen før du skifter LiveBoard.")
        if watch.profile != msg["expected_profile"]:
            raise RemoteError("conflict", "Skærmens aktive profil er ændret. Prøv igen.")
        if "board_id" in msg and self.config().get("_liveboard_ids", {}).get(profile) != msg["board_id"]:
            raise RemoteError("conflict", "LiveBoardets ID er ændret. Prøv igen.")
        request = None
        if "request_id" in msg:
            request = self.control_requests.get(msg["request_id"])
            if (not request or request.switched or request.deadline <= time.monotonic()
                    or request.device != device or request.watch is not watch
                    or request.profile != profile or request.board_id != msg.get("board_id")
                    or request.expected_profile != msg["expected_profile"]):
                raise RemoteError("conflict", "Fjernskiftet er ikke længere aktuelt.")
        # measure() checks profile access and device ownership before updating.
        self.measure(connection, msg)
        result = self.snapshot(device, profile)
        if request:
            request.switched = True
        return result

    def prune_controls(self, now):
        for key, request in list(self.control_requests.items()):
            if request.deadline + CONTROL_RETENTION <= now:
                del self.control_requests[key]

    def control_status(self, user, request_id):
        now = time.monotonic()
        self.prune_controls(now)
        request = self.control_requests.get(request_id)
        if not request or request.owner != user.id:
            raise RemoteError("not_found", "Fjernskiftet blev ikke fundet.")
        status = "applied" if request.applied else "timeout" if request.deadline <= now else "requested"
        return {"status": status, "device": request.device, "request_id": request_id}

    def control_applied(self, connection, msg):
        request_id, device = msg["request_id"], msg["device"]
        request = self.control_requests.get(request_id)
        watch = self.watchers.get(device)
        if (not request or request.device != device or request.watch is not watch
                or watch.connection is not connection or not request.switched
                or watch.profile != request.profile or request.deadline <= time.monotonic()
                or device in self.edits):
            raise RemoteError("conflict", "Fjernskiftet kunne ikke bekræftes.")
        config = self.config()
        if (config.get("_liveboard_ids", {}).get(request.profile) != request.board_id
                or not self.allowed_profile(config, connection.user, request.profile)):
            raise RemoteError("conflict", "LiveBoardet er ikke længere tilgængeligt.")
        request.applied = True
        if hasattr(self, "_selftests"):
            self._selftests.observe_switch(request, confirmed=True)
        return {"status": "applied", "device": device, "request_id": request_id}

    def control_snapshot(self):
        config = self.config()
        ids = config.get("_liveboard_ids", {})
        rows = self.list_devices()
        for row in rows:
            watch = self.watchers.get(row["device"])
            row["locked"] = row["device"] in self.edits
            row["allowedBoardIds"] = [
                board for name, board in ids.items()
                if watch and self.allowed_profile(config, watch.connection.user, name)
            ]
        return rows

    async def control_switch(self, user, msg):
        async with self.config_lock:
            return self._request_control_switch(user, msg)

    def _request_control_switch(self, user, msg):
        """Validate and enqueue one request; caller holds config_lock."""
        device = msg["device"]
        watch = self.watchers.get(device)
        config = self.config()
        ids = config.get("_liveboard_ids", {})
        profile = next((name for name, board in ids.items()
                        if board == msg["board_id"]), "")
        allowed = {name for name in ids if watch and
                   self.allowed_profile(config, watch.connection.user, name)}
        error = validate_switch(
            admin=user.is_admin, registered=device in self.devices,
            online=watch is not None, editing=device in self.edits,
            current_profile=watch.profile if watch else "",
            expected_profile=msg["expected_profile"],
            target_profile=profile, allowed_profiles=allowed)
        if error:
            raise RemoteError(error, "Fjernskift blev afvist.")
        now = time.monotonic()
        self.prune_controls(now)
        if (len(self.control_requests) >= CONTROL_LIMIT
                or any(r.device == device and r.watch is watch and not r.applied and r.deadline > now
                       for r in self.control_requests.values())):
            raise RemoteError("busy", "Vent på svar fra fjernskiftet, og prøv igen.")
        request_id = secrets.token_hex(16)
        self.control_requests[request_id] = ControlRequest(
            user.id, device, watch, profile, msg["board_id"], msg["expected_profile"],
            now + CONTROL_TIMEOUT)
        # A request is not a confirmed switch; the target must switch and then acknowledge.
        try:
            watch.connection.send_event(watch.message_id, {
                "control_switch": {"board_id": msg["board_id"], "request_id": request_id,
                                   "expected_profile": msg["expected_profile"]}})
        except (OSError, RuntimeError) as err:
            self.control_requests.pop(request_id, None)
            raise RemoteError("offline", "Skærmen kunne ikke modtage fjernskiftet.") from err
        if hasattr(self, "_selftests"):
            self._selftests.observe_switch(self.control_requests[request_id])
        return {"status": "requested", "device": device, "request_id": request_id}

    async def control_group_plan(self, user, group_id, board_id):
        """Read a fresh group preview without dispatching or saving anything."""
        async with self.group_lock, self.config_lock:
            if not (user.is_admin is True and getattr(user, "is_active", False) is True):
                raise RemoteError("unauthorized", "Kun en aktiv administrator kan skifte skærmgrupper.")
            group = self.groups.get(group_id)
            if group is None:
                raise RemoteError("not_found", "Skærmgruppen blev ikke fundet.")
            config = self.config()
            profile = next((name for name, value in config.get("_liveboard_ids", {}).items()
                            if name and value == board_id), "")
            if not profile:
                raise RemoteError("not_found", "LiveBoardet blev ikke fundet.")
            expected, rows = {}, []
            for device in group["members"]:
                watch = self.watchers.get(device)
                record = self.devices.get(device)
                if record is None or watch is None or time.monotonic() - watch.seen > 50:
                    reason = "offline"
                elif (record.get("owner") != watch.connection.user.id
                      or getattr(watch.connection.user, "is_active", False) is not True
                      or not self.allowed_profile(config, watch.connection.user, profile)):
                    reason = "unauthorized"
                elif device in self.edits:
                    reason = "busy"
                else:
                    reason = ""
                    expected[device] = watch.profile
                rows.append({"device": device, "status": "blocked", "reason": reason}
                            if reason else {"device": device, "status": "ready"})
            return {"group_id": group_id, "board_id": board_id, "revision": self.group_revision,
                    "expected_profiles": expected, "results": rows}

    async def control_group_switch(self, user, msg, *, resolve_user=None):
        async with self.group_lock, self.config_lock:
            if resolve_user is not None:
                requested_by = user.id
                user = await resolve_user(requested_by)
                if user is None or user.id != requested_by:
                    raise RemoteError("unauthorized", "Kun en aktiv administrator kan skifte skærmgrupper.")
            if not (user.is_admin is True and getattr(user, "is_active", False) is True):
                raise RemoteError("unauthorized", "Kun en aktiv administrator kan skifte skærmgrupper.")
            revision, key, board = msg["revision"], msg["group_id"], msg["board_id"]
            if type(revision) is not int or revision != self.group_revision:
                raise RemoteError("conflict", "Skærmgrupperne er ændret. Genindlæs og prøv igen.")
            group = self.groups.get(key)
            if group is None:
                raise RemoteError("not_found", "Skærmgruppen blev ikke fundet.")
            members = group["members"]
            expected = msg["expected_profiles"]
            if (not isinstance(expected, dict) or not 1 <= len(expected) <= GROUP_MEMBER_LIMIT
                    or any(device not in members or not isinstance(profile, str) or len(profile) > 64
                           for device, profile in expected.items())):
                raise RemoteError("invalid_group", "Skærmvalget svarer ikke til den viste gruppe.")
            ids = self.config().get("_liveboard_ids", {})
            profile = next((name for name, value in ids.items() if name and value == board), "")
            if not isinstance(board, str) or not board or not profile:
                raise RemoteError("not_found", "LiveBoardet blev ikke fundet.")
            verified = {}
            if resolve_user is not None:
                # A connected socket can outlive a permission change. Check the live
                # HA account, then require the exact same watcher during dispatch.
                for device in expected:
                    watch = self.watchers.get(device)
                    if watch is not None:
                        target = await resolve_user(watch.connection.user.id)
                        if (target is not None and target.id == watch.connection.user.id
                                and target.is_active is True and self.allowed_profile(self.config(), target, profile)):
                            verified[device] = watch
                current = await resolve_user(user.id)
                if current is None or current.id != user.id or not (current.is_admin and current.is_active):
                    raise RemoteError("unauthorized", "Kun en aktiv administrator kan skifte skærmgrupper.")
                user = current
            results = []
            for device in members:
                if device not in expected:
                    results.append({"device": device, "status": "blocked", "reason": "not_previewed"})
                    continue
                try:
                    watch = self.watchers.get(device)
                    if (watch is not None and resolve_user is not None and verified.get(device) is not watch):
                        raise RemoteError("unauthorized", "Målskærmens adgang er ændret.")
                    if watch is not None and time.monotonic() - watch.seen > 50:
                        raise RemoteError("offline", "Skærmen svarer ikke.")
                    if watch and (self.devices.get(device, {}).get("owner") != watch.connection.user.id
                                  or getattr(watch.connection.user, "is_active", False) is not True):
                        raise RemoteError("unauthorized", "Målskærmens adgang er ændret.")
                    results.append(self._request_control_switch(user, {
                        "device": device, "board_id": board, "expected_profile": expected[device],
                    }))
                except RemoteError as err:
                    results.append({"device": device, "status": "blocked", "reason": err.code})
            return {"group_id": key, "revision": revision, "board_id": board, "results": results}

    def list_devices(self):
        return [{
            "device": device, "name": record["name"], "profile": record.get("profile", ""),
            "online": device in self.watchers, "primary": device == self.primary,
            "metrics": record.get("metrics", {}),
        } for device, record in self.devices.items()]

    async def name_device(self, device, name, primary):
        async with self.lock:
            if device not in self.devices:
                raise RemoteError("not_found", "Skærmen er ikke registreret.")
            previous_name, previous_primary = self.devices[device]["name"], self.primary
            self.devices[device]["name"] = name.strip()
            if primary:
                self.primary = device
            elif self.primary == device:
                self.primary = ""
            try:
                await self.store.async_save(self.storage())
            except Exception:
                self.devices[device]["name"], self.primary = previous_name, previous_primary
                raise

    async def open_debug(self, device):
        watch = self.watchers.get(device)
        if not watch or not self.allowed_profile(self.config(), watch.connection.user, watch.profile):
            raise RemoteError("offline", "Målskærmen er offline eller uden adgang til profilen.")
        if device in self.debug_requests:
            raise RemoteError("busy", "Venter allerede på svar fra målskærmen.")
        token = secrets.token_hex(16)
        reply = asyncio.get_running_loop().create_future()
        self.debug_requests[device] = (watch, token, reply)
        try:
            watch.connection.send_event(watch.message_id, {"open_debug": token})
            await asyncio.wait_for(reply, 5)
        except TimeoutError as err:
            raise RemoteError("timeout", "Skærmen bekræftede ikke åbningen. Kontrollér version og forbindelse.") from err
        finally:
            self.debug_requests.pop(device, None)

    def confirm_debug(self, connection, device, token):
        request = self.debug_requests.get(device)
        if not request:
            return
        watch, expected, reply = request
        if (self.watchers.get(device) is watch and watch.connection is connection
                and secrets.compare_digest(token, expected) and not reply.done()):
            reply.set_result(None)

    @property
    def selftests(self):
        if not hasattr(self, "_selftests"):
            from .selftest import ScreenChecks
            self._selftests = ScreenChecks()
        return self._selftests

    def start_selftest(self, connection, msg):
        device, user = msg["device"], connection.user
        watch = self.watchers.get(device)
        record = self.devices.get(device)
        if record is None:
            block = "not_registered"
        elif not watch or time.monotonic() - watch.seen > 50:
            block = "target_offline"
        elif (record.get("owner") != watch.connection.user.id
              or getattr(watch.connection.user, "is_active", False) is not True
              or not self.allowed_profile(self.config(), watch.connection.user, watch.profile)):
            block = "target_not_allowed"
        else:
            block = None
        report, token = self.selftests.start(user.id, device, watch, msg["ui_build"], block)
        if report is None:
            raise RemoteError("busy", "Selvtesten har nået sin midlertidige grænse.")
        if token:
            try:
                watch.connection.send_event(watch.message_id, {"selftest_probe": token})
            except (OSError, RuntimeError):
                self.selftests.unavailable(user.id, token, "target_offline")
                return self.selftests.report(user.id)
        return report

    def guided_selftest(self, connection, msg):
        owner = connection.user.id
        run = self.selftests.runs.get(owner)
        return self.selftests.guided(owner, self.watchers.get(run.device) if run else None, msg["action"])

    async def selftest_camera(self, connection):
        owner = connection.user.id
        self.selftests.prune()
        run = self.selftests.runs.get(owner)
        if not run or run.status == "pending":
            return self.selftests.report(owner)
        data = self.hass.data["tiny_liveboard"]
        archive = data["rolling"]
        try:
            async with archive.lock:
                evidence = await self.hass.async_add_executor_job(archive.selftest_coverage, self.config())
        except OSError:
            evidence = ("blocked", "archive_unreadable", [])
        return self.selftests.camera(owner, run, evidence)

    def confirm_selftest(self, connection, msg):
        device = msg["device"]
        watch = self.watchers.get(device)
        if (watch is None or watch.connection is not connection
                or self.devices.get(device, {}).get("owner") != connection.user.id
                or getattr(connection.user, "is_active", False) is not True
                or not self.allowed_profile(self.config(), connection.user, watch.profile)):
            return
        self.selftests.ack(device, watch, connection, msg["token"], msg["ui_build"],
                           msg.get("chromium_major"), msg.get("webview"))

    def begin(self, connection, msg):
        device = msg["device"]
        watch = self.watchers.get(device)
        if not watch or not self.allowed_profile(self.config(), watch.connection.user, watch.profile):
            raise RemoteError("offline", "Målskærmen er offline eller uden adgang til profilen.")
        if device in self.edits:
            raise RemoteError("busy", "Målskærmen redigeres allerede.")
        record = self.devices[device]
        config = self.config()
        edit = self.edits[device] = Edit(
            secrets.token_hex(16), connection, msg["id"], watch.profile,
            config.get("_revision", 0), record["revision"],
        )

        def unsubscribe():
            if self.edits.get(device) is edit:
                self.end(device, notify=False)

        connection.subscriptions[msg["id"]] = unsubscribe
        current = self.profile_config(config, watch.profile)
        visual = {**visual_settings(current), **self.effective_saved(record).get(watch.profile, {})}
        connection.send_result(msg["id"])
        connection.send_event(msg["id"], {
            "type": "begin", "token": edit.token, "profile": watch.profile,
            "viewport": record["metrics"]["viewport"], "layout": visual, "keys": sorted(VISUAL_KEYS),
            "kiosk": current.get("kiosk"), "camera0": current.get("camera0"), "camera1": current.get("camera1"),
        })
        self.publish(device)

    def get_edit(self, connection, msg):
        device = msg["device"]
        edit = self.edits.get(device)
        if not edit or edit.connection is not connection or edit.token != msg["token"]:
            raise RemoteError("session_closed", "Live-sessionen er afsluttet.")
        if edit.deadline <= time.monotonic():
            self.end(device, "Live-sessionen udløb.")
            raise RemoteError("session_closed", "Live-sessionen udløb.")
        if (edit.revision != self.config().get("_revision", 0)
                or edit.device_revision != self.devices[device]["revision"]):
            self.end(device, "Konfigurationen er ændret. Åbn en ny live-session.")
            raise RemoteError("conflict", "Konfigurationen er ændret. Åbn en ny live-session.")
        edit.deadline = time.monotonic() + LEASE
        return edit

    def clean_patch(self, value):
        if set(value) - VISUAL_KEYS:
            raise RemoteError("invalid_layout", "Liveændringen indeholder en ukendt indstilling.")
        try:
            if len(json.dumps(value, allow_nan=False).encode()) > 96 * 1024:
                raise ValueError
            self.validate_layout(value)
            for key, item in value.items():
                if key not in {"layout", "widgets", "visibility", "layers", "elementSettings"} and (
                    type(item) not in (str, int, float) or len(str(item)) > 2048
                ):
                    raise ValueError
        except (TypeError, ValueError, OverflowError, RecursionError) as err:
            raise RemoteError("invalid_layout", "Layoutet indeholder ugyldige værdier.") from err
        return value

    def update(self, connection, msg):
        edit = self.get_edit(connection, msg)
        if "layout" not in msg:
            return
        now = time.monotonic()
        if now - edit.updated < MIN_UPDATE:
            return
        edit.live = self.clean_patch(msg["layout"])
        edit.updated = now
        self.publish(msg["device"])

    def local_layout(self, user, device):
        record = self.check_owner(device, user)
        if not record:
            return None
        profile = record.get("profile", "")
        config = self.config()
        if not self.allowed_profile(config, user, profile):
            raise RemoteError("unauthorized", "Skærmprofilen er ikke tilladt.")
        current = self.profile_config(config, profile)
        return {
            "name": record["name"], "profile": profile, "revision": record["revision"],
            "base_revision": config.get("_revision", 0), "keys": sorted(VISUAL_KEYS),
            "layout": {**visual_settings(current), **self.effective_saved(record).get(profile, {})},
            "camera0": current.get("camera0"), "camera1": current.get("camera1"),
        }

    async def save_local(self, user, msg):
        async with self.config_lock, self.lock:
            device = msg["device"]
            state = self.local_layout(user, device)
            if not state or any(state[key] != msg[key] for key in ("profile", "revision", "base_revision")):
                raise RemoteError("conflict", "Skærmens layout eller profil blev ændret. Genåbn Studio før gemning.")
            if device in self.edits:
                raise RemoteError("busy", "Skærmen fjernredigeres allerede.")
            await self.store_layout(device, state["profile"], msg["layout"])
            self.publish(device)
            return self.local_layout(user, device)

    async def store_layout(self, device, profile, value):
        record = self.devices[device]
        generation = self.config().get("_layout_generation", 0)
        saved = {**self.effective_saved(record), profile: self.clean_patch(value)}
        updated = {**record, "saved": saved, "revision": record["revision"] + 1,
                   "layout_generation": generation}
        staged = {key: {**item, "saved": self.effective_saved(item), "layout_generation": generation}
                  for key, item in self.devices.items()}
        staged[device] = updated
        if sum(len(json.dumps(row["saved"]).encode()) for row in staged.values()) > 8 * 1024 * 1024:
            raise RemoteError("limit", "Lagerpladsen til skærmlayout er fyldt.")
        await self.store.async_save({"devices": staged, "primary": self.primary})
        for key, item in staged.items():
            self.devices[key].update(item)

    async def save(self, connection, msg):
        async with self.config_lock, self.lock:
            edit = self.get_edit(connection, msg)
            device = msg["device"]
            await self.store_layout(device, edit.profile, msg["layout"])
            if self.edits.get(device) is edit:
                self.end(device, "Layout gemt.", kind="saved")
            else:
                self.publish(device)

    def end(self, device, message="", *, notify=True, kind="closed", unsubscribing=None):
        edit = self.edits.pop(device, None)
        if not edit:
            return
        if notify:
            remove = edit.connection.subscriptions.pop
            if edit.connection is unsubscribing:
                # HA deletes entries after invoking callbacks during connection teardown.
                asyncio.get_running_loop().call_soon(remove, edit.message_id, None)
            else:
                remove(edit.message_id, None)
        self.publish(device, closing=True)
        if notify:
            self._notify_closed(edit, {"type": kind, "message": message})

    @callback
    def expire(self, now=None):
        clock = time.monotonic()
        self.prune_controls(clock)
        if hasattr(self, "_selftests"):
            self._selftests.prune()
        for device, watch in list(self.watchers.items()):
            if clock - watch.seen > 50:
                watch.connection.subscriptions.pop(watch.message_id, None)
                del self.watchers[device]
                self._notify_closed(watch, {"reload": True})
                self.end(device, "Målskærmen svarer ikke.")
        for device, edit in list(self.edits.items()):
            if (edit.deadline <= clock
                    or edit.revision != self.config().get("_revision", 0)):
                self.end(device, "Live-sessionen er udløbet eller konfigurationen blev ændret.")

    def close(self):
        for _, _, reply in self.debug_requests.values():
            reply.cancel()
        self.debug_requests.clear()
        for device in list(self.edits):
            self.end(device, "Tiny LiveBoard genindlæses.")
        for watch in self.watchers.values():
            watch.connection.subscriptions.pop(watch.message_id, None)
            self._notify_closed(watch, {"saved": {}, "live": None, "reload": True})
        self.watchers.clear()
        self.control_requests.clear()


def register_commands(hass, websocket_api, active_response):
    """Attach the existing Home Assistant WebSocket auth and task lifecycle."""
    key = {vol.Required("device"): DEVICE}
    wall = {**key, vol.Required("metrics"): METRICS, vol.Required("profile"): PROFILE}
    session = {**key, vol.Required("token"): DEVICE}
    local_save = {**key, vol.Required("profile"): PROFILE,
                  vol.Required("revision"): vol.All(int, vol.Range(min=0)),
                  vol.Required("base_revision"): vol.All(int, vol.Range(min=0)),
                  vol.Required("layout"): dict}
    group_revision = {vol.Required("revision"): vol.All(int, vol.Range(min=0))}
    specs = (
        ("news_communication", {**key, vol.Required("profile"): PROFILE}, False, False,
         lambda r, c, m: r.news_communication.current(r, c, m)),
        ("news_communication_settings", {}, True, False,
         lambda r, c, m: r.news_communication.configure(r, c.user)),
        ("news_communication_save", {**group_revision, vol.Required("source"): vol.All(str, vol.Length(max=127)),
                                     vol.Required("devices"): vol.All(vol.Length(max=128), [DEVICE])},
         True, False, lambda r, c, m: r.news_communication.configure(r, c.user, m)),
        ("control_groups", {}, True, False, lambda r, *_: r.group_snapshot()),
        ("control_group_save", {**group_revision, vol.Optional("group_id"): DEVICE,
                                vol.Required("name"): vol.All(str, vol.Length(min=1, max=64)),
                                vol.Required("members"): vol.All(vol.Length(min=1, max=16), [DEVICE])},
         True, False, lambda r, _, m: r.update_group(m)),
        ("control_group_remove", {**group_revision, vol.Required("group_id"): DEVICE},
         True, False, lambda r, _, m: r.update_group(m, remove=True)),
        ("control_group_switch", {**group_revision, vol.Required("group_id"): DEVICE,
                                  vol.Required("board_id"): vol.All(str, vol.Length(min=1, max=128)),
                                  vol.Required("expected_profiles"): vol.All(dict, vol.Length(min=1, max=16))},
         True, False, lambda r, c, m: r.control_group_switch(c.user, m)),
        ("local_layout", key, True, False, lambda r, c, m: r.local_layout(c.user, m["device"])),
        ("local_save", local_save, True, False, lambda r, c, m: r.save_local(c.user, m)),
        ("client_watch", wall, False, True, lambda r, c, m: r.watch(c, m)),
        ("client_measure", wall, False, False, lambda r, c, m: r.measure(c, m)),
        ("client_switch", {**wall, vol.Required("expected_profile"): PROFILE,
                           vol.Optional("board_id"): vol.All(str, vol.Length(min=1, max=128)),
                           vol.Optional("request_id"): DEVICE},
         False, False, lambda r, c, m: r.switch_profile(c, m)),
        ("client_list", {}, True, False, lambda r, *_: r.list_devices()),
        ("control_snapshot", {}, True, False, lambda r, *_: r.control_snapshot()),
        ("control_switch", {**key, vol.Required("board_id"): vol.All(str, vol.Length(min=1, max=128)),
                            vol.Required("expected_profile"): PROFILE},
         True, False, lambda r, c, m: r.control_switch(c.user, m)),
        ("control_status", {vol.Required("request_id"): DEVICE},
         True, False, lambda r, c, m: r.control_status(c.user, m["request_id"])),
        ("control_applied", {**key, vol.Required("request_id"): DEVICE},
         False, False, lambda r, c, m: r.control_applied(c, m)),
        ("client_name", {**key, vol.Required("name"): vol.All(str, vol.Length(max=64)),
                         vol.Required("primary"): bool},
         True, False, lambda r, c, m: r.name_device(m["device"], m["name"], m["primary"])),
        ("selftest_start", {**key, vol.Required("ui_build"): vol.All(str, vol.Length(min=1, max=32))},
         True, False, lambda r, c, m: r.start_selftest(c, m)),
        ("selftest_catalog", {}, True, False, lambda r, *_: r.selftests.catalog()),
        ("selftest_status", {}, True, False, lambda r, c, _: r.selftests.report(c.user.id)),
        ("selftest_manual", {vol.Required("check"): vol.All(str, vol.Length(min=1, max=32)),
                             vol.Required("result"): vol.All(str, vol.Length(min=1, max=16))},
         True, False, lambda r, c, m: r.selftests.manual(c.user.id, m["check"], m["result"])),
        ("selftest_guided", {vol.Required("action"): vol.All(str, vol.Length(min=1, max=16))}, True, False,
         lambda r, c, m: r.guided_selftest(c, m)),
        ("selftest_camera", {}, True, False, lambda r, c, m: r.selftest_camera(c)),
        ("selftest_ack", {**session, vol.Required("ui_build"): vol.All(str, vol.Length(min=1, max=32)),
                          vol.Optional("chromium_major"): vol.All(int, vol.Range(min=1, max=999)),
                          vol.Optional("webview"): bool},
         False, False, lambda r, c, m: r.confirm_selftest(c, m)),
        ("remote_open_debug", key, True, False, lambda r, _, m: r.open_debug(m["device"])),
        ("debug_opened", session, False, False, lambda r, c, m: r.confirm_debug(c, m["device"], m["token"])),
        ("remote_begin", key, True, True, lambda r, c, m: r.begin(c, m)),
        ("remote_update", {**session, vol.Optional("layout"): dict},
         True, False, lambda r, c, m: r.update(c, m)),
        ("remote_save", {**session, vol.Required("layout"): dict}, True, False, lambda r, c, m: r.save(c, m)),
        ("remote_cancel", session, True, False, _cancel),
    )
    for name, schema, admin, subscription, operation in specs:
        def make_handler(operation, subscription):
            async def command(hass, connection, msg):
                remote = hass.data[DOMAIN]["remote"]
                try:
                    result = operation(remote, connection, msg)
                    if asyncio.iscoroutine(result):
                        result = await result
                except RemoteError as err:
                    connection.send_error(msg["id"], err.code, str(err))
                    return
                if not subscription:
                    connection.send_result(msg["id"], result)
            return command

        handler = active_response(make_handler(operation, subscription))
        if admin:
            handler = websocket_api.require_admin(handler)
        handler = websocket_api.websocket_command({
            vol.Required("type"): DOMAIN + "/" + name, **schema,
        })(handler)
        websocket_api.async_register_command(hass, handler)


def _cancel(remote, connection, msg):
    remote.get_edit(connection, msg)
    remote.end(msg["device"], "Ændringer annulleret.")
