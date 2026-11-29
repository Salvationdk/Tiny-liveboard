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
