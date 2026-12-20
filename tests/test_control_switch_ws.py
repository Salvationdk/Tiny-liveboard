"""Exercise the actual RemoteSwitch handlers without requiring a HA instance."""
import ast
import asyncio
from dataclasses import dataclass
import secrets
import time
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from types import SimpleNamespace

import pytest

base = Path(__file__).parents[1] / "custom_components/tiny_liveboard"
spec = spec_from_file_location("control_switch", base / "control_switch.py")
preflight = module_from_spec(spec)
spec.loader.exec_module(preflight)

source = base / "remote.py"
tree = ast.parse(source.read_text())
definitions = [node for node in tree.body if getattr(node, "name", "") in {
    "RemoteError", "RemoteStudio", "register_commands", "_cancel", "ControlRequest",
}]
definitions = [node for node in tree.body if node in definitions or (
    isinstance(node, ast.Assign) and any(getattr(target, "id", "").startswith("CONTROL_") for target in node.targets)
)]
remote_class = next(node for node in definitions if getattr(node, "name", "") == "RemoteStudio")
remote_class.body = [node for node in remote_class.body if getattr(node, "name", "") in {
    "control_switch", "_request_control_switch", "control_snapshot", "list_devices", "switch_profile", "control_applied", "control_status", "prune_controls",
    "start_selftest", "confirm_selftest", "selftests", "guided_selftest", "selftest_camera",
}]
domain = "tiny_liveboard"
namespace = dict(asyncio=asyncio, DOMAIN=domain, DEVICE=str, METRICS=dict, PROFILE=str,
                 Watcher=object, secrets=secrets, time=time, dataclass=dataclass,
                 validate_switch=preflight.validate_switch,
                 vol=SimpleNamespace(Required=str, Optional=str, All=lambda *a: a,
                                     Length=lambda **kw: kw, Range=lambda **kw: kw))
exec(compile(ast.Module(body=definitions, type_ignores=[]), str(source), "exec"), namespace)


class Connection:
    def __init__(self, *, admin=False, allowed=(), user_id="requester"):
        self.user = SimpleNamespace(is_admin=admin, allowed=set(allowed), id=user_id)
        self.events, self.errors, self.results = [], [], []

    def send_event(self, *args):
        self.events.append(args)

    def send_error(self, *args):
        self.errors.append(args)

    def send_result(self, *args):
        self.results.append(args)


@pytest.fixture
def server():
    remote = namespace["RemoteStudio"]()
    state = {"_liveboard_ids": {"Day": "day", "Night": "night", "Restricted": "private"}}
    remote.config = lambda: state
    remote.config_lock = asyncio.Lock()
    remote.allowed_profile = lambda cfg, user, name: name in user.allowed
    remote.primary = "first"
    remote.edits = {}
    remote.control_requests = {}
    remote.devices = {"first": {"name": "First", "profile": "Day"},
                      "second": {"name": "Second", "profile": "Night"}}
    wall = Connection(allowed={"Day", "Night"})
    remote.watchers = {"first": SimpleNamespace(connection=wall, message_id=5, profile="Day")}
    hass = SimpleNamespace(data={domain: {"remote": remote}})
    handlers = {}

    def require_admin(handler):
        async def wrapped(hass, connection, msg):
            if not connection.user.is_admin:
                connection.send_error(msg["id"], "unauthorized", "Admin required")
                return
            await handler(hass, connection, msg)
        return wrapped

    def websocket_command(schema):
        def decorate(handler):
            handler.command_type = schema["type"]
            return handler
        return decorate

    ws = SimpleNamespace(require_admin=require_admin, websocket_command=websocket_command,
                         async_register_command=lambda hass, h: handlers.update({h.command_type: h}))
    namespace["register_commands"](hass, ws, lambda f: f)
    return remote, hass, wall, handlers


def request(server, name, *, admin=True, user_id="requester", **kwargs):
    _, hass, _, handlers = server
    caller = Connection(admin=admin, user_id=user_id, allowed={"Day", "Night", "Restricted"})
    asyncio.run(handlers[f"{domain}/{name}"](hass, caller, {"id": 40, **kwargs}))
    return caller


