import ast
import pathlib
import unittest
from copy import deepcopy

source=pathlib.Path(__file__).resolve().parents[1]/"custom_components/tiny_liveboard/__init__.py"
tree=ast.parse(source.read_text(encoding="utf-8"))
functions=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in ("validate_screen_config","validate_layout")]
ns={}
exec(compile(ast.Module(body=functions,type_ignores=[]),str(source),"exec"),ns)
validate=ns["validate_screen_config"]

class ScreenConfigTests(unittest.TestCase):
    def setUp(self):
        self.config={"profiles":{"Day":{},"Night":{}},"screens":{"kitchen":"Day"},"schedules":[{"screen":"kitchen","profile":"Night","days":[1,2],"start":"22:00","end":"07:00"}]}
    def test_valid_overnight(self):
        self.assertEqual(validate(self.config),self.config)
    def test_empty_legacy(self):
        self.assertEqual(validate({}),{})
    def test_invalid_rules(self):
        for key,value in [("days",[True]),("days",[]),("days",[7]),("start","24:00"),("end","22:00"),("profile","missing"),("screen","missing")]:
            with self.subTest(key=key,value=value):
                config=deepcopy(self.config)
                config["schedules"][0][key]=value
                with self.assertRaises(ValueError): validate(config)
    def test_unknown_assignment(self):
        self.config["screens"]["kitchen"]="missing"
        with self.assertRaises(ValueError): validate(self.config)
    def test_oversized(self):
        self.config["extra"]="x"*524288
        with self.assertRaises(ValueError): validate(self.config)

    def test_widget_geometry(self):
        self.config["widgets"]=[{"entity":"sensor.temperature","x":5,"y":5,"w":25,"h":20,"z":1}]
        self.assertEqual(validate(self.config),self.config)
        self.config["widgets"][0]["w"]=100
        with self.assertRaises(ValueError): validate(self.config)
    def test_standby_clock_accepts_only_optional_weather_entity(self):
        widget = {"kind": "clock", "clockStyle": "standby", "entity": "weather.home",
                  "clockDate": True, "clockDateStyle": "full", "x": 0, "y": 0, "w": 100, "h": 100, "z": 2}
        self.config["widgets"] = [widget]
        self.assertEqual(validate(self.config), self.config)
        widget["entity"] = ""
        self.assertEqual(validate(self.config), self.config)
        for invalid in ("camera.private", "weather.", 42, None):
            with self.subTest(entity=invalid):
                widget["entity"] = invalid
                with self.assertRaisesRegex(ValueError, "Invalid standby weather"):
                    validate(self.config)

    def test_invalid_profile_layout(self):
        self.config["profiles"]["Night"]["layout"]={"c0":{"x":0,"y":0,"w":50,"h":50}}
        with self.assertRaises(ValueError): validate(self.config)
    def test_lovelace_requires_card(self):
        self.config["widgets"]=[{"kind":"lovelace","x":0,"y":0,"w":50,"h":50,"z":1}]
        with self.assertRaises(ValueError): validate(self.config)
    def test_invalid_layer(self):
        self.config["layers"]={"weather":30}
        with self.assertRaises(ValueError): validate(self.config)

    def test_movable_news_and_overnight_visibility(self):
        self.config["dockNews"] = "no"
        widget = {
            "kind": "news", "x": 0, "y": 92, "w": 100, "h": 8, "z": 15,
            "design": {"background": "rgba(10, 20, 30, 0.4)", "backgroundOpacity": 65},
            "schedule": [{"days": [6], "from": "22:00", "to": "04:00"}],
        }
        self.config["widgets"] = [widget]
        self.assertEqual(validate(self.config), self.config)
        for key, value in [("schedule", [{"days": [True], "from": "22:00", "to": "04:00"}]),
                           ("design", {"background": "url(test)"}), ("fullscreen", "yes")]:
            with self.subTest(key=key):
                config = deepcopy(self.config)
                config["widgets"][0][key] = value
                with self.assertRaises(ValueError):
                    validate(config)


