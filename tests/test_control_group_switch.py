"""Group dispatch reuses the actual per-screen request and confirmation path."""

import asyncio
from unittest.mock import AsyncMock

import pytest

from test_control_switch_ws import Connection as WSConnection, run_as, server  # noqa: F401
from test_operational_recovery import Bench, Connection, DEVICE, METRICS, NIGHT

OFFLINE, LOCKED, STALE, DENIED, OMITTED, SECOND, REMOVED, INACTIVE = (
    c * 32 for c in "23456789"
)


def register(b, r, device, user, profile="Day"):
    wall = Connection(user)
    r.watch(wall, {"id": 1, "device": device, "profile": profile, "metrics": METRICS})
    return wall


async def setup():
    b = Bench()
    r = b.remote()
    b.watch(r, b.wall)
    other = register(b, r, SECOND, b.owner)
    saved = await r.update_group({"revision": 0, "name": "Stue", "members": [DEVICE, SECOND]})
    key = saved["groups"][0]["id"]
    msg = {"group_id": key, "revision": 1, "board_id": NIGHT,
           "expected_profiles": {DEVICE: "Day", SECOND: "Day"}}
    return b, r, other, msg


def test_independent_confirmation_and_no_cross_screen_status():
    async def run():
        b, r, other, args = await setup()
        result = await r.control_group_switch(b.admin, args)
        first, second = result["results"]
        assert {k: v for k, v in result.items() if k != "results"} == {
            k: v for k, v in args.items() if k != "expected_profiles"
        }
        assert [x["status"] for x in (first, second)] == ["requested", "requested"]
        assert first["request_id"] != second["request_id"]
        assert b.wall.latest["control_switch"]["request_id"] == first["request_id"]
        assert other.latest["control_switch"]["request_id"] == second["request_id"]
        applied = {**first, "profile": "Night", "metrics": METRICS, "board_id": NIGHT,
                   "expected_profile": "Day"}
        r.switch_profile(b.wall, applied)
        assert r.control_status(b.admin, first["request_id"])["status"] == "requested"
        with pytest.raises(b.error):
            r.control_applied(other, applied)
        r.control_applied(b.wall, applied)
        assert r.control_status(b.admin, first["request_id"])["status"] == "applied"
        assert r.control_status(b.admin, second["request_id"])["status"] == "requested"
        with pytest.raises(b.error) as error:
            r.control_status(b.user("unrelated-admin", True), second["request_id"])
        assert error.value.code == "not_found"
    asyncio.run(run())


def test_mixed_group_dispatch_never_queues_offline_hidden_stale_unseen_or_busy_members():
    async def run():
        b = Bench()
        r = b.remote()
        b.watch(r, b.wall)
        r.register(OFFLINE, b.owner, METRICS, "Day")
        locked = register(b, r, LOCKED, b.owner)
        r.begin(b.editor, {"id": 2, "device": LOCKED})
        stale = register(b, r, STALE, b.owner, "Night")
        limited_user = b.user("limited")
        limited_user.allowed.remove("Night")
        denied = register(b, r, DENIED, limited_user)
        omitted = register(b, r, OMITTED, b.owner)
        inactive_user = b.user("inactive")
        inactive = register(b, r, INACTIVE, inactive_user)
        inactive_user.is_active = False
        r.register(REMOVED, b.owner, METRICS, "Day")
        members = [DEVICE, OFFLINE, LOCKED, STALE, DENIED, OMITTED, REMOVED, INACTIVE]
        save = await r.update_group({"revision": 0, "name": "Huset", "members": members})
        del r.devices[REMOVED]
        res = await r.control_group_switch(b.admin, {
            "group_id": save["groups"][0]["id"], "revision": 1, "board_id": NIGHT,
            "expected_profiles": {d: "Day" for d in members if d != OMITTED},
        })
        result = {x["device"]: x for x in res["results"]}
        assert result[DEVICE]["status"] == "requested"
        assert {d: row["reason"] for d, row in result.items() if d != DEVICE} == {
            OFFLINE: "offline", LOCKED: "busy", STALE: "conflict", DENIED: "unauthorized",
            OMITTED: "not_previewed", REMOVED: "not_found", INACTIVE: "unauthorized",
        }
        for wall in (locked, stale, denied, omitted, inactive):
            assert not any("control_switch" in e for _, e in wall.events)
        newly_online = register(b, r, OFFLINE, b.owner)
        assert not any("control_switch" in e for _, e in newly_online.events)
        assert LOCKED in r.edits
    asyncio.run(run())


@pytest.mark.parametrize("scenario,code", [
    ("old-revision", "conflict"),
    ("unknown-group", "not_found"),
    ("unknown-board", "not_found"),
    ("foreign-screen", "invalid_group"),
    ("empty-selection", "invalid_group"),
    ("inactive-admin", "unauthorized"),
    ("non-admin", "unauthorized"),
])
def test_invalid_whole_request_sends_nothing(scenario, code):
    async def run():
        b, r, other, args = await setup()
        if scenario == "old-revision":
            args["revision"] = 0
        elif scenario == "unknown-group":
            args["group_id"] = "0" * 32
        elif scenario == "unknown-board":
            args["board_id"] = "0" * 32
        elif scenario == "foreign-screen":
            args["expected_profiles"][OMITTED] = "Day"
        elif scenario == "empty-selection":
            args["expected_profiles"] = {}
        elif scenario == "inactive-admin":
            b.admin.is_active = False
        else:
            b.admin.is_admin = False
        with pytest.raises(b.error) as error:
            await r.control_group_switch(b.admin, args)
        assert error.value.code == code
        assert not r.control_requests
        assert not any("control_switch" in event for wall in (b.wall, other) for _, event in wall.events)
    asyncio.run(run())


def test_lost_socket_is_not_queued_and_does_not_prevent_other_member():
    async def run():
        b, r, other, args = await setup()
        def disconnected(*_):
            raise RuntimeError("socket closed")
        b.wall.send_event = disconnected
        result = await r.control_group_switch(b.admin, args)
        first, second = result["results"]
        assert first == {"device": DEVICE, "status": "blocked", "reason": "offline"}
        assert second["status"] == "requested"
        assert set(r.control_requests) == {second["request_id"]}
        assert other.latest["control_switch"]["request_id"] == second["request_id"]
    asyncio.run(run())


def test_duplicate_group_dispatch_does_not_send_twice():
    async def run():
        b, r, other, args = await setup()
        first, second = await asyncio.gather(
            r.control_group_switch(b.admin, args), r.control_group_switch(b.admin, args),
        )
        assert [row["status"] for row in first["results"]] == ["requested", "requested"]
        assert [row["reason"] for row in second["results"]] == ["busy", "busy"]
        for wall in (b.wall, other):
            assert sum("control_switch" in e for _, e in wall.events) == 1
    asyncio.run(run())


def test_websocket_group_command_gates_admin_before_dispatch(server):
    remote, *_ = server
    remote.control_group_switch = AsyncMock(return_value={"results": []})
    denied = WSConnection(admin=False)
    args = {"group_id": "a" * 32, "revision": 1, "board_id": NIGHT,
            "expected_profiles": {DEVICE: ""}}
    run_as(server, denied, "control_group_switch", **args)
    assert denied.errors[0][1] == "unauthorized"
    remote.control_group_switch.assert_not_awaited()
    allowed = WSConnection(admin=True)
    run_as(server, allowed, "control_group_switch", **args)
    assert allowed.results == [(42, {"results": []})]
    assert remote.control_group_switch.await_args.args[0] is allowed.user