def test_request_targets_only_selected_wall_and_does_not_confirm_or_change_profile(server):
    remote, _, wall, _ = server
    caller = request(server, "control_switch", device="first", board_id="night", expected_profile="Day")
    rid = caller.results[0][1]["request_id"]
    assert caller.results == [(40, {"status": "requested", "device": "first", "request_id": rid})]
    assert not caller.errors
    assert wall.events == [(5, {"control_switch": {"board_id": "night", "request_id": rid, "expected_profile": "Day"}})]
    assert remote.watchers["first"].profile == "Day"
    assert remote.devices["first"]["profile"] == "Day"


@pytest.mark.parametrize(("scenario", "error"), [
    ("non_admin", "unauthorized"), ("unknown_device", "not_found"),
    ("offline", "offline"), ("editing", "busy"), ("stale", "conflict"),
    ("restricted", "unauthorized"), ("unknown_board", "unauthorized"),
    ("revoked", "unauthorized"),
])
def test_denial_never_sends_event(server, scenario, error):
    remote, _, wall, _ = server
    args = {"device": "first", "board_id": "night", "expected_profile": "Day"}
    if scenario == "unknown_device":
        args["device"] = "missing"
    elif scenario == "offline":
        remote.watchers.clear()
    elif scenario == "editing":
        remote.edits["first"] = object()
    elif scenario == "stale":
        args["expected_profile"] = "Night"
    elif scenario == "restricted":
        args["board_id"] = "private"
    elif scenario == "unknown_board":
        args["board_id"] = "removed"
    elif scenario == "revoked":
        wall.user.allowed.remove("Night")
    caller = request(server, "control_switch", admin=scenario != "non_admin", **args)
    assert [row[:2] for row in caller.errors] == [(40, error)]
    assert not caller.results and not wall.events


def test_snapshot_is_admin_only_and_uses_wall_access_not_requester_access(server):
    remote, _, wall, _ = server
    remote.edits["first"] = object()
    denied = request(server, "control_snapshot", admin=False)
    assert [row[:2] for row in denied.errors] == [(40, "unauthorized")]
    assert not denied.results
    caller = request(server, "control_snapshot")
    _, rows = caller.results[0]
    assert [(row["device"], row["online"], row["locked"], row["allowedBoardIds"]) for row in rows] == [
        ("first", True, True, ["day", "night"]), ("second", False, False, []),
    ]
    assert not wall.events


@pytest.mark.parametrize("board_id", ["night", None, "replaced"])
def test_client_switch_checks_current_board_identity_without_breaking_legacy(server, board_id):
    remote, hass, wall, handlers = server
    measured = []
    remote.measure = lambda connection, msg: measured.append((connection, msg["profile"]))
    remote.snapshot = lambda device, profile: {"profile": profile}
    msg = {"id": 41, "device": "first", "profile": "Night", "expected_profile": "Day"}
    if board_id is not None:
        msg["board_id"] = board_id
    asyncio.run(handlers[f"{domain}/client_switch"](hass, wall, msg))
    if board_id == "replaced":
        assert [row[:2] for row in wall.errors] == [(41, "conflict")]
        assert not measured and not wall.results
    else:
        assert measured == [(wall, "Night")]
        assert wall.results == [(41, {"profile": "Night"})]


def run_as(server, caller, op, **msg):
    _, hass, _, handlers = server
    asyncio.run(handlers[f"{domain}/{op}"](hass, caller, {"id": 42, **msg}))


def issue(server):
    caller = request(server, "control_switch", device="first", board_id="night", expected_profile="Day")
    return caller.results[0][1]["request_id"]


def wall_switch(server, rid):
    remote, _, wall, _ = server
    def measure(connection, msg):
        remote.watchers[msg["device"]].profile = msg["profile"]
    remote.measure = measure
    remote.snapshot = lambda device, profile: {"profile": profile}
    run_as(server, wall, "client_switch", request_id=rid, device="first",
           profile="Night", board_id="night", expected_profile="Day")


def test_only_correlated_wall_applied_changes_requested_to_applied(server):
    rid = issue(server)
    profile = {"device": "first", "request_id": rid}
    _, _, wall, _ = server
    run_as(server, wall, "control_applied", **profile)
    assert wall.errors[-1][1] == "conflict"
    wall_switch(server, rid)
    assert request(server, "control_status", request_id=rid).results[-1][1]["status"] == "requested"
    wrong_wall = Connection(user_id="other-wall")
    run_as(server, wrong_wall, "control_applied", **profile)
    assert wrong_wall.errors[-1][1] == "conflict"
    run_as(server, wall, "control_applied", **profile)
    assert request(server, "control_status", request_id=rid).results[-1][1]["status"] == "applied"
    assert request(server, "control_status", user_id="another-admin", request_id=rid).errors[-1][1] == "not_found"
    assert request(server, "control_status", admin=False, request_id=rid).errors[-1][1] == "unauthorized"


