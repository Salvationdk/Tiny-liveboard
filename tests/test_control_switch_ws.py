"""Exercise the actual RemoteSwitch handlers without requiring a HA instance."""
import ast
import asyncio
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
    "RemoteError", "RemoteStudio", "register_commands", "_cancel",
}]
remote_class = next(node for node in definitions if getattr(node, "name", "") == "RemoteStudio")
remote_class.body = [node for node in remote_class.body if getattr(node, "name", "") in {
    "control_switch", "control_snapshot", "list_devices", "switch_profile",
}]
domain = "tiny_liveboard"
namespace = dict(asyncio=asyncio, DOMAIN=domain, DEVICE=str, METRICS=dict, PROFILE=str,
                 validate_switch=preflight.validate_switch,
                 vol=SimpleNamespace(Required=str, Optional=str, All=lambda *a: a,
                                     Length=lambda **kw: kw, Range=lambda **kw: kw))
exec(compile(ast.Module(body=definitions, type_ignores=[]), str(source), "exec"), namespace)


class Connection:
    def __init__(self, *, admin=False, allowed=()):
        self.user = SimpleNamespace(is_admin=admin, allowed=set(allowed))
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


def request(server, name, *, admin=True, **kwargs):
    _, hass, _, handlers = server
    caller = Connection(admin=admin, allowed={"Day", "Night", "Restricted"})
    asyncio.run(handlers[f"{domain}/{name}"](hass, caller, {"id": 40, **kwargs}))
    return caller


def test_request_targets_only_selected_wall_and_does_not_confirm_or_change_profile(server):
    remote, _, wall, _ = server
    caller = request(server, "control_switch", device="first", board_id="night", expected_profile="Day")
    assert caller.results == [(40, {"status": "requested", "device": "first"})]
    assert not caller.errors
    assert wall.events == [(5, {"control_switch": {"board_id": "night", "expected_profile": "Day"}})]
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
