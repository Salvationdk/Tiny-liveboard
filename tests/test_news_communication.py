import asyncio
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from types import SimpleNamespace as Record
from time import monotonic
from unittest.mock import AsyncMock

import pytest

spec = spec_from_file_location("news_communication", Path(__file__).parents[1] /
                              "custom_components/tiny_liveboard/news_communication.py")
module = module_from_spec(spec)
spec.loader.exec_module(module)
device, second = "a" * 32, "b" * 32
rule = dict(source="sensor.drift", devices=[device], revision=0)


def fixture():
    store = Record(async_load=AsyncMock(return_value=None), async_save=AsyncMock())
    states = {"sensor.drift": Record(state="0", attributes={"friendly_name": "Drift", "unit_of_measurement": "kW"})}
    service = module.NewsCommunication(store, states, "read", ValueError)
    user = Record(id="owner", is_admin=True, permissions=Record(check_entity=lambda entity, policy: policy == "read"))
    client = Record(user=user)
    remote = Record(devices={key: dict(owner=user.id, profile="Dag") for key in (device, second)},
                    watchers={key: Record(connection=client, profile="Dag", seen=monotonic()) for key in (device, second)},
                    edits={}, allowed_profile=lambda *_: True, config=dict)
    return service, remote, client


def test_explicit_opt_in_read_and_revoke():
    async def exercise():
        service, remote, client = fixture()
        request = dict(device=device, profile="Dag")
        assert await service.current(remote, client, request) == {}
        await service.configure(remote, client.user, rule)
        saved = service.store.async_save.await_args.args[0]
        assert set(saved) == {"source", "revision", "owners"}
        assert await service.current(remote, client, {**request, "device": second}) == {}
        client.user.is_admin = False
        assert await service.current(remote, client, request) == {"label": "Drift", "message": "0 kW"}
        with pytest.raises(ValueError):
            await service.configure(remote, client.user)
        client.user.is_admin = True
        service.states["sensor.drift"].state = "unavailable"
        assert await service.current(remote, client, request) == {"unavailable": True}
        await service.configure(remote, client.user, dict(source="", devices=[], revision=1))
        assert await service.current(remote, client, request) == {}
    asyncio.run(exercise())


@pytest.mark.parametrize("reason", ["connection", "owner", "profile", "expired", "denied", "editing", "read", "watch"])
def test_no_data_after_change(reason):
    async def exercise():
        service, remote, client = fixture()
        await service.configure(remote, client.user, rule)
        if reason == "connection":
            client = Record(user=client.user)
        if reason == "owner":
            remote.devices[device]["owner"] = client.user.id = "new"
        if reason == "profile":
            remote.watchers[device].profile = "Nat"
        if reason == "expired":
            remote.watchers[device].seen -= 51
        if reason == "denied":
            remote.allowed_profile = lambda *_: False
        if reason == "editing":
            remote.edits[device] = True
        if reason == "read":
            client.user.permissions.check_entity = lambda *_: False
        if reason == "watch":
            remote.watchers.clear()
        assert await service.current(remote, client, dict(device=device, profile="Dag")) == {}
    asyncio.run(exercise())


def test_no_partial_or_stale_writes():
    async def exercise():
        service, remote, client = fixture()
        for patch in [dict(devices=[]), dict(devices=[device, device]), dict(devices=["c"*32]),
                      dict(source="input_text.post"), dict(revision=1), dict(revision=False)]:
            with pytest.raises(ValueError):
                await service.configure(remote, client.user, {**rule, **patch})
        service.store.async_save.assert_not_called()
        service.store.async_save.side_effect = OSError()
        with pytest.raises(OSError):
            await service.configure(remote, client.user, rule)
        assert not (await service.configure(remote, client.user))["devices"]
    asyncio.run(exercise())
