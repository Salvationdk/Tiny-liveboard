"""Regression tests for the compatibility layer and actual HA view filtering."""
import ast
from copy import deepcopy
from pathlib import Path
import runpy
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard"
helpers = runpy.run_path(str(ROOT / "liveboards.py"))
bind = helpers["bind_liveboard_ids"]
key = helpers["KEY"]
module = ast.parse((ROOT / "__init__.py").read_text())
functions = [node for node in module.body if isinstance(node, ast.FunctionDef)
             and node.name in ("profile_config", "allowed_profile", "camera_readable", "view_config")]
scope = {"LIVEBOARD_IDS": key, "POLICY_READ": "read"}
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
