import ast
import asyncio
from pathlib import Path
import secrets
from types import SimpleNamespace

source = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/remote.py"
tree = ast.parse(source.read_text(encoding="utf-8"))
error = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == "RemoteError")
remote = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == "RemoteStudio")
remote.body = [node for node in remote.body
               if getattr(node, "name", None) in ("open_debug", "confirm_debug")]
ns = {"asyncio": asyncio, "secrets": secrets}
exec(compile(ast.Module(body=[error, remote], type_ignores=[]), str(source), "exec"), ns)


def test_only_requested_connection_and_token_confirm_diagnostics():
    async def exercise():
        remote = ns["RemoteStudio"]()
        events = []
        connection = SimpleNamespace(user="user", send_event=lambda _, event: events.append(event))
        watch = SimpleNamespace(connection=connection, message_id=3, profile="")
        remote.watchers = {"wall": watch}
        remote.debug_requests = {}
        remote.config = dict
        remote.allowed_profile = lambda *_: True
        request = asyncio.create_task(remote.open_debug("wall"))
        await asyncio.sleep(0)
        assert set(events[0]) == {"open_debug"}
        remote.confirm_debug(object(), "wall", events[0]["open_debug"])
        remote.confirm_debug(connection, "wall", "0"*32)
        assert not remote.debug_requests["wall"][2].done()
        remote.confirm_debug(connection, "wall", events[0]["open_debug"])
        await request
        assert not remote.debug_requests

    asyncio.run(exercise())


def test_manual_switch_keeps_active_live_session_and_checks_target_permission():
    import pytest
    tree = ast.parse(source.read_text(encoding="utf-8"))
    cls = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == "RemoteStudio")
    cls.body = [node for node in cls.body if getattr(node, "name", None) in ("switch_profile", "measure")]
    local = {"RemoteError": ns["RemoteError"], "time": SimpleNamespace(monotonic=lambda: 1)}
    exec(compile(ast.Module(body=[cls], type_ignores=[]), str(source), "exec"), local)
    remote = local["RemoteStudio"]()
    owner = SimpleNamespace(user="owner")
    watch = SimpleNamespace(connection=owner, profile="Day", seen=0)
    remote.watchers = {"screen": watch}
    remote.edits = {"screen": object()}
    remote.devices = {"screen": {"metrics": {"viewport": {}}}}
    events = []
    def register(device, user, metrics, profile):
        if user != "owner" or profile == "Restricted":
            raise ns["RemoteError"]("unauthorized", "Blocked")
        record = remote.devices[device]
        record.update(metrics=metrics, profile=profile)
        return record
    remote.register = register
    remote.publish = lambda dev: events.append(dev)
    remote.end = lambda dev, *_: remote.edits.pop(dev, None)
    remote.snapshot = lambda dev, profile: {"profile": profile, "editing": False}
    args = {"device":"screen", "profile":"Night", "expected_profile":"Day", "metrics":{"viewport":{}}}
    with pytest.raises(ns["RemoteError"]) as err:
        remote.switch_profile(owner,args)
    assert err.value.code == "busy"
    assert watch.profile == "Day" and "screen" in remote.edits and not events
    remote.edits.clear()
    with pytest.raises(ns["RemoteError"]) as err:
        remote.switch_profile(SimpleNamespace(user="someone else"),args)
    assert err.value.code == "offline"
    with pytest.raises(ns["RemoteError"]) as err:
        remote.switch_profile(owner,{**args,"expected_profile":"Old"})
    assert err.value.code == "conflict"
    with pytest.raises(ns["RemoteError"]) as err:
        remote.switch_profile(owner,{**args,"profile":"Restricted"})
    assert err.value.code == "unauthorized"
    assert watch.profile == "Day" and not events
    assert remote.switch_profile(owner,args) == {"profile":"Night","editing":False}
    assert watch.profile == "Night" and events == ["screen"]
