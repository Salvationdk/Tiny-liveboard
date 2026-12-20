import asyncio
import hashlib
import json
from datetime import date, datetime, time, timedelta, timezone
import re
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import pytest

from test_wall_feeds import load_functions


ZONE = ZoneInfo("Europe/Copenhagen")


class Calendar:
    available = True
    supported_features = 1

    def __init__(self):
        self.events = []

    async def async_create_event(self, **data):
        self.events.append(SimpleNamespace(location=None, **data))

    async def async_get_events(self, hass, start, end):
        return self.events


api = load_functions("agenda.py", {
    "configured_calendars", "normalize_event", "danish_holidays", "event_data", "Agenda",
}, {
    "asyncio": asyncio, "hashlib": hashlib, "json": json, "date": date, "datetime": datetime, "time": time,
    "timedelta": timedelta, "timezone": timezone, "ZoneInfo": ZoneInfo, "re": re,
    "DATE": re.compile(r"\d{4}-\d{2}-\d{2}"), "MAX_CALENDARS": 8, "MAX_EVENTS": 300,
    "CalendarEntity": Calendar, "CalendarEntityFeature": SimpleNamespace(CREATE_EVENT=1),
    "DATA_COMPONENT": "calendar", "POLICY_READ": "read", "POLICY_CONTROL": "control",
})


def test_holidays_follow_easter_and_store_bededag_is_historical():
    def year(value):
        return {
            item["startDay"]: item["title"]
            for item in api["danish_holidays"](date(value, 1, 1), date(value + 1, 1, 1), ZONE)
            if item["holiday"] and item["allDay"] and item["startDay"] == item["endDay"]
        }

    assert year(2023)["2023-05-05"] == "Store bededag"
    assert year(2024)["2024-03-31"] == "Påskedag"
    assert "Store bededag" not in year(2024).values()
    holidays = year(2027)
    assert len(holidays) == 10
    assert holidays["2027-03-25"] == "Skærtorsdag"
    assert holidays["2027-05-06"] == "Kristi himmelfartsdag"
    assert holidays["2027-05-17"] == "2. pinsedag"
    assert "2027-06-05" not in holidays and "2027-12-24" not in holidays


def test_event_times_are_local_and_birthdays_repeat():
    data = {
        "summary": " Aftale ", "start": "2027-03-28", "end": "2027-03-28",
        "start_time": "01:30", "end_time": "03:30", "all_day": False, "birthday": False,
    }
    event = api["event_data"](data, ZONE)
    assert event["summary"] == "Aftale"
    assert event["end"].timestamp() - event["start"].timestamp() == 3600
    with pytest.raises(ValueError, match="sommertid"):
        api["event_data"](dict(data, start_time="02:30"), ZONE)
    with pytest.raises(ValueError, match="efter starten"):
        api["event_data"](dict(data, end_time="01:20"), ZONE)
    birthday = api["event_data"](dict(data, start="2028-02-29", birthday=True), ZONE)
    assert birthday["start"] == date(2028, 2, 29)
    assert birthday["end"] == date(2028, 3, 1)
    assert birthday["rrule"] == "FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1"


def test_read_write_access_and_cache_after_creation():
    calendar = Calendar()
    hass = SimpleNamespace(
        config=SimpleNamespace(time_zone=ZONE.key),
        states={"calendar.family": SimpleNamespace(name="Familie")},
        data={"calendar": SimpleNamespace(get_entity=lambda entity: calendar)},
    )
    reader = SimpleNamespace(id="reader", permissions=SimpleNamespace(
        check_entity=lambda entity, policy: policy == "read"))
    writer = SimpleNamespace(id="writer", permissions=SimpleNamespace(
        check_entity=lambda entity, policy: True))
    agenda = api["Agenda"](hass)
    config = {"calendars": "calendar.family"}
    assert agenda.writable_targets(reader, config) == []
    assert agenda.writable_calendar(writer, config, "calendar.private") is None
    assert agenda.writable_targets(writer, config) == [{"id": "calendar.family", "name": "Familie"}]

    async def exercise():
        year = datetime.now(ZONE).year
        start, end = date(year, 12, 24), date(year, 12, 27)
        first = await agenda.get(reader, config, start, end)
        assert [item["title"] for item in first["items"]] == ["Juledag", "2. juledag"]
        await agenda.create(calendar, {"summary": "Julefrokost", "start": start, "end": end})
        second = await agenda.get(reader, config, start, end)
        assert [item["title"] for item in second["items"]] == ["Julefrokost", "Juledag", "2. juledag"]
        assert [item["title"] for item in (await agenda.get(reader, {}, start, end))["items"]] == [
            "Juledag", "2. juledag",
        ]

    asyncio.run(exercise())


def test_fall_back_time_is_rejected_if_ambiguous():
    base = {"summary": "Aftale", "start": "2027-10-31", "end": "2027-10-31",
            "start_time": "01:30", "end_time": "03:30", "birthday": False, "all_day": False}
    event = api["event_data"](base, ZONE)
    assert event["end"].timestamp() - event["start"].timestamp() == 3 * 3600
    with pytest.raises(ValueError, match="to gange"):
        api["event_data"](dict(base, start_time="02:30"), ZONE)


