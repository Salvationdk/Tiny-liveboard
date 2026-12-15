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


def test_default_profile_screen_assignment_and_schedule():
    config = {"profiles": {"Night": {}}, "screens": {"wall": ""}, "schedules": [
        {"screen": "wall", "profile": "Night", "days": [1], "start": "22:00", "end": "07:00"}]}
    assert validate(config) == config
    config["screens"]["wall"] = "missing"
    with unittest.TestCase().assertRaises(ValueError):
        validate(config)


def test_default_profile_screen_visibility_respects_access():
    from types import SimpleNamespace
    names = {"profile_config", "allowed_profile", "view_config"}
    scope = {"camera_readable": lambda user, entity: False}
    exec(compile(ast.Module(body=[n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in names], type_ignores=[]), str(source), "exec"), scope)
    config = {"accessUsers": "allowed", "profiles": {"Night": {"accessUsers": "allowed"}},
              "screens": {"wall": ""}, "schedules": [{"screen": "wall", "profile": "Night"}]}
    assert scope["view_config"](config, SimpleNamespace(id="allowed", is_admin=False))["screens"] == {"wall": ""}
    assert scope["view_config"](config, SimpleNamespace(id="other", is_admin=False))["screens"] == {}

def test_lovelace_reference_validation_preserves_existing_layout():
    ref={"type":"tiny-liveboard-reference","dashboard":"dashboard-home","view":"home","viewTitle":"Home","section":0,"index":1,"cardType":"tile","entity":"light.a","title":""}
    widget={"kind":"lovelace","x":5,"y":5,"w":25,"h":20,"z":1,"card":ref}
    config={"widgets":[widget,{**widget,"card":{"type":"iframe","url":"/lovelace/home"}}]}
    assert validate(deepcopy(config)) == config
    for key,value in [("dashboard","https://external.test"),("index",True),("section",-2),("view",""),("cardType",None)]:
        broken=deepcopy(config); broken["widgets"][0]["card"][key]=value
        with unittest.TestCase().assertRaises(ValueError): validate(broken)


def test_standard_profile_schedule_and_heartbeat():
    import asyncio
    from types import SimpleNamespace
    cfg={"profiles":{"Night":{}},"screens":{"wall":""},"schedules":[{"screen":"wall","profile":"","days":[1],"start":"08:00","end":"20:00"}]}
    assert validate(cfg)==cfg
    names={"screen_heartbeat","profile_config","allowed_profile","view_config"}
    import time
    scope={"time":time,"DOMAIN":"tiny_liveboard","camera_readable":lambda *_:False}
    nodes=[n for n in tree.body if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)) and n.name in names]
    for n in nodes:n.decorator_list=[]
    exec(compile(ast.Module(body=nodes,type_ignores=[]),str(source),'exec'),scope)
    user=SimpleNamespace(id='a',is_admin=False)
    assert scope['view_config'](cfg,user)['schedules']==cfg['schedules']
    results=[];errors=[]
    conn=SimpleNamespace(user=user,send_result=lambda *args:results.append(args),send_error=lambda *args:errors.append(args))
    data={'config':cfg,'screens_live':{}}
    hass=SimpleNamespace(data={'tiny_liveboard':data})
    msg={'id':1,'screen':'wall','profile':'','visible':True,'revision':0}
    asyncio.run(scope['screen_heartbeat'](hass,conn,msg))
    assert results and not errors and data['screens_live']['wall']['profile']==''
    cfg['accessUsers']='other'
    asyncio.run(scope['screen_heartbeat'](hass,conn,msg))
    assert errors


def test_future_backup_schema_rejected_before_migration():
    import asyncio,json
    from types import SimpleNamespace
    node=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='import_config')
    node.decorator_list=[]
    calls=[]; errors=[]
    ns={'json':json,'migrate_config':lambda cfg:calls.append(cfg),'validate_screen_config':validate}
    exec(compile(ast.Module(body=[node],type_ignores=[]),str(source),'exec'),ns)
    conn=SimpleNamespace(send_error=lambda *args:errors.append(args),send_result=lambda *args:None)
    asyncio.run(ns['import_config'](None,conn,{'id':1,'config':{'_layout_schema':999}}))
    assert errors and not calls


def test_backup_preview_roundtrip_preserves_layout_and_does_not_save():
    import asyncio, json, runpy
    from types import SimpleNamespace
    node=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='import_config')
    node.decorator_list=[]
    migrate=runpy.run_path(str(source.with_name('migration.py')))['migrate_config']
    ns={'json':json,'migrate_config':migrate,'validate_screen_config':validate}
    exec(compile(ast.Module(body=[node],type_ignores=[]),str(source),'exec'),ns)
    results=[]; errors=[]
    conn=SimpleNamespace(send_error=lambda *args:errors.append(args),send_result=lambda *args:results.append(args))
    cfg={'_layout_schema':2,'profiles':{'Night':{}},'screens':{'wall':'Night'},'schedules':[{'screen':'wall','profile':'','days':[1],'start':'08:00','end':'20:00'}], 'widgets':[{'kind':'text','x':5,'y':5,'w':20,'h':20,'z':1,'text':'Keep'}]}
    original=deepcopy(cfg)
    asyncio.run(ns['import_config'](None,conn,{'id':1,'config':cfg}))
    assert not errors and results
    assert cfg==original and results[0][1]['widgets']==original['widgets']
    assert results[0][1]['schedules']==original['schedules']
