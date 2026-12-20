"""Remote Studio recovery and HASwitch together, with deterministic HA doubles."""

import ast
import asyncio
from copy import deepcopy
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys
import time
from types import ModuleType, SimpleNamespace

import pytest

SOURCE = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard"
DOMAIN = "tiny_liveboard"
DEVICE = "1" * 32
DAY, NIGHT = "a" * 32, "b" * 32
METRICS = {"viewport": {"width": 1280, "height": 800}}


def load_module(name):
    spec = spec_from_file_location(name, SOURCE / (name + ".py"))
    module = module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def load_remote(store):
    """Use the full production class; fake only Home Assistant and its store."""
    path = SOURCE / "remote.py"
    tree = ast.parse(path.read_text(encoding="utf-8"))
    schema_names = {"DEVICE", "PROFILE", "DIMENSION", "SIZE", "METRICS"}
    nodes = []
    for node in tree.body:
        if isinstance(node, ast.ImportFrom) and (node.level or node.module.startswith("homeassistant")):
            continue
        if isinstance(node, ast.Import) and any(n.name == "voluptuous" for n in node.names):
            continue
        if isinstance(node, ast.Assign) and any(getattr(n, "id", None) in schema_names for n in node.targets):
            continue
        nodes.append(node)
    ns = {"Store": lambda *args, **kwargs: store, "callback": lambda f: f,
          "validate_switch": load_module("control_switch").validate_switch}
    exec(compile(ast.Module(body=nodes, type_ignores=[]), str(path), "exec"), ns)
    return ns


class Store:
    def __init__(self):
        self.data = {}
        self.pending = None
        self.fail = False

    async def async_load(self):
        return deepcopy(self.data)

    def async_delay_save(self, get, _delay):
        self.pending = get

    async def async_save(self, data):
        if self.fail:
            raise OSError("test disk failure")
        self.data = deepcopy(data)
        self.pending = None

    async def flush(self):
        if self.pending is not None:
            await self.async_save(self.pending())


class Connection:
    def __init__(self, user):
        self.user = user
        self.events = []
        self.subscriptions = {}

    def send_result(self, *_):
        pass

    def send_event(self, message_id, data):
        self.events.append((message_id, deepcopy(data)))

    @property
    def latest(self):
        return self.events[-1][1]


class Bench:
    def __init__(self):
        self.disk = Store()
        self.ns = load_remote(self.disk)
        self.error = self.ns["RemoteError"]
        self.admin = self.user("admin", True)
        self.owner = self.user("wall")
        self.cfg = {"_revision": 3, "_liveboard_ids": {"Day": DAY, "Night": NIGHT}}
        self.wall = Connection(self.owner)
        self.editor = Connection(self.admin)

    @staticmethod
    def user(user_id, admin=False):
        return SimpleNamespace(id=user_id, is_admin=admin, is_active=True, allowed={"Day", "Night"})

    def remote(self):
        return self.ns["RemoteStudio"](
            None, lambda: self.cfg, lambda cfg, p: {"boardTheme": "default"},
            lambda cfg, user, p: p in user.allowed, lambda _: None, asyncio.Lock(),
        )

    @staticmethod
    def watch(remote, wall, profile="Day"):
        remote.watch(wall, {"id": 1, "device": DEVICE, "profile": profile, "metrics": METRICS})

    def edit(self, remote, patch):
        remote.begin(self.editor, {"id": 2, "device": DEVICE})
        token = self.editor.latest["token"]
        msg = {"device": DEVICE, "token": token, "layout": patch}
        remote.update(self.editor, msg)
        return msg

    async def resolve(self, user_id):
        return {self.admin.id: self.admin, self.owner.id: self.owner}.get(user_id)


def test_cold_restart_keeps_saved_layout_and_device_but_not_draft_or_session():
    async def run():
        b = Bench()
        old = b.remote()
        await old.load()
        b.watch(old, b.wall)
        await old.name_device(DEVICE, "Wall", True)
        await old.save(b.editor, b.edit(old, {"boardTheme": "saved"}))
        draft = b.edit(old, {"boardTheme": "draft"})
        assert b.wall.latest["live"] == {"boardTheme": "draft"}
        previous_disk = deepcopy(b.disk.data)
        old.close()
        assert b.wall.latest["reload"] is True
        assert not b.wall.subscriptions and not old.watchers and not old.edits
        new = b.remote()
        await new.load()
        assert new.primary == DEVICE
        assert new.list_devices()[0]["online"] is False
        assert b.disk.data == previous_disk
        new_wall = Connection(b.owner)
        b.watch(new, new_wall)
        assert new_wall.latest == {
            "saved": {"boardTheme": "saved"}, "live": None, "profile": "Day", "editing": False,
        }
        with pytest.raises(b.error, match="afsluttet"):
            new.update(b.editor, draft)
    asyncio.run(run())