def test_confirmed_and_uncertain_requests_are_not_written_twice():
    class Slow(Calendar):
        def __init__(self):
            super().__init__()
            self.started, self.release = asyncio.Event(), asyncio.Event()
            self.fail = False

        async def async_create_event(self, **data):
            await super().async_create_event(**data)
            self.started.set()
            await self.release.wait()
            if self.fail:
                raise RuntimeError("response lost after save")

    async def run():
        service = api["Agenda"](None)
        calendar = Slow()
        data = {"summary": "Aftale", "start": date(2026, 12, 20), "end": date(2026, 12, 21)}
        one = asyncio.create_task(service.create_once("owner", "calendar.family", "a", calendar, data))
        await asyncio.wait_for(calendar.started.wait(), 1)
        assert await service.create_once("owner", "calendar.family", "a", calendar, data) == "pending"
        assert await service.create_once("owner", "calendar.family", "a", calendar, dict(data, summary="Ny")) == "conflict"
        assert await service.create_once("owner", "calendar.other", "a", calendar, data) == "conflict"
        calendar.release.set()
        assert await one == "created"
        assert await service.create_once("owner", "calendar.family", "a", calendar, data) == "created"
        assert len(calendar.events) == 1
        calendar.fail = True
        assert await service.create_once("owner", "calendar.family", "b", calendar, data) == "uncertain"
        assert await service.create_once("owner", "calendar.family", "b", calendar, data) == "uncertain"
        assert len(calendar.events) == 2
        restarted = api["Agenda"](None)
        assert await restarted.create_once("owner", "calendar.family", "a", calendar, data, check_only=True) == "unknown"
        assert len(calendar.events) == 2

    asyncio.run(run())


def test_range_boundaries_permissions_and_service_failures():
    class Changes(Calendar):
        async def async_get_events(self, hass, start, end):
            self.range = start, end
            return self.events

    async def run():
        year = datetime.now(ZONE).year
        lo, hi = date(year, 3, 1), date(year, 4, 1)
        good = Changes()
        good.events = [
            SimpleNamespace(start=lo-timedelta(days=1), end=lo, summary="Outside before", location=None),
            SimpleNamespace(start=hi, end=hi+timedelta(days=1), summary="Outside after", location=None),
            SimpleNamespace(start=lo, end=lo+timedelta(days=2), summary="Visible", location=None),
            SimpleNamespace(start=lo, end=lo, summary="Invalid", location=None),
        ]
        calendars = {"calendar.readable": good, "calendar.failed": None}
        hass = SimpleNamespace(config=SimpleNamespace(time_zone=ZONE.key), states={},
                               data={"calendar": SimpleNamespace(get_entity=calendars.get)})
        agenda = api["Agenda"](hass)
        rights = {"calendar.readable", "calendar.failed"}
        user = SimpleNamespace(id="owner", permissions=SimpleNamespace(check_entity=lambda entity, key: entity in rights))
        cfg = {"calendars": "calendar.readable calendar.failed"}
        result = await agenda.get(user, cfg, lo, hi)
        assert result["unavailable"]
        assert [x["title"] for x in result["items"] if x["entity"]] == ["Visible"]
        assert good.range[0].utcoffset() != good.range[1].utcoffset()
        rights.clear()
        assert not any(x["entity"] for x in (await agenda.get(user,cfg,lo,hi))["items"])

    asyncio.run(run())


def test_actual_websocket_enforces_fresh_read_and_write_rights():
    import secrets
    reply, errors = [], []
    cfg = {"calendars": "calendar.family", "profiles": {}}
    agenda_cls = api["Agenda"]
    cal = Calendar()
    policy = {"read"}
    fresh = SimpleNamespace(id="owner", is_active=True,
                            permissions=SimpleNamespace(check_entity=lambda entity, mode: mode in policy))
    conn = SimpleNamespace(user=SimpleNamespace(id="owner"),
                           send_result=lambda *args: reply.append(args),
                           send_error=lambda *args: errors.append(args))
    async def auth(owner):
        assert owner == "owner"
        return fresh
    hass = SimpleNamespace(config=SimpleNamespace(time_zone=ZONE.key), states={},
                           auth=SimpleNamespace(async_get_user=auth),
                           data={"calendar": SimpleNamespace(get_entity=lambda entity: cal)})
    agenda = agenda_cls(hass)
    hass.data["tiny_liveboard"] = {"config": cfg, "agenda": agenda}
    ns = load_functions("__init__.py", {"calendar_create", "calendar_events"}, {
        "vol": SimpleNamespace(Required=str, Optional=lambda value, **kw: value, All=lambda *a:a,
                               Match=lambda v:v, Length=lambda **kw:kw),
        "websocket_api": SimpleNamespace(websocket_command=lambda schema:lambda f:f),
        "active_response": lambda f:f, "request_config": lambda *a: cfg,
        "allowed_profile": lambda config, user, profile: profile == "",
        "profile_config": lambda config, profile: config, "DOMAIN": "tiny_liveboard",
        "event_data": api["event_data"], "configured_calendars": api["configured_calendars"],
        "ZoneInfo": ZoneInfo, "date":date, "secrets":secrets, "POLICY_READ":"read",
    })
    async def run():
        year = datetime.now(ZONE).year
        msg = {"id": 8, "entity": "calendar.family", "request_id": "a"*32,
               "summary":"Familiebegivenhed", "start": f"{year}-12-25", "end":f"{year}-12-26",
               "all_day": True, "birthday":False}
        await ns["calendar_create"](hass,conn,msg)
        assert errors[-1][:2] == (8, "calendar_read_only") and not cal.events
        policy.add("control")
        await ns["calendar_create"](hass,conn,msg)
        await ns["calendar_create"](hass,conn,{**msg,"id":9})
        assert reply == [(8,None),(9,None)] and len(cal.events)==1
        async def restricted_result(*args):
            policy.clear()
            return {"items":[{"entity":"calendar.family","title":"Ikke frigivet"}],"unavailable":False}
        agenda.get=restricted_result
        await ns["calendar_events"](hass,conn,{"id":10,"start":f"{year}-12-25","end":f"{year}-12-27"})
        assert reply[-1] == (10,{"items":[],"unavailable":True,"writable":[],"preferred":""})
    asyncio.run(run())
