import asyncio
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
    "asyncio": asyncio, "date": date, "datetime": datetime, "time": time,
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


def test_calendar_sorts_before_truncation_and_excludes_outside_range():
    calendar = Calendar()
    start, end = date(2026, 12, 1), date(2026, 12, 2)
    origin = datetime.combine(start, time.min, ZONE)
    # Reverse chronological provider result: the earliest event is initially last.
    calendar.events = [SimpleNamespace(start=origin+timedelta(minutes=i), end=origin+timedelta(minutes=i+1),
                                       summary=f"Event {i}", location=None) for i in reversed(range(301))]
    calendar.events.insert(0, SimpleNamespace(start=end, end=end+timedelta(days=1), summary="Outside", location=None))
    hass = SimpleNamespace(data={"calendar": SimpleNamespace(get_entity=lambda entity: calendar)})
    result = asyncio.run(api["Agenda"](hass)._query(("calendar.family",), ZONE, start, end))
    assert result["truncated"] is True and result["unavailable"] is False
    assert len(result["items"]) == 300
    assert result["items"][0]["title"] == "Event 0"
    assert result["items"][-1]["title"] == "Event 299"
    assert "Outside" not in {item["title"] for item in result["items"]}


def test_bad_calendar_response_does_not_remove_other_sources():
    bad, good = Calendar(), Calendar()
    bad.events = None
    start, end = date(2026, 12, 24), date(2026, 12, 26)
    good.events = [SimpleNamespace(start=start, end=start+timedelta(days=1), summary="Aftale", location=None)]
    hass = SimpleNamespace(data={"calendar": SimpleNamespace(get_entity=lambda entity: {"calendar.bad": bad, "calendar.good": good}[entity])})
    result = asyncio.run(api["Agenda"](hass)._query(("calendar.bad", "calendar.good"), ZONE, start, end))
    assert result["unavailable"] is True
    assert [item["title"] for item in result["items"]] == ["Aftale", "Juledag"]