def test_screen_reconnect_makes_old_unsubscribe_and_switch_request_inert():
    async def run():
        b = Bench()
        r = b.remote()
        b.watch(r, b.wall)
        old_unsub = b.wall.subscriptions[1]
        args = {"device": DEVICE, "board_id": NIGHT, "expected_profile": "Day"}
        first = await r.control_switch(b.admin, args)
        new_wall = Connection(b.owner)
        b.watch(r, new_wall)
        old_unsub()
        assert r.watchers[DEVICE].connection is new_wall
        assert b.wall.latest["superseded"] is True
        assert "control_switch" not in new_wall.latest
        msg = {**args, "profile": "Night", "metrics": METRICS, "request_id": first["request_id"]}
        with pytest.raises(b.error) as error:
            r.switch_profile(new_wall, msg)
        assert error.value.code == "conflict"
        second = await r.control_switch(b.admin, args)
        msg["request_id"] = second["request_id"]
        with pytest.raises(b.error) as error:
            r.switch_profile(b.wall, msg)
        assert error.value.code == "offline"
        assert r.control_status(b.admin, msg["request_id"])["status"] == "requested"
        r.switch_profile(new_wall, msg)
        r.control_applied(new_wall, msg)
        assert r.control_status(b.admin, msg["request_id"])["status"] == "applied"
        r.control_requests[first["request_id"]].deadline = time.monotonic() - 0.1
        assert r.control_status(b.admin, first["request_id"])["status"] == "timeout"
    asyncio.run(run())


def test_failed_save_can_be_abandoned_without_losing_previous_layout():
    async def run():
        b = Bench()
        r = b.remote()
        b.watch(r, b.wall)
        await r.save(b.editor, b.edit(r, {"boardTheme": "saved"}))
        saved = deepcopy(b.disk.data)
        msg = b.edit(r, {"boardTheme": "draft"})
        b.disk.fail = True
        with pytest.raises(OSError, match="test disk failure"):
            await r.save(b.editor, msg)
        assert b.disk.data == saved
        assert r.devices[DEVICE]["revision"] == saved["devices"][DEVICE]["revision"]
        b.editor.subscriptions[2]()
        assert b.wall.latest["live"] is None
        assert b.wall.latest["saved"] == {"boardTheme": "saved"}
    asyncio.run(run())


def test_inactivity_rolls_back_live_edit_and_does_not_replay_on_reconnect():
    async def run():
        b = Bench()
        r = b.remote()
        b.watch(r, b.wall)
        b.edit(r, {"boardTheme": "draft"})
        r.watchers[DEVICE].seen -= 51
        r.expire()
        assert b.wall.latest == {"reload": True}
        assert not r.edits and not b.wall.subscriptions
        other = Connection(b.owner)
        b.watch(r, other)
        assert other.latest["live"] is None and not other.latest["editing"]
    asyncio.run(run())


def test_registered_haswitch_service_controls_current_screen_and_is_removed(monkeypatch):
    core, errors, vol = (ModuleType(name) for name in
                         ("homeassistant.core", "homeassistant.exceptions", "voluptuous"))
    core.SupportsResponse = SimpleNamespace(ONLY=object())
    errors.HomeAssistantError = type("HomeAssistantError", (Exception,), {})
    vol.Schema = dict
    vol.Required = str
    for module in (core, errors, vol):
        monkeypatch.setitem(sys.modules, module.__name__, module)
    switch = load_module("haswitch")

    async def run():
        b = Bench()
        r = b.remote()
        b.watch(r, b.wall)
        services = {}
        def register(domain, name, handler, *, schema, supports_response):
            assert supports_response is core.SupportsResponse.ONLY
            assert (domain, name) not in services
            services[domain, name] = (handler, set(schema))
        hass = SimpleNamespace(auth=SimpleNamespace(async_get_user=b.resolve),
                               services=SimpleNamespace(async_register=register,
                                                        async_remove=lambda d, n: services.pop((d, n))))
        data = {"remote": r}
        switch.register_services(hass, DOMAIN, data)
        action, fields = services[DOMAIN, "switch_board"]
        status, _ = services[DOMAIN, "switch_status"]
        args = {"device": DEVICE, "board_id": NIGHT, "expected_profile": "Day"}
        assert fields == set(args)
        def call(user, value):
            return SimpleNamespace(context=SimpleNamespace(user_id=user), data=value)
        for user in (None, b.owner.id):
            with pytest.raises(errors.HomeAssistantError):
                await action(call(user, args))
        assert not any("control_switch" in x for _, x in b.wall.events)
        pending = await action(call(b.admin.id, args))
        key = {"request_id": pending["request_id"]}
        assert (await status(call(b.admin.id, key)))["status"] == "requested"
        msg = {**args, **key, "profile": "Night", "metrics": METRICS}
        r.switch_profile(b.wall, msg)
        assert (await status(call(b.admin.id, key)))["status"] == "requested"
        r.control_applied(b.wall, msg)
        assert (await status(call(b.admin.id, key)))["status"] == "applied"
        data["closing"] = True
        with pytest.raises(errors.HomeAssistantError, match="reloading"):
            await status(call(b.admin.id, key))
        switch.unregister_services(hass, DOMAIN)
        r.close()
        assert not services and not r.control_requests
        new = b.remote()
        await b.disk.flush()
        await new.load()
        switch.register_services(hass, DOMAIN, {"remote": new})
        assert set(services) == {(DOMAIN, name) for name in ("switch_board", "switch_status", *switch._GROUP_SERVICES)}
        with pytest.raises(b.error) as error:
            await services[DOMAIN, "switch_status"][0](call(b.admin.id, key))
        assert error.value.code == "not_found"
    asyncio.run(run())


