"""Read and update configured calendars under Home Assistant permissions."""
import asyncio
import hashlib
import json
from datetime import date, datetime, time, timedelta, timezone
import re
from zoneinfo import ZoneInfo

from homeassistant.auth.permissions.const import POLICY_CONTROL, POLICY_READ
from homeassistant.components.calendar import CalendarEntity
from homeassistant.components.calendar.const import DATA_COMPONENT, CalendarEntityFeature

MAX_CALENDARS = 8
MAX_EVENTS = 300
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


def configured_calendars(config):
    value = config.get("calendars", "")
    if not isinstance(value, str):
        return []
    return list(dict.fromkeys(
        entity for entity in re.split(r"[\s,]+", value)[:64]
        if re.fullmatch(r"calendar\.[a-z0-9_]{1,120}", entity)
    ))[:MAX_CALENDARS]


def normalize_event(event, entity, zone):
    def parse(value):
        if isinstance(value, datetime):
            return value if value.tzinfo else value.replace(tzinfo=zone)
        if isinstance(value, date):
            return datetime.combine(value, time.min, zone)
        if DATE.fullmatch(value):
            return datetime.combine(date.fromisoformat(value), time.min, zone)
        result = datetime.fromisoformat(value)
        return result if result.tzinfo else result.replace(tzinfo=zone)

    start, end = event["start"], event["end"]
    start_time, end_time = parse(start), parse(end)
    if end_time.timestamp() <= start_time.timestamp():
        raise ValueError("Invalid calendar interval")
    all_day = (isinstance(start, date) and not isinstance(start, datetime)) or (isinstance(start, str) and bool(DATE.fullmatch(start)))
    first_day = start_time.astimezone(zone).date()
    last_day = (end_time.astimezone(timezone.utc) - timedelta(microseconds=1)).astimezone(zone).date()
    return {
        "entity": entity,
        "title": str(event.get("summary") or entity)[:300],
        "location": str(event.get("location") or "")[:300],
        "when": start_time.timestamp(),
        "until": end_time.timestamp(),
        "allDay": all_day,
        "startDay": first_day.isoformat(),
        "endDay": last_day.isoformat(),
    }