def test_weather_migration_preserves_geometry_and_accepts_twenty_existing_widgets():
    import importlib.util

    spec = importlib.util.spec_from_file_location("migration", source.with_name("migration.py"))
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    left = {"x": 1, "y": 5, "w": 35, "h": 35}
    right = {"x": 50, "y": 15, "w": 45, "h": 60}
    legacy = {
        "weather": "weather.home",
        "dmiFeed": "yes",
        "layout": {"c0": left, "c1": left, "weather": right},
        "layers": {"c0": 5, "weather": 12},
        "elementSettings": {"weather": {"locked": True, "design": {"backgroundOpacity": 65}}},
        "widgets": [
            {"kind": "weather", "weatherView": "hourly", "z": 15, **left},
            *[{"kind": "text", "z": i, **left} for i in range(19)],
        ],
        "profiles": {"Inherited": {"news": "Keep"}, "Own": {"weather": "weather.office"}},
    }
    converted = migration.migrate_config(legacy)
    assert validate(converted) == migration.migrate_config(converted)
    assert len(converted["widgets"]) == 21
    assert "weather" not in converted and "dmiFeed" not in converted
    assert converted["layout"] == {"c0": left, "c1": left}
    main, hourly, *_ = converted["widgets"]
    assert all(main[key] == value for key, value in right.items())
    assert main["locked"] and main["z"] == 12 and main["design"]["backgroundOpacity"] == 65
    assert hourly["card"]["forecast_type"] == "hourly"
    assert converted["profiles"]["Inherited"] == {"news": "Keep"}
    assert converted["profiles"]["Own"]["widgets"][0]["card"]["entity"] == "weather.office"

    patch = {"visibility": {"c0": True, "weather": False}}
    updated_patch = migration.migrate_device_patch(patch, legacy)
    assert updated_patch["widgets"][0]["hidden"]
    assert migration.migrate_device_patch(updated_patch, converted) == updated_patch


def test_default_weather_layout_keeps_room_for_camera():
    import runpy

    migrate = runpy.run_path(str(source.with_name("migration.py")))["migrate_config"]
    converted = validate(migrate({"weather": "weather.home", "visibility": {"c1": False}}))
    camera = converted["layout"]["c0"]
    assert camera["x"] + camera["w"] < converted["widgets"][0]["x"]
    assert camera["h"] == 98
    legacy = {"widgets": [{"kind": "weather", "x": 5, "y": 5, "w": 25, "h": 25, "z": 5}]}
    assert validate(migrate(legacy))["widgets"][0]["card"]["type"] == "markdown"


def test_local_frame_and_night_config():
    frame = dict(kind="image", x=0, y=0, w=100, h=100, z=2, fullscreen=True,
                 frameImages="/local/ferie/Blå sø.jpg\n/local/sol.png", frameSeconds=5)
    valid = dict(widgets=[frame], nightStart="22:30", nightEnd="05:10", nightBrightness="35")
    assert validate(valid) == valid
    assert validate({"profiles": {"Nat": valid}})["profiles"]["Nat"] == valid
    for patch in ({"nightStart": "24:00"}, {"nightEnd": False}, {"nightBrightness": 19}, {"nightBrightness": "101"},
                  *({"widgets": [dict(frame, frameSeconds=value)]} for value in (True, 4, 301, 5.5)),
                  *({"widgets": [dict(frame, frameImages=value)]} for value in (
                      "https://example.org/a.png", "/local/../a.jpg", "/local/%2E%2E/a.jpg",
                      "/local/a.jpg?token=1", "/local/a.svg", "/local/a\\b.png",
                      "/local/a.png\n" * 41, "/local/" + "x" * 2048 + ".png", None))):
        with unittest.TestCase().assertRaises(ValueError):
            validate({**valid, **patch})


def test_frame_and_night_settings_survive_the_device_layout_filter():
    remote = source.with_name("remote.py")
    nodes = ast.parse(remote.read_text(encoding="utf-8")).body
    subset = [node for node in nodes if (
        isinstance(node, ast.Assign) and getattr(node.targets[0], "id", None) == "VISUAL_KEYS"
        or isinstance(node, ast.FunctionDef) and node.name == "visual_settings"
    )]
    scope = {}
    exec(compile(ast.Module(body=subset, type_ignores=[]), str(remote), "exec"), scope)
    layout = dict(nightStart="22:15", nightEnd="07:00", nightBrightness="25",
                  widgets=[dict(kind="image", frameImages="/local/x.jpg", x=0, y=0, w=100, h=100, z=2)])
    assert scope["visual_settings"]({**layout, "accessUsers": "private"}) == layout
    assert validate(layout) == layout


def test_standalone_radar_card_without_weather_entity():
    config = {"profiles": {"Morning": {"widgets": [
        {"kind": "wall-radar", "x": 69, "y": 11, "w": 30, "h": 35, "z": 2, "fullscreen": True},
        {"kind": "wall-morning-controls", "x": 1, "y": 70, "w": 32, "h": 22, "z": 2}
    ]}}}
    assert validate(config) == config
