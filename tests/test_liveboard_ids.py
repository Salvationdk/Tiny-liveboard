"""Regression tests for the compatibility layer and actual HA view filtering."""
import ast
from copy import deepcopy
from pathlib import Path
import runpy
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard"
helpers = runpy.run_path(str(ROOT / "liveboards.py"))
rotations = runpy.run_path(str(ROOT / "rotations.py"))
bind = helpers["bind_liveboard_ids"]
key = helpers["KEY"]
module = ast.parse((ROOT / "__init__.py").read_text())
functions = [node for node in module.body if isinstance(node, ast.FunctionDef)
             and node.name in ("profile_config", "allowed_profile", "camera_readable", "view_config")]
scope = {"LIVEBOARD_IDS": key, "LIVEBOARD_TITLES": helpers["TITLES"], "board_titles": helpers["board_titles"], "POLICY_READ": "read"}
exec(compile(ast.Module(body=functions, type_ignores=[]), str(ROOT / "__init__.py"), "exec"), scope)
view_config = scope["view_config"]


def test_upgrade_keeps_layout_links_and_two_screen_assignments():
    legacy = {"_revision": 14, "profiles": {"Dag": {"widgets": [{"title": "Ur"}]}, "Nat": {}},
              "screens": {"stue": "Dag", "gang": "Dag"},
              "schedules": [{"screen": "gang", "profile": "Nat", "days": [1], "start": "22:00", "end": "06:00"}]}
    snapshot = deepcopy(legacy)
    config = bind(legacy)
    assert legacy == snapshot
    assert {k: v for k, v in config.items() if k != key} == snapshot
    assert config == bind(config, config[key])
    assert config[key]["Dag"] != config[key]["Nat"]
    assert {config[key][name] for name in config["screens"].values()} == {config[key]["Dag"]}


def test_subsequent_profile_changes_keep_known_ids_and_repair_collisions():
    saved = bind({"profiles": {"Dag": {}, "Nat": {}}})
    posted = {"profiles": {"Nat": {"changed": True}, "Vejr": {}},
              key: {"Nat": "a" * 32, "Vejr": "b" * 32}}
    updated = bind(posted, saved[key])
    assert updated[key]["Nat"] == saved[key]["Nat"]
    assert updated[key]["Vejr"] != "b" * 32
    assert "Dag" not in updated[key]
    old = {"Nat": "c" * 32, "Vejr": "c" * 32}
    fixed = bind(posted, old)
    assert len(set(fixed[key].values())) == 2
    assert fixed == bind(fixed, fixed[key])


def test_restricted_profile_id_and_assignment_are_not_sent_to_other_users():
    config = bind({"profiles": {"Dag": {}, "Privat": {"accessUsers": "owner", "camera0": "camera.garage"}},
                   "screens": {"gang": "Dag", "ejer": "Privat"},
                   "schedules": [{"screen": "gang", "profile": "Privat"}]})
    member = SimpleNamespace(is_admin=False, id="visitor", permissions=SimpleNamespace(check_entity=lambda *_: False))
    visible = view_config(config, member)
    assert visible[key] == {"Dag": config[key]["Dag"]}
    assert key not in visible["profiles"]["Dag"]
    assert visible["screens"] == {"gang": "Dag"}
    assert visible["schedules"] == []
    assert config[key]["Privat"] not in str(visible)
    admin = SimpleNamespace(is_admin=True)
    assert view_config(config, admin)[key] == config[key]


def test_device_assignment_read_and_write_respects_owner_and_config_revision():
    import asyncio

    assignments = helpers["ASSIGNMENTS"]
    scope.update({"LIVEBOARD_ASSIGNMENTS": assignments, "board_assignments": helpers["board_assignments"],
                  "filtered_plans": rotations["filtered_plans"],
                  "profile_for_board": helpers["profile_for_board"], "DOMAIN": "tiny_liveboard",
                  "validate_screen_config": lambda cfg: cfg})
    for fn in module.body:
        if isinstance(fn, ast.AsyncFunctionDef) and fn.name in ("get_config", "set_device_liveboard"):
            if fn.name == "set_device_liveboard":
                assert any(ast.unparse(d) == "websocket_api.require_admin" for d in fn.decorator_list)
            fn.decorator_list = []
            exec(compile(ast.Module(body=[fn], type_ignores=[]), str(ROOT / "__init__.py"), "exec"), scope)

    recording = []
    def user(name, admin=False):
        return SimpleNamespace(is_admin=admin, id=name, permissions=SimpleNamespace(check_entity=lambda *_: False))

    admin, wall, stranger = user("owner", True), user("wall"), user("visitor")
    device, other_device = "a" * 32, "b" * 32
    async def lookup(owner):
        return {"wall": wall, "visitor": stranger}.get(owner)

    def conn(owner):
        return SimpleNamespace(user=owner, send_result=lambda _, x: recording.append(x),
                               send_error=lambda _, code, text: recording.append(code))

    async def check():
        this_plan, other_plan = "device-" + device, "device-" + other_device
        config = bind({"_revision": 8, "profiles": {"Dag": {}, "Privat": {"accessUsers": "owner"}},
                       "screens": {this_plan: "Dag", other_plan: "Dag", "legacy": "Dag"},
                       "idle_clock_devices": {device: True, other_device: 90},
                       "schedules": [{"screen": target, "profile": "Dag", "days": [0],
                                      "start": "06:00", "end": "22:00"}
                                     for target in (this_plan, other_plan, "legacy")]})
        writes = []
        async def save(state):
            writes.append(state)
        data = {"config": config, "save_lock": asyncio.Lock(), "store": SimpleNamespace(async_save=save),
                "remote": SimpleNamespace(expire=lambda: None,
                                          devices={device: {"owner": "wall"}, other_device: {"owner": "visitor"}})}
        hass = SimpleNamespace(data={"tiny_liveboard": data}, auth=SimpleNamespace(async_get_user=lookup))
        assign, get = scope["set_device_liveboard"], scope["get_config"]

        async def set_board(board, revision=8, target=device):
            await assign(hass, conn(admin), {"id": 1, "device": target, "board": board, "expected_revision": revision})
            return recording.pop()

        assert await set_board(config[key]["Privat"]) == "unauthorized"
        assert await set_board(config[key]["Dag"], 7) == "conflict"
        assert await set_board(config[key]["Dag"], target="d"*32) == "not_found"
        assert not writes
        assert (await set_board(config[key]["Dag"]))["_revision"] == 9
        await get(hass, conn(wall), {"id": 1, "device": device})
        owned = recording.pop()
        assert owned[assignments] == {device: config[key]["Dag"]}
        assert set(owned["screens"]) == {this_plan, "legacy"}
        assert owned["idle_clock_devices"] == {device: True}
        assert {rule["screen"] for rule in owned["schedules"]} == {this_plan, "legacy"}
        await get(hass, conn(stranger), {"id": 1, "device": device})
        unowned = recording.pop()
        assert assignments not in unowned
        assert "idle_clock_devices" not in unowned
        assert set(unowned["screens"]) == {"legacy"}
        assert {rule["screen"] for rule in unowned["schedules"]} == {"legacy"}
        await get(hass, conn(wall), {"id": 1})
        anonymous_device = recording.pop()
        assert set(anonymous_device["screens"]) == {"legacy"}
        await get(hass, conn(admin), {"id": 1})
        assert set(recording.pop()["screens"]) == {this_plan, other_plan, "legacy"}
        assert (await set_board("", 9))[assignments] == {}
        assert len(writes) == 2

    asyncio.run(check())


