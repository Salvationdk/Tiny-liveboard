"""HA action boundary, deliberately limited automation credentials and real RemoteStudio ACKs."""

import asyncio
from types import ModuleType, SimpleNamespace
import sys

import pytest

from test_operational_recovery import Bench, Connection, DEVICE, DOMAIN, METRICS, NIGHT, Store, load_module

SECOND = "2" * 32
OFFLINE = "3" * 32


async def fixture(monkeypatch, *, offline=False):
    core, errors, vol = (ModuleType(name) for name in
                         ("homeassistant.core", "homeassistant.exceptions", "voluptuous"))
    core.SupportsResponse = SimpleNamespace(ONLY=object())
    errors.HomeAssistantError = type("HomeAssistantError", (Exception,), {})
    vol.Schema = dict
    vol.Required = str
    for module in (core, errors, vol):
        monkeypatch.setitem(sys.modules, module.__name__, module)
    switch = load_module("haswitch")
    b = Bench()
    store = Store()
    clock = [0]
    grants = load_module("group_automation").GroupAutomation(store, lambda: clock[0])
    await grants.load()
    r = b.remote()
    b.watch(r, b.wall)
    other = Connection(b.owner)
    r.watch(other, {"id": 2, "device": SECOND, "profile": "Day", "metrics": METRICS})
    members = [DEVICE, SECOND]
    if offline:
        r.register(OFFLINE, b.owner, METRICS, "Day")
        members.append(OFFLINE)
    state = await r.update_group({"revision": 0, "name": "Stue", "members": members})
    key = state["groups"][0]["id"]
    services = {}
    def register(domain, name, handler, *, schema, supports_response):
        assert domain == DOMAIN and supports_response is core.SupportsResponse.ONLY
        services[name] = (handler, schema)
    hass = SimpleNamespace(auth=SimpleNamespace(async_get_user=b.resolve),
                           services=SimpleNamespace(async_register=register))
    data = {"remote": r, "group_automation": grants}
    switch.register_services(hass, DOMAIN, data)
    async def call(name, who, **values):
        return await services[name][0](SimpleNamespace(context=SimpleNamespace(user_id=who), data=values))
    async def issue(who="admin", revision=1):
        return await call("authorize_group_automation", who, group_id=key, board_id=NIGHT, revision=revision)
    return SimpleNamespace(b=b, r=r, other=other, key=key, call=call, issue=issue, store=store, clock=clock,
                           Error=errors.HomeAssistantError, switch=switch, data=data, grants=grants)


def acknowledge(f, wall, device):
    request = wall.latest["control_switch"]["request_id"]
    msg = {"device":device,"profile":"Night","expected_profile":"Day","board_id":NIGHT,
           "request_id":request,"metrics":METRICS}
    f.r.switch_profile(wall,msg)
    f.r.control_applied(wall,msg)
    return request


def test_manual_plan_revision_and_independent_group_status(monkeypatch):
    async def run():
        f = await fixture(monkeypatch, offline=True)
        for who in (None, "wall"):
            with pytest.raises(f.Error, match="Administrator"):
                await f.call("plan_group_switch",who,group_id=f.key,board_id=NIGHT)
        inventory = await f.call("list_group_targets","admin")
        assert inventory["revision"] == 1 and inventory["groups"][0]["id"] == f.key
        assert {"id":NIGHT,"profile":"Night"} in inventory["boards"]
        plan = await f.call("plan_group_switch","admin",group_id=f.key,board_id=NIGHT)
        assert plan["revision"] == 1
        assert plan["expected_profiles"] == {DEVICE:"Day",SECOND:"Day"}
        assert plan["results"][-1] == {"device":OFFLINE,"status":"blocked","reason":"offline"}
        req = {key:plan[key] for key in ("group_id","board_id","revision","expected_profiles")}
        result = await f.call("switch_group","admin",**req)
        assert [x["status"] for x in result["results"]] == ["requested","requested","blocked"]
        first = acknowledge(f,f.b.wall,DEVICE)
        second = result["results"][1]["request_id"]
        assert first != second
        assert f.r.control_status(f.b.admin,first)["status"] == "applied"
        assert f.r.control_status(f.b.admin,second)["status"] == "requested"
        with pytest.raises(f.Error,match="ændret"):
            await f.call("switch_group","admin",**{**req,"revision":0})
    asyncio.run(run())