def test_repeated_click_is_busy_and_expiry_is_not_success(server):
    remote, _, wall, _ = server
    rid = issue(server)
    assert request(server, "control_switch", device="first", board_id="night",
                   expected_profile="Day").errors[-1][1] == "busy"
    remote.control_requests[rid].deadline = time.monotonic() - 0.01
    wall_switch(server, rid)
    assert wall.errors[-1][1] == "conflict"
    assert request(server, "control_status", request_id=rid).results[-1][1]["status"] == "timeout"
    remote.control_requests[rid].deadline -= 100
    assert request(server, "control_status", request_id=rid).errors[-1][1] == "not_found"


def test_reconnected_wall_cannot_confirm_old_request(server):
    remote, _, wall, _ = server
    rid = issue(server)
    wall_switch(server, rid)
    remote.watchers["first"] = SimpleNamespace(connection=wall, profile="Night", message_id=6)
    run_as(server, wall, "control_applied", device="first", request_id=rid)
    assert wall.errors[-1][1] == "conflict"
    assert request(server, "control_status", request_id=rid).results[-1][1]["status"] == "requested"


def test_selftest_commands_require_phone_admin_and_report_only_to_requester(server):
    import sys

    spec = spec_from_file_location("tiny_liveboard_selftest_ws_fixture", base / "selftest.py")
    ledger = module_from_spec(spec)
    sys.modules[spec.name] = ledger
    spec.loader.exec_module(ledger)
    remote, hass, wall, handlers = server
    remote._selftests = ledger.ScreenChecks()
    wall.user.is_active = True
    remote.devices["first"]["owner"] = wall.user.id
    remote.watchers["first"].seen = time.monotonic()
    evidence = {"device": "first", "ui_build": ledger.UI_BUILD}
    denied = request(server, "selftest_start", admin=False, **evidence)
    assert denied.errors and not wall.events
    request(server, "selftest_start", user_id="phone-user", **evidence)
    assert len(wall.events) == 1
    token = wall.events[0][1]["selftest_probe"]
    request(server, "selftest_ack", **evidence, token=token)
    assert request(server, "selftest_status", user_id="phone-user").results[0][1]["status"] == "pending"
    asyncio.run(handlers[f"{domain}/selftest_ack"](hass, wall, {"id": 41, **evidence,
                "token": token, "chromium_major": 96, "webview": True}))
    remote.watchers.pop("first")
    result = request(server, "selftest_status", user_id="phone-user").results[0][1]
    assert result["status"] == "passed" and result["target_chromium_major"] == 96
    assert request(server, "selftest_status", user_id="another").results == [(40, None)]
    assert request(server, "selftest_status", admin=False, user_id="phone-user").errors
    assert remote.devices["first"]["profile"] == "Day"


def test_guided_check_listens_to_the_same_admins_actual_switch(server):
    import sys

    spec = spec_from_file_location("tiny_liveboard_selftest_guided_fixture", base / "selftest.py")
    ledger = module_from_spec(spec)
    sys.modules[spec.name] = ledger
    spec.loader.exec_module(ledger)
    remote, _, wall, _ = server
    remote._selftests = ledger.ScreenChecks()
    watcher = remote.watchers["first"]
    _, token = remote._selftests.start("requester", "first", watcher, ledger.UI_BUILD)
    remote._selftests.ack("first", watcher, wall, token, ledger.UI_BUILD)
    assert request(server, "selftest_guided", admin=False, action="start").errors
    request(server, "selftest_guided", action="start")
    assert not wall.events
    row = lambda: next(x for x in request(server, "selftest_status").results[0][1]["checks"]
                       if x["id"] == "remote_switch")
    assert row()["status"] == "pending"
    rid = issue(server)
    assert row()["status"] == "pending"
    wall_switch(server, rid)
    run_as(server, wall, "control_applied", device="first", request_id=rid)
    assert row()["status"] == "passed"
    assert row()["reason"] == "switch_confirmed"