def test_rename_only_changes_visible_titles_and_preserves_remote_lookup():
    title_key = helpers["TITLES"]
    original = bind({"_revision": 8, "profiles": {"Dag": {}, "Nat": {"accessUsers": "owner"}},
                     "screens": {"stue": "Dag", "gang": "Dag"},
                     "schedules": [{"screen": "stue", "profile": "Nat"}]})
    day, night = (original[key][name] for name in ("Dag", "Nat"))
    original[helpers["ASSIGNMENTS"]] = {"a"*32: day, "b"*32: day}
    snapshot = deepcopy(original)
    renamed = helpers["rename_liveboard"](original, day, " Køkken ")
    renamed = helpers["rename_liveboard"](renamed, night, "Privat aften")
    assert original == snapshot
    assert {k: v for k, v in renamed.items() if k not in (title_key, "_revision")} == {
        k: v for k, v in original.items() if k != "_revision"
    }
    assert renamed["_revision"] == 10
    assert helpers["profile_for_board"](renamed, day) == "Dag"
    assert helpers["board_assignments"](renamed) == original[helpers["ASSIGNMENTS"]]
    viewer = SimpleNamespace(is_admin=False, id="visitor", permissions=SimpleNamespace(check_entity=lambda *_: False))
    visible = view_config(renamed, viewer)
    assert visible[title_key] == {day: "Køkken"}
    assert "Privat aften" not in repr(visible)
    assert title_key not in visible["profiles"]["Dag"]
    assert helpers["rename_liveboard"](renamed, day, "Køkken") is renamed
    restored = helpers["rename_liveboard"](renamed, day, "Dag")
    assert day not in restored[title_key]
    assert helpers["board_titles"]({**renamed, key: {"Dag": day}}) == {day: "Køkken"}


def test_rename_command_handles_conflicts_bad_titles_and_failed_storage():
    import asyncio

    fn = next(node for node in module.body if isinstance(node, ast.AsyncFunctionDef)
              and node.name == "rename_liveboard_command")
    assert any(ast.unparse(d) == "websocket_api.require_admin" for d in fn.decorator_list)
    fn.decorator_list = []
    ns = {"DOMAIN": "tiny_liveboard", "rename_liveboard": helpers["rename_liveboard"],
          "validate_screen_config": lambda cfg: cfg}
    exec(compile(ast.Module(body=[fn], type_ignores=[]), str(ROOT / "__init__.py"), "exec"), ns)

    async def check():
        original = bind({"profiles": {"Dag": {}, "Nat": {}}, "_revision": 4})
        writes, replies = [], []
        fail = False
        async def save(state):
            if fail:
                raise OSError()
            writes.append(state)
        data = {"config": original, "save_lock": asyncio.Lock(), "store": SimpleNamespace(async_save=save)}
        hass = SimpleNamespace(data={"tiny_liveboard": data})
        conn = SimpleNamespace(send_result=lambda _, x: replies.append(x),
                               send_error=lambda _, code, text: replies.append(code))
        async def rename(title, revision=4, board=original[key]["Dag"]):
            await ns["rename_liveboard_command"](hass, conn, {"id": 1, "board": board, "title": title,
                                                               "expected_revision": revision})
            return replies.pop()
        assert await rename("Nyt", 3) == "conflict"
        assert await rename("NAT") == "invalid_title"
        assert await rename("Dag\nNavn") == "invalid_title"
        assert await rename("Nyt", board="c"*32) == "not_found"
        assert not writes
        fail = True
        assert await rename("Nyt") == "save_failed"
        assert data["config"] is original
        fail = False
        assert (await rename("Nyt"))["_revision"] == 5
        assert data["config"] is writes[0]
        assert await rename("Nyt", 5) is writes[0]
        assert len(writes) == 1

    asyncio.run(check())