def test_automation_credential_is_private_fixed_in_scope_and_has_no_false_success(monkeypatch):
    async def run():
        f = await fixture(monkeypatch, offline=True)
        for who in (None,"wall"):
            with pytest.raises(f.Error,match="Administrator"):
                await f.issue(who)
        grant = await f.issue()
        token, key = grant["credential"], grant["grant_id"]
        assert token not in str(f.store.data) and "digest" in f.store.data[key]
        assert token not in str(await f.call("list_group_automations","admin"))
        for who, wrong in ((None,"a"*64),("wall",token)):
            with pytest.raises(f.Error,match="Invalid automation credential"):
                await f.call("run_group_automation",who,credential=wrong)
        assert not any("control_switch" in body for _,body in f.b.wall.events)

        original = f.switch.finish_group_switch
        async def finish(remote,user,result):
            acknowledge(f,f.b.wall,DEVICE)
            return await original(remote,user,result,wait=0)
        f.switch.finish_group_switch = finish
        # The response reports each screen, never a false group-wide success.
        result = await f.call("run_group_automation",None,credential=token)
        assert result["group_id"] == f.key and result["board_id"] == NIGHT
        assert [x["status"] for x in result["results"]] == ["applied","unconfirmed","blocked"]
        assert result["results"][-1]["reason"] == "offline"
        assert token not in str(result) and "credential" not in result
        with pytest.raises(f.Error,match="cooling down"):
            await f.call("run_group_automation",None,credential=token)
        assert not f.grants.pending
        await f.call("revoke_group_automation","admin",grant_id=key)
        with pytest.raises(f.Error,match="Invalid automation credential"):
            await f.call("run_group_automation",None,credential=token)
        assert not f.store.data
    asyncio.run(run())


@pytest.mark.parametrize("reason",["revision","owner","closing","target"])
def test_revalidate_live_rights_before_automation_dispatch(monkeypatch,reason):
    async def run():
        f=await fixture(monkeypatch)
        grant=await f.issue()
        token=grant["credential"]
        if reason == "revision":
            await f.r.update_group({"revision":1,"group_id":f.key,"name":"Ny","members":[DEVICE]})
        if reason == "owner":
            f.b.admin.is_active=False
        if reason == "closing":
            f.data["closing"]=True
        if reason == "target":
            # The socket still sees its old user, but the live HA directory no
            # longer grants the target board to that user.
            previous=f.b.resolve
            async def fresh(who):
                if who == "wall":
                    return SimpleNamespace(id=who,is_active=True,is_admin=False,allowed={"Day"})
                return await previous(who)
            original=f.r.control_group_switch
            async def dispatch(user,msg,**kwargs):
                return await original(user,msg,resolve_user=fresh)
            f.r.control_group_switch=dispatch
            reply=await f.call("run_group_automation",None,credential=token)
            assert all(item.get("reason")=="unauthorized" for item in reply["results"])
        else:
            with pytest.raises(f.Error):
                await f.call("run_group_automation",None,credential=token)
        assert not any("control_switch" in body for _,body in f.b.wall.events)
    asyncio.run(run())


def test_grant_reload_and_failed_revoke_keeps_original(monkeypatch):
    async def run():
        f=await fixture(monkeypatch)
        grant=await f.issue()
        token,key=grant["credential"],grant["grant_id"]
        reloaded=load_module("group_automation").GroupAutomation(f.store,lambda:0)
        await reloaded.load()
        assert reloaded.list("other") == {"grants":[]}
        assert reloaded.list("admin")["grants"][0]["grant_id"]==key
        f.store.fail=True
        with pytest.raises(f.Error,match="Could not save"):
            await f.call("revoke_group_automation","admin",grant_id=key)
        assert f.grants.list("admin")==reloaded.list("admin")
        assert token not in str(f.store.data)
    asyncio.run(run())