def test_dead_sockets_do_not_block_replacement_expiry_or_reload_of_healthy_peers():
    class DeadSocket(Connection):
        broken = False

        def send_event(self, message_id, data):
            if self.broken:
                raise BrokenPipeError("simulated disconnect")
            super().send_event(message_id, data)

    async def run():
        b = Bench()
        b.wall = DeadSocket(b.owner)
        b.editor = DeadSocket(b.admin)
        r = b.remote()
        b.watch(r, b.wall)
        b.edit(r, {"boardTheme": "draft"})
        b.wall.broken = b.editor.broken = True
        replacement = DeadSocket(b.owner)
        b.watch(r, replacement)
        assert not b.wall.subscriptions and not b.editor.subscriptions
        assert replacement.latest["live"] is None
        b.editor.broken = False
        b.edit(r, {"boardTheme": "draft"})
        replacement.broken = b.editor.broken = True
        r.watchers[DEVICE].seen -= 51
        r.expire()
        assert not r.edits and not replacement.subscriptions and not b.editor.subscriptions
        b.wall.broken = False
        b.watch(r, b.wall)
        b.editor.broken = False
        b.edit(r, {"boardTheme": "draft"})
        peer = Connection(b.owner)
        r.watch(peer, {"id": 1, "device": "2" * 32, "profile": "Day", "metrics": METRICS})
        reply = asyncio.get_running_loop().create_future()
        r.debug_requests["request"] = (DEVICE, b.wall, reply)
        b.wall.broken = b.editor.broken = True
        r.close()
        assert reply.cancelled() and not r.debug_requests
        assert not r.watchers and not r.edits and not r.control_requests
        assert not peer.subscriptions and not b.wall.subscriptions and not b.editor.subscriptions
        assert peer.latest["reload"] is True

    asyncio.run(run())


def test_virtual_day_of_restarts_edits_and_reconnections_then_snapshot_restore():
    async def run():
        b = Bench()
        now = 100.0
        b.ns["time"] = SimpleNamespace(monotonic=lambda: now)
        r = b.remote()
        b.watch(r, b.wall)
        await r.save(b.editor, b.edit(r, {"boardTheme": "baseline"}))
        baseline = deepcopy(b.disk.data)
        expected = "baseline"
        heartbeat = {"device": DEVICE, "profile": "Day", "metrics": METRICS}
        for tick in range(1, 24 * 60 * 3 + 1):
            now += 20
            if tick % 180:
                r.measure(b.wall, heartbeat)
                r.expire()
                continue
            r.measure(b.wall, heartbeat)
            r.begin(b.editor, {"id": tick + 10, "device": DEVICE})
            msg = {"device": DEVICE, "token": b.editor.latest["token"],
                   "layout": {"boardTheme": f"hour-{tick // 180}"}}
            r.update(b.editor, msg)
            assert b.wall.latest["live"] == msg["layout"]
            hour = tick // 180
            if hour % 4 == 0:
                await r.save(b.editor, msg)
                expected = msg["layout"]["boardTheme"]
            elif hour % 4 == 1:
                r.end(DEVICE)
            elif hour % 4 == 2:
                now += 51
                r.expire()
                assert not b.wall.subscriptions
                b.watch(r, b.wall)
            else:
                r.close()
                await b.disk.flush()
                r = b.remote()
                await r.load()
                b.watch(r, b.wall)
            assert not b.editor.subscriptions
            assert not r.edits
            assert b.wall.latest["saved"] == {"boardTheme": expected}
            assert b.wall.latest["live"] is None
            with pytest.raises(b.error, match="afsluttet"):
                r.update(b.editor, msg)
        assert now >= 24 * 60 * 60
        r.close()
        b.disk.data = baseline
        restored = b.remote()
        await restored.load()
        b.watch(restored, b.wall)
        assert b.wall.latest["saved"] == {"boardTheme": "baseline"}
        assert b.wall.latest["live"] is None and not restored.edits

    asyncio.run(run())


def test_ha_can_delete_shared_connection_subscriptions_after_callbacks():
    async def run():
        b = Bench()
        b.wall = b.editor
        r = b.remote()
        b.watch(r, b.wall)
        r.begin(b.editor, {"id": 2, "device": DEVICE})
        # HA ActiveConnection takes a snapshot, invokes each callback, then
        # deletes the key itself, even when both roles use the same WebSocket.
        for key, unsubscribe in list(b.wall.subscriptions.items()):
            unsubscribe()
            del b.wall.subscriptions[key]
        await asyncio.sleep(0)
        assert not r.watchers and not r.edits and not b.wall.subscriptions

    asyncio.run(run())
