"""Private group registry using the real RemoteStudio plus isolated storage."""

import asyncio
from copy import deepcopy
from unittest.mock import AsyncMock

import pytest

from test_control_switch_ws import Connection, run_as, server  # noqa: F401
from test_operational_recovery import Bench, DEVICE, Store

SECOND = "2" * 32


def test_private_group_lifecycle_preserves_old_device_store():
    async def run():
        b = Bench()
        groups = Store()
        r = b.remote()
        r.group_store = groups
        b.watch(r, b.wall)
        r.register(SECOND, b.owner, {"viewport": {"height": 720, "width": 1280}}, "Day")
        await b.disk.flush()
        saved_devices = deepcopy(b.disk.data)
        assert r.group_snapshot() == {"revision": 0, "groups": []}
        assert not groups.data
        record = await r.update_group({"revision": 0, "name": "  Stue  ", "members": [SECOND, DEVICE]})
        assert record["revision"] == 1
        key = record["groups"][0]["id"]
        assert len(key) == 32
        assert record["groups"] == [{"id": key, "name": "Stue", "members": [SECOND, DEVICE]}]
        record["groups"][0]["members"].clear()
        assert r.group_snapshot()["groups"][0]["members"] == [SECOND, DEVICE]
        newer = b.remote()
        newer.group_store = groups
        await newer.load()
        assert newer.group_snapshot() == r.group_snapshot()
        assert not newer.watchers and not newer.control_requests
        edit = await newer.update_group({"revision": 1, "group_id": key,
                                         "name": "Etage", "members": [DEVICE]})
        assert edit == {"revision": 2, "groups": [{"id": key, "name": "Etage", "members": [DEVICE]}]}
        assert await newer.update_group({"revision": 2, "group_id": key}, remove=True) == {
            "revision": 3, "groups": [],
        }
        assert b.disk.data == saved_devices
    asyncio.run(run())


@pytest.mark.parametrize("name,members,code", [
    ("  ", [DEVICE], "invalid_group"),
    ("Stue\nTo", [DEVICE], "invalid_group"),
    ("x" * 65, [DEVICE], "invalid_group"),
    ("Stue", [], "invalid_group"),
    ("Stue", [DEVICE, DEVICE], "invalid_group"),
    ("Stue", [SECOND], "invalid_group"),
    ("Stue", [DEVICE] * 17, "invalid_group"),
    ("STUE", [DEVICE], "conflict"),
])
def test_bad_input_never_writes_or_replaces_existing_group(name, members, code):
    async def run():
        b = Bench()
        r = b.remote()
        r.group_store = Store()
        b.watch(r, b.wall)
        await r.update_group({"revision": 0, "name": "Stue", "members": [DEVICE]})
        saved = deepcopy(r.group_store.data)
        with pytest.raises(b.error) as error:
            await r.update_group({"revision": 1, "name": name, "members": members})
        assert error.value.code == code
        assert r.group_revision == 1 and r.group_store.data == saved
    asyncio.run(run())


def test_stale_conflicting_save_and_disk_failure_keep_previous_snapshot():
    async def run():
        b = Bench()
        r = b.remote()
        r.group_store = Store()
        b.watch(r, b.wall)
        args = {"revision": 0, "name": "Stue", "members": [DEVICE]}
        first, second = await asyncio.gather(
            r.update_group(args), r.update_group({**args, "name": "Etage"}), return_exceptions=True,
        )
        assert (first["revision"], second.code) == (1, "conflict")
        saved = deepcopy(r.group_store.data)
        r.group_store.fail = True
        with pytest.raises(b.error) as error:
            await r.update_group({**args, "revision": 1, "name": "Værksted"})
        assert error.value.code == "storage_error"
        assert r.group_snapshot() == first and r.group_store.data == saved
    asyncio.run(run())


def test_invalid_stored_groups_are_not_returned_or_rewritten():
    async def run():
        b = Bench()
        r = b.remote()
        r.group_store = Store()
        b.watch(r, b.wall)
        r.group_store.data = {"revision": 7, "groups": {
            "a" * 32: {"name": "Stue", "members": [DEVICE], "private": "do not expose"},
            "b" * 32: {"name": "stue", "members": [DEVICE]},
            "c" * 32: {"name": "Ved trappe", "members": [SECOND]},
            "d" * 32: {"name": "Ugyldigt ID", "members": ["not-a-device"]},
            "no-id": {"name": "Værksted", "members": [DEVICE]},
        }}
        saved = deepcopy(r.group_store.data)
        await r.load_groups()
        assert r.group_snapshot() == {"revision": 7, "groups": [
            {"id": "a" * 32, "name": "Stue", "members": [DEVICE]},
            {"id": "c" * 32, "name": "Ved trappe", "members": [SECOND]},
        ]}
        assert r.group_store.data == saved
    asyncio.run(run())


@pytest.mark.parametrize("name,args", [
    ("control_groups", {}),
    ("control_group_save", {"revision": 0, "name": "Stue", "members": [DEVICE]}),
    ("control_group_remove", {"revision": 0, "group_id": "a" * 32}),
])
def test_group_websocket_requires_admin_and_uses_existing_dispatch(server, name, args):
    remote, *_ = server
    remote.group_snapshot = lambda: {"revision": 0, "groups": []}
    remote.update_group = AsyncMock(return_value={"revision": 1, "groups": []})
    denied = Connection(admin=False)
    run_as(server, denied, name, **args)
    assert [row[:2] for row in denied.errors] == [(42, "unauthorized")]
    assert not denied.results
    remote.update_group.assert_not_called()
    accepted = Connection(admin=True)
    run_as(server, accepted, name, **args)
    assert accepted.results == [(42, {"revision": 0 if name == "control_groups" else 1, "groups": []})]
    if name != "control_groups":
        assert remote.update_group.call_args.kwargs.get("remove", False) == (name == "control_group_remove")