def danish_holidays(start, end, zone):
    """Calculate Danish public holidays in a half-open date interval."""
    results = []
    for year in range(start.year, end.year + 1):
        # Gregorian computus (Meeus/Jones/Butcher).
        cycle = year % 19
        century, remainder = divmod(year, 100)
        correction = (19 * cycle + century - century // 4 - (century - (century + 8) // 25 + 1) // 3 + 15) % 30
        weekday = (32 + 2 * (century % 4) + 2 * (remainder // 4) - correction - remainder % 4) % 7
        leap = (cycle + 11 * correction + 22 * weekday) // 451
        month, day = divmod(correction + weekday - 7 * leap + 114, 31)
        easter = date(year, month, day + 1)
        holidays = {
            date(year, 1, 1): "Nytårsdag",
            date(year, 12, 25): "Juledag",
            date(year, 12, 26): "2. juledag",
        }
        for offset, title in (
            (-3, "Skærtorsdag"), (-2, "Langfredag"), (0, "Påskedag"),
            (1, "2. påskedag"), (39, "Kristi himmelfartsdag"),
            (49, "Pinsedag"), (50, "2. pinsedag"),
        ):
            holidays[easter + timedelta(days=offset)] = title
        if year <= 2023:
            holidays[easter + timedelta(days=26)] = "Store bededag"
        for day, title in holidays.items():
            if start <= day < end:
                results.append(dict(normalize_event({
                    "start": day, "end": day + timedelta(days=1), "summary": title,
                }, "", zone), holiday=True))
    return sorted(results, key=lambda item: item["when"])


def event_data(msg, zone):
    """Build the same typed arguments used by Home Assistant's calendar API."""
    start_day = date.fromisoformat(msg["start"])
    title = msg["summary"].strip()
    if not title:
        raise ValueError("Skriv en titel.")
    birthday = msg["birthday"]
    start, end = start_day, start_day + timedelta(days=1) if birthday else date.fromisoformat(msg["end"])
    if not birthday and not msg["all_day"]:
        def local_at(day, value):
            if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value):
                raise ValueError("Angiv start- og sluttidspunkt.")
            wall_time = datetime.combine(day, time.fromisoformat(value), zone)
            if wall_time.astimezone(timezone.utc).astimezone(zone).replace(tzinfo=None) != wall_time.replace(tzinfo=None):
                raise ValueError("Klokkeslættet findes ikke på grund af skift til sommertid.")
            if wall_time.replace(fold=1).utcoffset() != wall_time.utcoffset():
                raise ValueError("Klokkeslættet forekommer to gange ved skift til vintertid. Vælg et andet tidspunkt.")
            return wall_time
        start = local_at(start, msg["start_time"])
        end = local_at(end, msg["end_time"])
        if start.timestamp() >= end.timestamp():
            raise ValueError("Sluttidspunktet skal være efter starten.")
    elif end <= start:
        raise ValueError("Slutdatoen skal ligge efter starten.")
    data = {"summary": title, "start": start, "end": end}
    if birthday:
        data["rrule"] = "FREQ=YEARLY"
        if start.month == 2 and start.day == 29:
            data["rrule"] += ";BYMONTH=2;BYMONTHDAY=-1"
    for field in ("description", "location"):
        if value := msg.get(field, "").strip():
            data[field] = value
    return data


class Agenda:
    """Keep a small per-user cache and coalesce concurrent calendar reads."""

    def __init__(self, hass):
        self.hass = hass
        self.cache = {}
        self.writes = {}
        self.lock = asyncio.Lock()

    async def get(self, user, config, start, end):
        zone = ZoneInfo(self.hass.config.time_zone)
        today = datetime.now(zone).date()
        if not 0 < (end - start).days <= 45 or abs((start - today).days) > 3660:
            raise ValueError("Invalid calendar range")
        entities = tuple(entity for entity in configured_calendars(config)
                         if user.permissions.check_entity(entity, POLICY_READ))
        if not entities:
            return {"items": danish_holidays(start, end, zone), "unavailable": False}
        key = (user.id, entities, zone.key, start, end)
        async with self.lock:
            now = asyncio.get_running_loop().time()
            cached = self.cache.get(key)
            if cached and now < cached[0]:
                current = tuple(entity for entity in entities if user.permissions.check_entity(entity, POLICY_READ))
                if current == entities:
                    return cached[1]
                return {"items": [item for item in cached[1]["items"] if not item["entity"] or item["entity"] in current],
                        "unavailable": True}
            result = await self._query(entities, zone, start, end)
            # Do not keep or send rows if access changed while the provider was reading.
            current = tuple(entity for entity in entities if user.permissions.check_entity(entity, POLICY_READ))
            if current != entities:
                return {"items": [item for item in result["items"] if not item["entity"] or item["entity"] in current],
                        "unavailable": True}
            self.cache = {k: v for k, v in self.cache.items() if v[0] > now and k != key}
            if len(self.cache) >= 32:
                self.cache.pop(next(iter(self.cache)))
            self.cache[key] = (asyncio.get_running_loop().time() + (30 if result["unavailable"] else 120), result)
            return result

    def writable_calendar(self, user, config, entity):
        if (entity not in configured_calendars(config)
                or not user.permissions.check_entity(entity, POLICY_READ)
                or not user.permissions.check_entity(entity, POLICY_CONTROL)):
            return None
        component = self.hass.data.get(DATA_COMPONENT)
        calendar = component.get_entity(entity) if component else None
        if (isinstance(calendar, CalendarEntity) and calendar.available
                and (calendar.supported_features or 0) & CalendarEntityFeature.CREATE_EVENT):
            return calendar
        return None

    def writable_targets(self, user, config):
        targets = []
        for entity in configured_calendars(config):
            if self.writable_calendar(user, config, entity):
                state = self.hass.states.get(entity)
                targets.append({"id": entity, "name": state.name if state else entity})
        return targets

    async def create(self, calendar, event):
        await calendar.async_create_event(**event)
        async with self.lock:
            self.cache.clear()

    async def create_once(self, user_id, entity, request_id, calendar, event, *, check_only=False):
        """Correlate retries in memory without retaining appointment text."""
        loop = asyncio.get_running_loop()
        now = loop.time()
        self.writes = {key: value for key, value in self.writes.items()
                       if value[1] == "pending" or value[2] > now}
        key = (user_id, request_id)
        digest = hashlib.sha256(json.dumps([entity, event], sort_keys=True, default=str).encode()).digest()
        previous = self.writes.get(key)
        if previous is not None:
            return previous[1] if previous[0] == digest else "conflict"
        if check_only:
            return "unknown"
        if len(self.writes) >= 512:
            return "busy"
        self.writes[key] = (digest, "pending", now)
        result = "uncertain"
        try:
            await asyncio.wait_for(self.create(calendar, event), timeout=15)
            result = "created"
        except Exception:
            # Providers may save before a transport error. Never resubmit the same key.
            self.cache.clear()
        finally:
            self.writes[key] = (digest, result, loop.time() + 1200)
        return result

    async def _query(self, entities, zone, start, end):
        component = self.hass.data.get(DATA_COMPONENT)
        if component is None:
            return {"items": danish_holidays(start, end, zone), "unavailable": True}
        start_at = datetime.combine(start, time.min, zone)
        end_at = datetime.combine(end, time.min, zone)

        async def read(entity):
            calendar = component.get_entity(entity)
            if not isinstance(calendar, CalendarEntity) or not calendar.available:
                return None
            try:
                events = await asyncio.wait_for(
                    calendar.async_get_events(self.hass, start_at, end_at), timeout=10,
                )
            except Exception:
                return None
            if not isinstance(events, (list, tuple)):
                return None
            result = []
            incomplete = len(events) > MAX_EVENTS
            for event in events[:MAX_EVENTS]:
                try:
                    item = normalize_event({
                        "start": event.start, "end": event.end, "summary": event.summary,
                        "location": event.location,
                    }, entity, zone)
                    if item["when"] < end_at.timestamp() and item["until"] > start_at.timestamp():
                        result.append(item)
                except (AttributeError, ValueError, TypeError, OverflowError):
                    incomplete = True
            return result, incomplete

        groups = await asyncio.gather(*(read(entity) for entity in entities))
        items = [item for group in groups if group is not None for item in group[0]]
        items.sort(key=lambda item: (item["when"], item["entity"], item["title"]))
        visible = items[:MAX_EVENTS] + danish_holidays(start, end, zone)
        visible.sort(key=lambda item: (item["when"], not item.get("holiday"), item["entity"], item["title"]))
        return {"items": visible, "unavailable": len(items) > MAX_EVENTS or any(group is None or group[1] for group in groups)}
