"""Home Assistant setup, configuration and WebSocket API for Tiny LiveBoard."""
import asyncio
import json
import logging
import re
import secrets
import time
from datetime import date, timedelta
from functools import wraps
from pathlib import Path
from zoneinfo import ZoneInfo

from aiohttp import web
import voluptuous as vol
import yaml

from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import frontend, websocket_api
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store

from .agenda import Agenda, configured_calendars, event_data
from .offers import Offers, STORE_KEYS
from .prices import WallPrices
from .rolling import REWIND_NAME, RollingArchive
from .drive import DriveUploads
from .google_calendar_display import CalendarDisplaySession, read_calendar_display
from .google_link import CALLBACK_PATH as GOOGLE_CALLBACK_PATH
from .google_link import (SERVICE_SCOPES as GOOGLE_SERVICE_SCOPES,
                          GoogleCalendarReconnectError, GoogleLink, GoogleLinkError, callback_response)
from .google_services import (
    read_drive_media, backup as google_drive_backup, preview as google_service_preview, read_backup as google_drive_read,
    photos_cleanup, photos_finish, photos_start, youtube_lookup,
)
from .news import SOURCES, NewsEngine, settings
from .migration import migrate_config, migrate_device_patch
from .liveboards import ASSIGNMENTS as LIVEBOARD_ASSIGNMENTS
from .liveboards import (KEY as LIVEBOARD_IDS, TITLES as LIVEBOARD_TITLES,
                         bind_liveboard_ids, board_assignments, board_titles,
                         profile_for_board, rename_liveboard)
from .media import MediaEngine, MediaError, configured_stream
from .motion import MotionEngine
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from .dmi import DMIClient
from .radar_cache import RadarCache
from .lightning import Lightning
from .radar_projection import project_home, project_lightning
from .radar import SCAN_ID
from .remote import RemoteStudio, register_commands, without_layout
from .rotations import filtered_plans, validate_plan
from .event_rules import filter_rules, replace_visible_rules
from .haswitch import register_services, unregister_services
from .group_automation import GroupAutomation

DOMAIN = "tiny_liveboard"
_LOGGER = logging.getLogger(__name__)

def validate_layout(config):
    import math
    import re

    def number(v):
        return type(v) in (int,float) and math.isfinite(v)
    def box(v, minimum=10):
        return isinstance(v,dict) and all(number(v.get(k)) for k in ("x","y","w","h")) and v["x"]>=0 and v["y"]>=0 and v["w"]>=minimum and v["h"]>=minimum and v["x"]+v["w"]<=100.000001 and v["y"]+v["h"]<=100.000001
    def options(element):
        for key in ("hidden", "locked", "fullscreen", "fade", "removed"):
            if type(element.get(key, False)) is not bool:
                raise ValueError("Invalid element option")
        if not isinstance(element.get("title", ""), str) or len(element.get("title", "")) > 160:
            raise ValueError("Invalid element title")
        schedule = element.get("schedule", [])
        if not isinstance(schedule, list) or len(schedule) > 8:
            raise ValueError("Invalid element schedule")
        for rule in schedule:
            if not isinstance(rule, dict):
                raise ValueError("Invalid time interval")
            days = rule.get("days")
            times = (rule.get("from"), rule.get("to"))
            if (not isinstance(days, list) or not 1 <= len(days) <= 7
                    or any(type(day) is not int or not 0 <= day <= 6 for day in days)
                    or any(not isinstance(t, str) or not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", t) for t in times)
                    or times[0] == times[1]):
                raise ValueError("Invalid time interval")
        design = element.get("design", {})
        if not isinstance(design, dict) or len(design) > 64:
            raise ValueError("Invalid element design")
        colors = {"background", "gradient", "textColor", "iconColor", "borderColor",
                  "headlineColor", "descriptionColor", "sourceColor", "timestampColor", "clockBackground", "weatherIconColor"}
        ranges = {
            "backgroundOpacity": (0, 100), "contentOpacity": (0, 100),
            "contentScale": (25, 300), "fontSize": (10, 120), "fontWeight": (100, 900), "iconSize": (10, 120),
            "borderWidth": (0, 20), "radius": (0, 100), "padding": (0, 60),
            "margin": (0, 60), "gap": (0, 60),
            "headlineSize": (10, 120), "descriptionSize": (10, 120),
            "sourceSize": (10, 120), "timestampSize": (10, 120),
            "weatherIconScale": (50, 180), "weatherIconSpeed": (0, 100),
            "radarOpacity": (10, 100), "radarSpeed": (200, 2000), "radarRefresh": (5, 30),
            "weatherIntensity": (0, 100), "weatherSpeed": (0, 100),
        }
        choices = {"font": ("system", "sans", "serif", "mono"), "align": ("left", "center", "right"),
                   "vertical": ("start", "center", "end"),
                   "weatherIconPack": ("classic", "line", "color", "neon", "soft3d", "mono", "glass"),
                   "weatherBackground": ("none", "dynamic", "animated"),
                   "weatherDetailPack": ("classic", "line", "color", "neon", "soft3d", "mono", "glass"),
                   "weatherDetailBackground": ("none", "dynamic", "animated"),
                   "weatherPerformance": ("auto", "eco", "static")}
        for key, value in design.items():
            if key in colors:
                valid = isinstance(value, str) and bool(re.fullmatch(
                    r"#[0-9a-fA-F]{3,8}|rgba?\([0-9.,% ]{1,36}\)", value))
            elif key in ranges:
                valid = number(value) and ranges[key][0] <= value <= ranges[key][1]
            elif key in ("weatherSensor_temperature", "weatherSensor_humidity", "weatherSensor_wind_speed", "weatherSensor_wind_bearing", "weatherSensor_wind_gust_speed", "weatherSensor_pressure", "weatherSensor_uv_index", "weatherSensor_dew_point", "weatherSensor_precipitation_rate"):
                valid = isinstance(value, str) and (not value or bool(re.fullmatch(r"sensor\.[a-z0-9_]+", value))) and len(value) <= 255
            elif key in choices:
                valid = value in choices[key]
            elif key in ("shadow", "dividers", "weatherIconAnimated", "weatherDmi", "weatherHideWind", "weatherHideAir", "weatherHideHours", "weatherHideRain", "weatherHideDaily", "weatherHideMoon", "radarHide", "radarHideHome", "radarAutoPlay", "radarAutoRefresh", "radarHideGrid", "radarHideCities", "radarLightning"):
                valid = type(value) is bool
            else:
                valid = False
            if not valid:
                raise ValueError("Invalid element design option")

    main = config.get("elementSettings", {})
    if not isinstance(main, dict) or set(main) - {"c0", "c1"}:
        raise ValueError("Invalid main element settings")
    for element in main.values():
        if not isinstance(element, dict):
            raise ValueError("Invalid main element settings")
        options(element)
    if config.get("dockNews", "yes") not in ("yes", "no"):
        raise ValueError("Invalid news dock setting")

    if "nightStart" in config or "nightEnd" in config:
        brightness = config.get("nightBrightness", 100)
        if not (number(brightness) or isinstance(brightness, str) and re.fullmatch(r"[0-9]{1,3}", brightness)) or not 20 <= float(brightness) <= 100:
            raise ValueError("Invalid night brightness")
    for key in ("nightStart", "nightEnd"):
        if key in config and (not isinstance(config[key], str) or not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", config[key])):
            raise ValueError("Invalid night interval")
    if config.get("screenFormat", "auto") not in ("auto", "16:9"):
        raise ValueError("Invalid screen format")
    scale = config.get("screenScale", 100)
    if type(scale) not in (str, int, float) or not str(scale).replace(".", "", 1).isdigit() or not 90 <= float(scale) <= 150:
        raise ValueError("Invalid screen scale")
    layout=config.get("layout")
    if layout is not None and (not isinstance(layout,dict) or not all(box(layout.get(k)) for k in ("c0","c1"))):
        raise ValueError("Invalid main layout")
    widgets=config.get("widgets",[])
    if not isinstance(widgets,list) or len(widgets)>22:
        raise ValueError("Invalid widget list")
    for widget in widgets:
        if not box(widget, 3) or type(widget.get("z")) is not int or not 0<=widget["z"]<=29:
            raise ValueError("Invalid widget geometry")
        kind=widget.get("kind","state")
        if kind not in ("state","toggle","button","brightness","temperature","history","gauge","lovelace","news","calendar","clock","text","image","wall-status","wall-weather","wall-prices","wall-offers","wall-morning-controls","wall-radar","wall-time-profiles"):
            raise ValueError("Unsupported widget type")
        options(widget)
        if kind == "news":
            feeds = widget.get("newsFeeds", [])
            if (not isinstance(feeds, list) or len(feeds) > 20
                    or any(not isinstance(feed,str) or len(feed)>64 for feed in feeds)
                    or widget.get("newsDirection","left") not in ("left","right","none")
                    or not number(widget.get("newsSpeed",60)) or not 5<=widget.get("newsSpeed",60)<=300
                    or any(type(widget.get(key,False)) is not bool for key in
                           ("newsHeadline","newsDescription","newsDate","newsIcon","newsName","newsClock","newsCalendar","morningNews"))):
                raise ValueError("Invalid news widget")
        if kind in ("clock","news") and widget.get("clockFormat","24") not in ("12","24"):
            raise ValueError("Invalid clock format")
        if kind == "clock" and (widget.get("clockStyle","digital") not in ("digital","analog","standby")
                or widget.get("clockDateStyle","long") not in ("short","long","full")
                or widget.get("clockZone","local") not in ("local","Europe/Copenhagen","Europe/London","America/New_York","Asia/Tokyo","UTC")
                or any(type(widget.get(key,default)) is not bool for key,default in (("clockSeconds",False),("clockDate",True)))):
            raise ValueError("Invalid clock settings")
        if kind == "clock" and widget.get("clockStyle") == "standby":
            entity = widget.get("entity", "")
            if not isinstance(entity, str) or (entity and not re.fullmatch(r"weather\.[a-z0-9_]{1,120}", entity)):
                raise ValueError("Invalid standby weather entity")
        if kind == "image" and widget.get("imageFit","contain") not in ("contain","cover"):
            raise ValueError("Invalid image fit")
        if "frameImages" in widget:
            paths = widget["frameImages"]
            if not isinstance(paths, str) or len(paths) > 2048:
                raise ValueError("Invalid frame list")
            entries = [line.strip() for line in paths.split("\n") if line.strip()]
            if len(entries) > 40 or any(
                not path.startswith("/local/") or re.search(r"[\\%?#\x00-\x1f\x7f]", path)
                or not path.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"))
                or any(part in ("", ".", "..") for part in path[7:].split("/"))
                for path in entries
            ):
                raise ValueError("Invalid local frame path")
        if "frameSeconds" in widget and (type(widget["frameSeconds"]) is not int or not 5 <= widget["frameSeconds"] <= 300):
            raise ValueError("Invalid frame interval")
        for key in ("text", "imageUrl"):
            if not isinstance(widget.get(key,""),str) or len(widget.get(key,""))>2048:
                raise ValueError("Invalid widget content")
        entity_pattern = r"sensor\.[a-z0-9_]{1,120}"
        if kind == "wall-offers":
            sources = widget.get("offerSources", {})
            if (not isinstance(sources, dict) or set(sources) - set(STORE_KEYS)
                    or any(not isinstance(value, str) or not re.fullmatch(entity_pattern, value) for value in sources.values())):
                raise ValueError("Invalid offers sensor")
        if kind == "wall-status":
            devices = widget.get("wallDevices", [])
            if (not isinstance(devices, list) or len(devices) > 8
                    or any(not isinstance(value, str) or not re.fullmatch(
                        r"(?:switch|light|input_boolean|media_player)\.[a-z0-9_]{1,120}", value
                    ) for value in devices)):
                raise ValueError("Invalid wall device")
            if type(widget.get("wallMotionAlert", True)) is not bool:
                raise ValueError("Invalid wall motion alert")
            if type(widget.get("wallNavigation", False)) is not bool:
                raise ValueError("Invalid wall navigation")
            for key, pattern in (("wallTravel", entity_pattern), ("wallMessage", r"(?:sensor|input_text)\.[a-z0-9_]{1,120}")):
                value = widget.get(key, "")
                if not isinstance(value, str) or (value and not re.fullmatch(pattern, value)):
                    raise ValueError("Invalid wall status entity")
        if kind == "wall-morning-controls":
            devices = widget.get("wallDevices", [])
            if (not isinstance(devices, list) or len(devices) > 8
                    or any(not isinstance(value, str) or not re.fullmatch(
                        r"(?:light|switch|fan|input_boolean|button|input_button|sensor|climate|media_player|cover|alarm_control_panel)\.[a-z0-9_]{1,120}",
                        value
                    ) for value in devices)):
                raise ValueError("Invalid morning control device")
        if kind == "wall-weather":
            for key, pattern in (("weatherWarning", r"(?:sensor|binary_sensor)\.[a-z0-9_]{1,120}"),
                                 ("weatherSun", r"sun\.[a-z0-9_]{1,120}")):
                value = widget.get(key, "")
                if not isinstance(value, str) or (value and not re.fullmatch(pattern, value)):
                    raise ValueError("Invalid weather detail entity")
        if kind == "wall-prices" and widget.get("priceRegion", "auto") not in ("auto", "DK1", "DK2"):
            raise ValueError("Invalid spot price region")
        if kind in ("wall-status", "wall-weather", "wall-prices"):
            allowed = entity_pattern if kind == "wall-prices" else r"weather\.[a-z0-9_]{1,120}"
            for value in (widget.get("entity", ""), widget.get("fuelEntity", "")):
                if not isinstance(value, str) or (value and not re.fullmatch(allowed, value)):
                    raise ValueError("Invalid wall entity")
        if kind=="lovelace":
            card=widget.get("card")
            if not isinstance(card,dict) or not isinstance(card.get("type"),str) or not card["type"]:
                raise ValueError("Invalid Lovelace card")
        elif kind not in ("news","calendar","clock","image","text","wall-status","wall-weather","wall-prices","wall-offers","wall-morning-controls","wall-radar","wall-time-profiles") and not isinstance(widget.get("entity"),str):
            raise ValueError("Invalid widget entity")
    for key in ("visibility","layers"):
        values=config.get(key,{})
        if not isinstance(values,dict):
            raise ValueError("Invalid "+key)
        for value in values.values():
            if key=="visibility" and type(value) is not bool or key=="layers" and (not number(value) or not 0<=value<=29):
                raise ValueError("Invalid "+key)
    return config

def validate_screen_config(config):
    import re
    import json
    if len(json.dumps(config, allow_nan=False).encode("utf-8")) > 512 * 1024:
        raise ValueError("Configuration too large")
    themes = config.get("themeLibrary", {})
    if not isinstance(themes, dict) or len(themes) > 100:
        raise ValueError("Invalid theme library")
    for name, theme in themes.items():
        if (not 1 <= len(name) <= 64 or name in ("__proto__", "constructor", "prototype")
                or not isinstance(theme, dict) or len(theme) > 100
                or any(type(value) not in (str, int, float) for value in theme.values())):
            raise ValueError("Invalid saved theme")
    idle_devices = config.get("idle_clock_devices", {})
    if not isinstance(idle_devices, dict) or len(idle_devices) > 100 or any(
        not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{32}", key)
        or not (value is True or (type(value) is int and 30 <= value <= 1800))
        for key, value in idle_devices.items()
    ):
        raise ValueError("Invalid idle clock devices")
    profiles = config.get("profiles", {})
    screens = config.get("screens", {})
    schedules = config.get("schedules", [])
    if not isinstance(profiles, dict) or len(profiles) > 100 or any(not isinstance(k,str) or not 1 <= len(k) <= 64 or not isinstance(v,dict) for k,v in profiles.items()):
        raise ValueError("Invalid profiles")
    if not isinstance(screens,dict) or len(screens)>100 or any(not isinstance(k,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,64}",k) or not isinstance(v,str) or v not in profiles for k,v in screens.items()):
        raise ValueError("Invalid screen assignments")
    if not isinstance(schedules,list) or len(schedules)>100:
        raise ValueError("Invalid schedules")
    for rule in schedules:
        if not isinstance(rule,dict) or not isinstance(rule.get("screen"),str) or rule["screen"] not in screens or not isinstance(rule.get("profile"),str) or rule["profile"] not in profiles:
            raise ValueError("Unknown scheduled screen or profile")
        days=rule.get("days")
        if not isinstance(days,list) or not days or any(type(d) is not int or not 0<=d<=6 for d in days):
            raise ValueError("Invalid schedule weekdays")
        start,end=rule.get("start"),rule.get("end")
        if not all(isinstance(t,str) and re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]",t) for t in (start,end)) or start==end:
            raise ValueError("Invalid schedule interval")
    validate_layout(config)
    for profile in (config, *profiles.values()):
        if any(profile.get(f"rewind{slot}", "no") not in ("yes", "no") for slot in (0, 1)):
            raise ValueError("Invalid rewind settings")
        quota = profile.get("rewindQuotaGB", 8)
        if not re.fullmatch(r"[0-9]{1,3}", str(quota)) or not 1 <= int(quota) <= 128:
            raise ValueError("Invalid rewind quota")
        users = profile.get("accessUsers", "")
        if not isinstance(users, str) or len(users) > 4096 or any(
            not re.fullmatch(r"[a-zA-Z0-9_-]+", user.strip())
            for user in users.split(",") if user.strip()
        ):
            raise ValueError("Invalid profile users")
        validate_layout(profile)
    return config

def profile_config(config, name=""):
    profile = config.get("profiles", {}).get(name, {})
    return {**config, **profile} if isinstance(profile, dict) else config

def allowed_profile(config, user, name):
    profiles = config.get("profiles", {})
    if name and name not in profiles:
        return False
    if user.is_admin:
        return True
    users = profile_config(config, name).get("accessUsers", "")
    return isinstance(users, str) and (not users or user.id in {value.strip() for value in users.split(",")})


def camera_readable(user, entity):
    return bool(entity and user.permissions.check_entity(entity, POLICY_READ))


def view_config(config, user):
    if user.is_admin:
        return config

    def redact(profile):
        private = {"profiles", "screens", "schedules", "accessUsers", "captureUsers", "themeLibrary",
                   "go2rtc", "customNewsFeeds", "motionConfig", "rotations", "event_rules", "idle_clock_devices", LIVEBOARD_IDS, LIVEBOARD_TITLES, "_liveboard_assignments"}
        result = {key: value for key, value in profile.items()
                  if key not in private and not key.startswith(("captureRtsp", "stream", "motion"))}
        allowed = user.id in {value.strip() for value in str(profile.get("captureUsers", "")).split(",")}
        result["captureUsers"] = user.id if allowed else ""
        for slot in (0, 1):
            if not camera_readable(user, profile.get(f"camera{slot}")):
                result[f"camera{slot}"] = ""
                result[f"capture{slot}"] = "no"
        return result

    result = redact(config) if allowed_profile(config, user, "") else {"_revision": config.get("_revision", 0)}
    profiles = {name: redact(profile_config(config, name))
                for name in config.get("profiles", {}) if allowed_profile(config, user, name)}
    screens = {name: profile for name, profile in config.get("screens", {}).items() if profile in profiles}
    ids = {name: key for name, key in config.get(LIVEBOARD_IDS, {}).items() if name in profiles}
    titles = {key: title for key, title in board_titles(config).items() if key in ids.values()}
    result.update(profiles=profiles, screens=screens, **{LIVEBOARD_IDS: ids, LIVEBOARD_TITLES: titles},
                  schedules=[rule for rule in config.get("schedules", [])
                             if rule["screen"] in screens and rule["profile"] in profiles])
    return result


def request_config(hass, connection, msg):
    config = hass.data[DOMAIN]["config"]
    name = msg.get("profile", "")
    if not allowed_profile(config, connection.user, name):
        connection.send_error(msg["id"], "unauthorized", "Dashboard profile not permitted")
        return None
    return profile_config(config, name)


class PlaybackView(HomeAssistantView):
    """Serve private captures with a scoped, expiring playback grant."""

    url = "/api/tiny_liveboard/playback/{token}"
    name = "api:tiny_liveboard:playback"
    requires_auth = False

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request, token):
        data = self.hass.data.get(DOMAIN)
        if not data or data.get("closing"):
            raise web.HTTPNotFound()
        grant = data["playback"].get(token)
        if not grant or grant[0] < time.monotonic():
            raise web.HTTPNotFound()
        try:
            path = await self.hass.async_add_executor_job(
                data["media"].playback_file, grant[1], grant[2],
            )
        except (ValueError, OSError) as err:
            raise web.HTTPNotFound() from err
        return web.FileResponse(path, headers={"Cache-Control": "private, no-store",
                                               "Referrer-Policy": "no-referrer"})


async def async_setup_entry(hass, entry):
    store = Store(hass, 1, DOMAIN)
    stored = await store.async_load() or {}
    legacy_config = {**entry.data, **stored}
    if stored.get("_layout_schema") == 2 and "weather" not in stored:
        # A restart can occur before Home Assistant writes the updated config entry.
        legacy_config.pop("weather", None)
    if stored.get("_layout_schema", 0) not in (0, 1, 2):
        _LOGGER.error("Unsupported Tiny LiveBoard layout schema; refusing to overwrite stored configuration")
        return False
    config = migrate_config(legacy_config)
    config["_layout_schema"] = 2
    if stored and config != legacy_config:
        migration_backup = Store(hass, 1, DOMAIN + ".pre_migration")
        await migration_backup.async_save(stored)
    config = bind_liveboard_ids(config, stored.get(LIVEBOARD_IDS))
    if LIVEBOARD_ASSIGNMENTS in config:
        config[LIVEBOARD_ASSIGNMENTS] = board_assignments(config)
    hass.data[DOMAIN] = {"lightning": Lightning(async_get_clientsession(hass)), "radar": RadarCache(hass, async_get_clientsession(hass)), "dmi": DMIClient(async_get_clientsession(hass)), "media": MediaEngine(hass), "news": NewsEngine(hass), "agenda": Agenda(hass), "offers": Offers(hass, entry), "prices": WallPrices(hass), "archive": Store(hass, 1, DOMAIN + ".news_archive"), "archive_lock": asyncio.Lock(), "store": store, "save_lock": asyncio.Lock(), "screens_live": {}, "config": config}
    data = hass.data[DOMAIN]
    google = GoogleLink(Store(hass, 1, DOMAIN + ".google_link", private=True, atomic_writes=True),
                        async_get_clientsession(hass))
    try:
        await google.load()
    except (OSError, ValueError, TypeError):
        _LOGGER.warning("Tiny LiveBoard Google account storage unavailable")
    else:
        data["google_link"] = google
        entry.async_on_unload(google.close)
    data["rolling"] = RollingArchive(hass, data["media"])
    await data["rolling"].configure(config)
    drive = data["drive"] = DriveUploads(hass, entry, data["media"])
    data["media"].upload = drive.enqueue
    await drive.load()
    entry.async_on_unload(entry.add_update_listener(drive.update_options))

    async def retry_drive(_now):
        drive.start()

    entry.async_on_unload(async_track_time_interval(hass, retry_drive, timedelta(minutes=2)))
    drive.start()
    data["remote"] = RemoteStudio(hass, lambda: data["config"], profile_config, allowed_profile, validate_layout, data["save_lock"])
    await data["remote"].load(
        lambda profile, patch: migrate_device_patch(patch, profile_config(legacy_config, profile))
    )
    grants = GroupAutomation(Store(hass, 1, DOMAIN + ".group_automation", private=True, atomic_writes=True))
    try:
        await grants.load()
    except (OSError, ValueError, TypeError):
        _LOGGER.warning("Tiny LiveBoard group automation storage unavailable")
    else:
        data["group_automation"] = grants
    if config != legacy_config:
        await store.async_save(config)
    if "weather" in entry.data:
        hass.config_entries.async_update_entry(entry, data={key: value for key, value in entry.data.items() if key != "weather"})
    data["playback"] = {}
    try:
        await hass.async_add_executor_job(data["media"].migrate)
    except (ValueError, OSError):
        _LOGGER.warning("Could not move all legacy camera media into private storage")
    data["motion"] = MotionEngine(hass, data["media"])
    await data["motion"].configure(data["config"])
    if not hass.data.get(DOMAIN + "_registered"):
        await hass.http.async_register_static_paths([StaticPathConfig("/tiny_liveboard", str(Path(__file__).parent / "frontend"), False)])
        frontend.add_extra_js_url(hass, "/tiny_liveboard/appc-route.js?v=3")
        hass.http.register_view(PlaybackView(hass))
        hass.http.register_view(GoogleLinkCallback(hass))
        websocket_api.async_register_command(hass, google_link_command)
        websocket_api.async_register_command(hass, google_calendar_screen)
        websocket_api.async_register_command(hass, get_config)
        websocket_api.async_register_command(hass, camera_media)
        websocket_api.async_register_command(hass, media_gallery)
        websocket_api.async_register_command(hass, rewind_history)
        websocket_api.async_register_command(hass, share_contacts)
        websocket_api.async_register_command(hass, drive_status)
        websocket_api.async_register_command(hass, system_status)
        websocket_api.async_register_command(hass, motion_history)
        websocket_api.async_register_command(hass, save_config)
        websocket_api.async_register_command(hass, set_device_liveboard)
        websocket_api.async_register_command(hass, set_device_rotation)
        websocket_api.async_register_command(hass, set_device_event_rules)
        websocket_api.async_register_command(hass, rename_liveboard_command)
        websocket_api.async_register_command(hass, import_config)
        websocket_api.async_register_command(hass, reset_layouts)
        websocket_api.async_register_command(hass, parse_card_config)
        websocket_api.async_register_command(hass, get_news)
        websocket_api.async_register_command(hass, grocery_offers)
        websocket_api.async_register_command(hass, wall_prices)
        websocket_api.async_register_command(hass, dmi_observations)
        websocket_api.async_register_command(hass, dmi_hourly_forecast)
        websocket_api.async_register_command(hass, radar_frames)
        websocket_api.async_register_command(hass, radar_image)
        websocket_api.async_register_command(hass, radar_lightning)
        websocket_api.async_register_command(hass, news_archive)
        websocket_api.async_register_command(hass, news_article)
        websocket_api.async_register_command(hass, calendar_events)
        websocket_api.async_register_command(hass, calendar_create)
        websocket_api.async_register_command(hass, screen_heartbeat)
        websocket_api.async_register_command(hass, screen_status)
        register_commands(hass, websocket_api, active_response)
        hass.data[DOMAIN + "_registered"] = True
    async def cleanup_media(now):
        if data.get("closing"):
            return
        try:
            await hass.async_add_executor_job(data["rolling"].maintain_if_present)
        except (OSError, MediaError):
            _LOGGER.warning("Could not clean the rolling media archive")
        try:
            days = int(data["config"].get("captureRetention", 30) or 30)
            quota = float(data["config"].get("captureQuotaGB", 5) or 5)
        except (ValueError, TypeError):
            return
        if 1 <= days <= 365:
            await hass.async_add_executor_job(data["media"].cleanup, days)
        if 1 <= quota <= 10000:
            await hass.async_add_executor_job(data["media"].enforce_quota, int(quota * 1024**3))
    entry.async_on_unload(async_track_time_interval(hass, cleanup_media, timedelta(hours=1)))
    panel_config = {"_panel_custom": {
        "name": "tiny-liveboard-panel-081", "module_url": "/tiny_liveboard/bootstrap.js?v=0.1.81&ui=20261221-01",
        "embed_iframe": False, "trust_external": False,
    }}
    frontend.async_register_built_in_panel(
        hass, "custom", sidebar_title="Tiny LiveBoard", sidebar_icon="mdi:monitor-dashboard",
        frontend_url_path="tiny-liveboard", config=panel_config, require_admin=False,
    )
    frontend.async_register_built_in_panel(
        hass, "custom", sidebar_title="Tiny LiveBoard Studio", sidebar_icon="mdi:pencil-ruler",
        frontend_url_path="tiny-liveboard-studio", config=panel_config, require_admin=True,
    )
    entry.async_on_unload(async_track_time_interval(hass, data["remote"].expire, timedelta(seconds=5)))
    register_services(hass, DOMAIN, data)
    return True

async def async_unload_entry(hass, entry):
    data = hass.data[DOMAIN]
    data["closing"] = True
    unregister_services(hass, DOMAIN)
    data["remote"].close()
    frontend.async_remove_panel(hass, "tiny-liveboard-studio")
    frontend.async_remove_panel(hass, "tiny-liveboard")
    pending = [task for task in data.get("requests", ()) if not task.done()]
    for task in pending:
        task.cancel()
    await asyncio.gather(*pending, return_exceptions=True)
    async with data["save_lock"]:
        await data["rolling"].close()
        await data["motion"].close()
        await data["media"].close()
        await data["drive"].close()
    data["playback"].clear()
    hass.data.pop(DOMAIN, None)
    return True


def active_response(handler):
    @wraps(handler)
    async def respond(hass, connection, msg):
        data = hass.data.get(DOMAIN)
        if not data or data.get("closing"):
            connection.send_error(msg["id"], "unavailable", "Tiny LiveBoard is starting or reloading")
            return
        requests = data.setdefault("requests", set())
        task = asyncio.current_task()
        requests.add(task)
        try:
            await handler(hass, connection, msg)
        finally:
            requests.discard(task)
    return websocket_api.async_response(respond)


class GoogleLinkCallback(HomeAssistantView):
    url = GOOGLE_CALLBACK_PATH
    name = "api:tiny_liveboard:google_callback"
    requires_auth = False  # Google returns with a single-use state, not an HA session.

    def __init__(self, hass):
        self.hass = hass

    async def get(self, request):
        service = self.hass.data.get(DOMAIN, {}).get("google_link")
        if not service:
            return callback_response(False)

        async def authorize(owner):
            user = await self.hass.auth.async_get_user(owner)
            return bool(user and user.is_active and user.is_admin)

        try:
            complete = await service.complete(
                request.query.get("state", ""), request.query.get("code", ""),
                request.query.get("error", ""), authorize,
            )
        except GoogleLinkError:
            complete = False
        return callback_response(complete)


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/google_link",
    vol.Required("action"): vol.In(("status", "configure", "begin", "begin_calendar", "calendar_preview",
                                     "confirm", "cancel", "disconnect", "display_status", "display_configure",
                                     "begin_service", "disable_service", "service_preview", "drive_backup", "drive_read",
                                     "photos_start", "photos_finish", "photos_cancel", "youtube_lookup", "drive_media_play")),
    vol.Optional("service"): vol.In(tuple(GOOGLE_SERVICE_SCOPES)),
    vol.Optional("video_id"): vol.Match(r"^[A-Za-z0-9_-]{11}\Z"),
    vol.Optional("media_id"): vol.Match(r"^[A-Za-z0-9_-]{1,128}\Z"),
    vol.Optional("backup_id"): vol.Match(r"^[A-Za-z0-9_-]{1,128}\Z"),
    vol.Optional("backup_profile"): vol.All(str, vol.Length(min=1, max=64)),
    vol.Optional("display_revision"): vol.All(int, vol.Range(min=0)),
    vol.Optional("display_enabled"): bool,
    vol.Optional("display_board"): vol.Match(r"^[0-9a-f]{32}\Z"),
    vol.Optional("display_device"): vol.Match(r"^[0-9a-f]{32}\Z"),
    vol.Optional("client_id", default=""): vol.All(str, vol.Length(max=260)),
    vol.Optional("secret", default=""): vol.All(str, vol.Length(max=256)),
    vol.Optional("redirect", default=""): vol.All(str, vol.Length(max=512)),
})
@websocket_api.require_admin
@active_response
async def google_link_command(hass, connection, msg):
    service = hass.data[DOMAIN].get("google_link")
    if service is None:
        connection.send_error(msg["id"], "google_unavailable", "Google-indstillingerne er ikke tilgængelige.")
        return
    owner, action = connection.user.id, msg["action"]
    if action in ("display_status", "display_configure"):
        await google_calendar_display_command(hass, connection, service, msg)
        return
    if action in ("begin_service", "disable_service", "service_preview", "drive_backup", "drive_read",
                  "photos_start", "photos_finish", "photos_cancel", "youtube_lookup", "drive_media_play"):
        await google_service_command(hass, connection, service, msg)
        return
    result = {}
    try:
        if action == "configure":
            await service.configure(owner, msg["client_id"], msg["secret"], msg["redirect"])
        elif action in ("begin", "begin_calendar"):
            result["authorization_url"] = await service.begin(owner, calendar=action == "begin_calendar")
        elif action == "calendar_preview":
            result["calendar_preview"] = await service.calendar_preview(owner)
        elif action == "confirm":
            await service.confirm(owner)
        elif action == "cancel":
            result["revoked"] = await service.cancel(owner)
        elif action == "disconnect":
            previous = service.calendar_display_settings(owner)
            hass.data[DOMAIN].get("google_photo_sessions", {}).pop(owner, None)
            result["revoked"] = await service.disconnect(owner)
            notify_google_calendar_screen(hass.data[DOMAIN], owner, previous)
    except GoogleLinkError as error:
        code = "google_calendar_reconnect" if isinstance(error, GoogleCalendarReconnectError) else "google_link"
        connection.send_error(msg["id"], code, str(error))
        return
    connection.send_result(msg["id"], {**service.status(owner), **result})


async def google_service_command(hass, connection, service, msg):
    """Private administrator UI; no data or download on the panel channel."""
    data = hass.data[DOMAIN]
    owner = connection.user.id
    action, name = msg["action"], msg.get("service")
    kind = (name if action == "service_preview" else "photos" if action.startswith("photos_") else
            "drive_media" if action == "drive_media_play" else
            "drive" if action.startswith("drive_") else "youtube" if action == "youtube_lookup" else None)
    stamp = service.service_stamp(owner, kind) if kind else None
    profile = msg.get("backup_profile", "")
    saved_config = data["config"]

    async def active():
        user = await hass.auth.async_get_user(owner)
        return bool(user and user.id == owner and user.is_admin and user.is_active
                    and hass.data.get(DOMAIN) is data and not data.get("closing"))

    if not await active():
        connection.send_error(msg["id"], "unauthorized", "Kun den aktive ejer kan bruge Google-tjenester.")
        return
    result = {}
    try:
        if action == "begin_service":
            if name not in GOOGLE_SERVICE_SCOPES:
                raise GoogleLinkError("Vælg en Google-tjeneste.")
            result["authorization_url"] = await service.begin(owner, service=name)
        elif action == "disable_service":
            if name == "photos":
                data.get("google_photo_sessions", {}).pop(owner, None)
            await service.disable_service(owner, name)
        elif action == "service_preview":
            result["service_result"] = await service.use_service(owner, name, revalidate=active,
                action=lambda request: google_service_preview(request, name))
        elif action == "drive_backup":
            if not profile or profile not in saved_config.get("profiles", {}) or not allowed_profile(saved_config, connection.user, profile):
                raise GoogleLinkError("Vælg først et navngivet, gemt LiveBoard.")
            async def allowed():
                return await active() and saved_config is data["config"]
            result["service_result"] = await service.use_service(owner, "drive", revalidate=allowed,
                action=lambda request: google_drive_backup(request, profile_config(saved_config, profile)))
        elif action == "drive_read":
            result["service_result"] = await service.use_service(owner, "drive", revalidate=active,
                action=lambda request: google_drive_read(request, msg.get("backup_id")))
        elif action == "drive_media_play":
            result["service_result"] = await service.use_service(owner, "drive_media", revalidate=active,
                action=lambda request: read_drive_media(request, msg.get("media_id")))
        elif action == "youtube_lookup":
            result["service_result"] = await service.use_service(owner, "youtube", revalidate=active,
                action=lambda request: youtube_lookup(request, msg.get("video_id")))
        elif action.startswith("photos_"):
            sessions = data.setdefault("google_photo_sessions", {})
            session = sessions.get(owner)
            now = time.monotonic()
            if session and session["expires"] <= now:
                sessions.pop(owner, None)
                session = None
            if action == "photos_start":
                if session:
                    raise GoogleLinkError("Afslut eller luk dit nuværende fotovalg først.")
                async def start(request):
                    key, url = await photos_start(request)
                    sessions[owner] = {"key": key, "expires": time.monotonic() + 600, "next": time.monotonic() + 5}
                    return {"picker_url": url}
                result["service_result"] = await service.use_service(owner, "photos", revalidate=active, action=start)
            else:
                if session is None:
                    raise GoogleLinkError("Fotovalget er udløbet. Åbn et nyt valg.")
                if action == "photos_finish" and now < session["next"]:
                    raise GoogleLinkError("Vent lidt, og tjek dit fotovalg igen.")
                async def finish(request):
                    if action == "photos_cancel":
                        await photos_cleanup(request, session["key"])
                        sessions.pop(owner, None)
                        return {"closed": True}
                    session["next"] = time.monotonic() + 10
                    selected = await photos_finish(request, session["key"])
                    if selected["ready"]:
                        # A failed cleanup must not resurrect the selection or persist it.
                        sessions.pop(owner, None)
                        try:
                            await photos_cleanup(request, session["key"])
                        except GoogleLinkError:
                            selected["cleanup_unconfirmed"] = True
                    else:
                        session["next"] = time.monotonic() + selected["delay"]
                    return selected
                result["service_result"] = await service.use_service(owner, "photos", revalidate=active, action=finish)
    except (ValueError, GoogleLinkError) as err:
        connection.send_error(msg["id"], "google_service", str(err) if isinstance(err, GoogleLinkError)
                              else "Google returnerede ikke et gyldigt resultat. Kontrollér valget før et nyt forsøg.")
        return
    if (not await active() or (kind and service.service_stamp(owner, kind) is not stamp)
            or (action == "drive_backup" and saved_config is not data["config"])):
        connection.send_error(msg["id"], "unauthorized", "Adgangen blev ændret. Ingen data vises.")
        return
    connection.send_result(msg["id"], {**service.status(owner), **result})


def notify_google_calendar_screen(data, owner, choice):
    """Invalidate previously visible times on the affected connection, without data."""
    if not choice["enabled"]:
        return
    remote = data["remote"]
    device = choice["device_id"]
    record = remote.devices.get(device)
    watch = remote.watchers.get(device)
    if watch is not None and record and record.get("owner") == owner and watch.connection.user.id == owner:
        try:
            watch.connection.send_event(watch.message_id, {"google_calendar_changed": True})
        except (OSError, RuntimeError):
            pass


async def google_calendar_display_command(hass, connection, service, msg):
    owner = connection.user.id
    user = await hass.auth.async_get_user(owner)
    if not (user and user.is_active and user.is_admin):
        connection.send_error(msg["id"], "unauthorized", "Kun den aktive ejer kan vælge kalendervisning.")
        return
    data = hass.data[DOMAIN]
    previous = service.calendar_display_settings(owner)
    try:
        if msg["action"] == "display_status":
            config = data["config"]
            titles = board_titles(config)
            boards = [
                {"id": bid, "name": titles.get(bid) or name}
                for name, bid in config.get(LIVEBOARD_IDS, {}).items()
                if name and service._display_id(bid) and allowed_profile(config, user, name)
            ]
            devices = [
                {"id": device, "name": record.get("name", "") or "Skærm " + device[-6:]}
                for device, record in data["remote"].devices.items()
                if service._display_id(device) and record.get("owner") == owner
            ]
            connection.send_result(msg["id"], {"calendar_display": previous, "boards": boards,
                                               "devices": devices, "calendar_linked": service.status(owner)["calendar_linked"]})
            return
        async with data["save_lock"]:
            def can_use_target(expected_owner, board_id, device_id):
                record = data["remote"].devices.get(device_id)
                config = data["config"]
                name = next((name for name, bid in config.get(LIVEBOARD_IDS, {}).items()
                             if bid == board_id), "")
                return bool(expected_owner == owner and record and record.get("owner") == owner
                            and name and allowed_profile(config, user, name))
            result = await service.set_calendar_display(
                owner, expected_revision=msg.get("display_revision"),
                enabled=msg.get("display_enabled"), board_id=msg.get("display_board"),
                device_id=msg.get("display_device"), can_use_target=can_use_target,
            )
    except GoogleLinkError as error:
        connection.send_error(msg["id"], "google_link", str(error))
        return
    notify_google_calendar_screen(data, owner, previous)
    if not previous.get("enabled") or previous.get("device_id") != result.get("device_id"):
        notify_google_calendar_screen(data, owner, result)
    connection.send_result(msg["id"], {"calendar_display": result})


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/google_calendar_display",
    vol.Required("device"): vol.Match(r"^[0-9a-f]{32}\Z"),
})
@active_response
async def google_calendar_screen(hass, connection, msg):
    """Serve busy intervals only to the same current registered screen."""
    unavailable = {"status": "unavailable", "blocks": []}
    data = hass.data[DOMAIN]
    owner = connection.user.id
    device = msg["device"]
    service = data.get("google_link")
    remote = data["remote"]
    watch = remote.watchers.get(device)
    if service is None or watch is None or watch.connection is not connection:
        connection.send_result(msg["id"], unavailable)
        return

    choice = service.calendar_display_settings(owner)
    profile = watch.profile
    user = None

    def current_scope():
        if (hass.data.get(DOMAIN) is not data or data.get("closing")
                or remote.watchers.get(device) is not watch or watch.profile != profile
                or watch.message_id not in connection.subscriptions or device in remote.edits
                or time.monotonic() - watch.seen > 50
                or service.calendar_display_settings(owner) != choice):
            return False
        config = data["config"]
        record = remote.devices.get(device)
        return (choice["enabled"] and choice["device_id"] == device and bool(record)
                and record.get("owner") == owner and bool(profile)
                and config.get(LIVEBOARD_IDS, {}).get(profile) == choice["board_id"])

    def screen_session():
        if not (current_scope() and user and allowed_profile(data["config"], user, profile)):
            return None
        return CalendarDisplaySession(owner, choice["board_id"], device, owner, True, True, True)

    async def revalidate():
        nonlocal user
        user = await hass.auth.async_get_user(owner)
        return bool(user and user.id == owner and user.is_active and user.is_admin and screen_session())

    if not current_scope() or not await revalidate():
        connection.send_result(msg["id"], unavailable)
        return

    # No busy data in a cache. Cap provider work even if an owner repeatedly
    # reconnects or configures a different board, and bound transient state.
    in_flight = data.setdefault("google_screen_in_flight", set())
    cooldowns = data.setdefault("google_screen_cooldowns", {})
    now = time.monotonic()
    for key, until in list(cooldowns.items()):
        if until <= now:
            del cooldowns[key]
    if owner in in_flight or owner in cooldowns or len(in_flight | cooldowns.keys()) >= 128:
        connection.send_result(msg["id"], {"status": "throttled", "blocks": []})
        return
    in_flight.add(owner)
    try:
        result = await read_calendar_display(service, owner, screen_session, revalidate=revalidate)
        # No await between the final scope check and releasing the result.
        connection.send_result(msg["id"], result if screen_session() else unavailable)
    finally:
        in_flight.discard(owner)
        cooldowns[owner] = time.monotonic() + 60


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/get",
    vol.Optional("device", default=""): vol.Any("", vol.Match(r"^[0-9a-f]{32}$")),
})
@active_response
async def get_config(hass, connection, msg):
    data = hass.data[DOMAIN]
    config = data["config"]
    user = connection.user
    result = view_config(config, user)
    device = msg.get("device", "")
    if not user.is_admin and device:
        record = data["remote"].devices.get(device)
        if record and record.get("owner") == user.id:
            board = board_assignments(config).get(device)
            if board in result.get(LIVEBOARD_IDS, {}).values():
                result[LIVEBOARD_ASSIGNMENTS] = {device: board}
    if not user.is_admin:
        # Keep new per-device plans private to the registered device owner.
        # Legacy screen-link schedules are unaffected by this reserved key format.
        import re
        record = data["remote"].devices.get(device)
        permitted = "device-" + device if record and record.get("owner") == user.id else ""
        def visible_screen(key):
            return key == permitted or not re.fullmatch(r"device-[0-9a-f]{32}", key)
        result["screens"] = {key: value for key, value in result.get("screens", {}).items()
                             if visible_screen(key)}
        result["schedules"] = [rule for rule in result.get("schedules", [])
                               if visible_screen(rule["screen"])]
        clocks = config.get("idle_clock_devices", {})
        if permitted and device in clocks:
            result["idle_clock_devices"] = {device: clocks[device]}
    if user.is_admin:
        result = {**result, "rotations": filtered_plans(config, set(config.get(LIVEBOARD_IDS, {}).values()))}
    elif device:
        record = data["remote"].devices.get(device)
        if record and record.get("owner") == user.id:
            result["rotations"] = filtered_plans(config, set(result.get(LIVEBOARD_IDS, {}).values()), device)
    result = dict(result)
    result.pop("event_rules", None)
    projected = {}
    stored = config.get("event_rules", {})
    if isinstance(stored, dict):
        for key, rules in stored.items():
            if not user.is_admin and key != device:
                continue
            record = data["remote"].devices.get(key)
            if not record or (not user.is_admin and record.get("owner") != user.id):
                continue
            owner = await hass.auth.async_get_user(record.get("owner"))
            if not owner or not owner.is_active:
                continue
            ids = {board for name, board in config.get(LIVEBOARD_IDS, {}).items() if allowed_profile(config, owner, name)}
            entities = {state.entity_id for state in hass.states.async_all() if camera_readable(owner, state.entity_id)}
            projected[key] = filter_rules(rules, ids, entities)
    result["event_rules"] = projected
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/set_device_rotation",
    vol.Required("device"): vol.Match(r"^[0-9a-f]{32}$"),
    vol.Required("plan"): dict,
    vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
})
@websocket_api.require_admin
@active_response
async def set_device_rotation(hass, connection, msg):
    data = hass.data[DOMAIN]
    async with data["save_lock"]:
        current = data["config"]
        revision = current.get("_revision", 0)
        if revision != msg["expected_revision"]:
            connection.send_error(msg["id"], "conflict", "Configuration changed; reopen Studio")
            return
        device = msg["device"]
        record = data["remote"].devices.get(device)
        owner = await hass.auth.async_get_user(record["owner"]) if record else None
        if not owner:
            connection.send_error(msg["id"], "not_found", "Unknown screen owner")
            return
        ids = {board for name, board in current.get(LIVEBOARD_IDS, {}).items() if allowed_profile(current, owner, name)}
        try:
            plan = validate_plan(msg["plan"], ids)
            plans = filtered_plans(current, set(current.get(LIVEBOARD_IDS, {}).values()))
            plans[device] = plan
            config = {**current, "rotations": plans, "_revision": revision + 1}
            validate_screen_config(config)
            await data["store"].async_save(config)
        except (ValueError, TypeError, OSError):
            connection.send_error(msg["id"], "invalid_config", "Rotation could not be saved")
            return
        data["config"] = config
        data["remote"].expire()
        connection.send_result(msg["id"], config)


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/set_device_event_rules",
    vol.Required("device"): vol.Match(r"^[0-9a-f]{32}$"),
    vol.Required("rules"): list,
    vol.Optional("replace_ids"): [str],
    vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
})
@websocket_api.require_admin
@active_response
async def set_device_event_rules(hass, connection, msg):
    data = hass.data[DOMAIN]
    async with data["save_lock"]:
        current = data["config"]
        revision = current.get("_revision", 0)
        if revision != msg["expected_revision"]:
            connection.send_error(msg["id"], "conflict", "Configuration changed; reopen Studio")
            return
        device = msg["device"]
        record = data["remote"].devices.get(device)
        owner = await hass.auth.async_get_user(record["owner"]) if record else None
        if not owner or not owner.is_active:
            connection.send_error(msg["id"], "not_found", "Unknown screen owner")
            return
        ids = {board for name, board in current.get(LIVEBOARD_IDS, {}).items() if allowed_profile(current, owner, name)}
        try:
            entities = {state.entity_id for state in hass.states.async_all() if camera_readable(owner, state.entity_id)}
            plans = dict(current.get("event_rules", {}))
            rules = replace_visible_rules(plans.get(device, []), msg["rules"], ids, entities, msg.get("replace_ids"))
            plans[device] = rules
            config = {**current, "event_rules": plans, "_revision": revision + 1}
            validate_screen_config(config)
            await data["store"].async_save(config)
        except (ValueError, TypeError, OSError):
            connection.send_error(msg["id"], "invalid_config", "Event rules could not be saved")
            return
        data["config"] = config
        data["remote"].expire()
        connection.send_result(msg["id"], {"_revision": config["_revision"],
                                          "event_rules": {device: filter_rules(rules, ids, entities)}})


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/set_device_liveboard",
    vol.Required("device"): vol.Match(r"^[0-9a-f]{32}$"),
    vol.Required("board"): vol.Any("", vol.Match(r"^[0-9a-f]{32}$")),
    vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
})
@websocket_api.require_admin
@active_response
async def set_device_liveboard(hass, connection, msg):
    data = hass.data[DOMAIN]
    async with data["save_lock"]:
        current = data["config"]
        revision = current.get("_revision", 0)
        if revision != msg["expected_revision"]:
            connection.send_error(msg["id"], "conflict", "Konfigurationen er ændret. Genåbn Studio.")
            return
        device, board = msg["device"], msg["board"]
        record = data["remote"].devices.get(device)
        if not record:
            connection.send_error(msg["id"], "not_found", "Skærmen er ikke registreret.")
            return
        if board:
            profile = profile_for_board(current, board)
            owner = await hass.auth.async_get_user(record["owner"])
            if not profile or not owner or not allowed_profile(current, owner, profile):
                connection.send_error(msg["id"], "unauthorized", "Målskærmens bruger har ikke adgang til dette LiveBoard.")
                return
        assignments = board_assignments(current)
        if assignments.get(device, "") == board:
            connection.send_result(msg["id"], current)
            return
        if board:
            assignments[device] = board
        else:
            assignments.pop(device, None)
        config = {**current, LIVEBOARD_ASSIGNMENTS: assignments, "_revision": revision + 1}
        try:
            validate_screen_config(config)
            await data["store"].async_save(config)
        except (OSError, ValueError, TypeError):
            connection.send_error(msg["id"], "save_failed", "Skærmvalget kunne ikke gemmes.")
            return
        data["config"] = config
        data["remote"].expire()
        connection.send_result(msg["id"], config)


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/rename_liveboard",
    vol.Required("board"): vol.Match(r"^[0-9a-f]{32}$"),
    vol.Required("title"): vol.All(str, vol.Length(min=1, max=64)),
    vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
})
@websocket_api.require_admin
@active_response
async def rename_liveboard_command(hass, connection, msg):
    data = hass.data[DOMAIN]
    async with data["save_lock"]:
        current = data["config"]
        if current.get("_revision", 0) != msg["expected_revision"]:
            connection.send_error(msg["id"], "conflict", "Konfigurationen er ændret. Genåbn Studio.")
            return
        try:
            config = rename_liveboard(current, msg["board"], msg["title"])
        except LookupError:
            connection.send_error(msg["id"], "not_found", "LiveBoardet findes ikke længere.")
            return
        except ValueError:
            connection.send_error(msg["id"], "invalid_title", "Vælg et unikt navn med 1–64 tegn.")
            return
        if config is not current:
            try:
                validate_screen_config(config)
                await data["store"].async_save(config)
            except (OSError, ValueError, TypeError):
                connection.send_error(msg["id"], "save_failed", "Navnet kunne ikke gemmes.")
                return
            data["config"] = config
        connection.send_result(msg["id"], config)


def parse_card_yaml(source):
    """Read a standalone Lovelace card using JSON-compatible YAML."""
    if len(source.encode("utf-8")) > 65536:
        raise ValueError("Card configuration too large")
    depth = 0
    for token in yaml.scan(source, Loader=yaml.SafeLoader):
        if isinstance(token, (yaml.tokens.AliasToken, yaml.tokens.AnchorToken, yaml.tokens.TagToken)):
            raise ValueError("YAML aliases, anchors and tags are unsupported")
        if isinstance(token, (yaml.tokens.BlockMappingStartToken, yaml.tokens.BlockSequenceStartToken,
                              yaml.tokens.FlowMappingStartToken, yaml.tokens.FlowSequenceStartToken)):
            depth += 1
            if depth > 32:
                raise ValueError("Card configuration nested too deeply")
        elif isinstance(token, (yaml.tokens.BlockEndToken, yaml.tokens.FlowMappingEndToken,
                                yaml.tokens.FlowSequenceEndToken)):
            depth -= 1
    card = yaml.safe_load(source)
    if not isinstance(card, dict) or not isinstance(card.get("type"), str) or not re.fullmatch(
        r"(?:custom:)?[a-zA-Z][a-zA-Z0-9_-]{0,99}", card["type"]
    ):
        raise ValueError("A single card with a valid type is required")
    return json.loads(json.dumps(card, allow_nan=False))


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/parse_card",
    vol.Required("source"): vol.All(str, vol.Length(max=65536)),
})
@websocket_api.require_admin
@active_response
async def parse_card_config(hass, connection, msg):
    try:
        card = await hass.async_add_executor_job(parse_card_yaml, msg["source"])
    except (TypeError, ValueError, yaml.YAMLError, RecursionError):
        connection.send_error(msg["id"], "invalid_card", "Invalid standalone Lovelace card")
        return
    connection.send_result(msg["id"], card)


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/import_config", vol.Required("config"): dict})
@websocket_api.require_admin
@active_response
async def import_config(hass, connection, msg):
    try:
        if len(json.dumps(msg["config"], allow_nan=False).encode()) > 512 * 1024:
            raise ValueError("Backup too large")
        config = migrate_config(msg["config"])
        validate_screen_config(config)
    except (ValueError, TypeError, OverflowError, RecursionError):
        connection.send_error(msg["id"], "invalid_config", "Ugyldig LiveBoard-backup")
        return
    connection.send_result(msg["id"], config)


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/reset_layouts",
    vol.Required("expected_revision"): vol.All(int, vol.Range(min=0)),
})
@websocket_api.require_admin
@active_response
async def reset_layouts(hass, connection, msg):
    data = hass.data[DOMAIN]
    async with data["save_lock"]:
        previous = data["config"]
        revision = previous.get("_revision", 0)
        if revision != msg["expected_revision"]:
            connection.send_error(msg["id"], "conflict", "Konfigurationen er ændret. Genåbn Studio.")
            return
        config = without_layout(previous)
        config["profiles"] = {name: without_layout(profile)
                              for name, profile in previous.get("profiles", {}).items()}
        config["_revision"] = revision + 1
        config["_layout_generation"] = previous.get("_layout_generation", 0) + 1
        try:
            await data["store"].async_save(config)
        except (OSError, ValueError, TypeError):
            _LOGGER.warning("Tiny LiveBoard configuration could not be saved")
            connection.send_error(msg["id"], "save_failed", "Konfigurationen kunne ikke gemmes.")
            return
        data["config"] = config
        data["remote"].reset_layout_sessions()
        data["playback"].clear()
        connection.send_result(msg["id"], config)


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/save", vol.Required("config"): dict, vol.Required("expected_revision"): vol.All(int, vol.Range(min=0))})
@websocket_api.require_admin
@active_response
async def save_config(hass, connection, msg):
    data = hass.data[DOMAIN]
    async with data["save_lock"]:
        revision = data["config"].get("_revision", 0)
        if msg["expected_revision"] != revision:
            connection.send_error(msg["id"], "conflict", "Configuration changed; reopen Studio")
            return
        try:
            if len(json.dumps(msg["config"], allow_nan=False).encode()) > 512 * 1024:
                raise ValueError("Configuration too large")
            config = migrate_config(dict(msg["config"], _revision=revision + 1, _layout_schema=2))
            config["_layout_generation"] = data["config"].get("_layout_generation", 0)
            config = bind_liveboard_ids(config, data["config"].get(LIVEBOARD_IDS))
            config.pop(LIVEBOARD_TITLES, None)
            if LIVEBOARD_TITLES in data["config"]:
                config[LIVEBOARD_TITLES] = board_titles({
                    **config, LIVEBOARD_TITLES: data["config"][LIVEBOARD_TITLES],
                })
            # This mapping is changed only by the permission-checked device command.
            config.pop(LIVEBOARD_ASSIGNMENTS, None)
            if LIVEBOARD_ASSIGNMENTS in data["config"]:
                config[LIVEBOARD_ASSIGNMENTS] = board_assignments({
                    **config, LIVEBOARD_ASSIGNMENTS: data["config"][LIVEBOARD_ASSIGNMENTS],
                })
            config.pop("event_rules", None)
            config["event_rules"] = data["config"].get("event_rules", {})
            config.pop("rotations", None)
            config["rotations"] = filtered_plans(data["config"], set(config.get(LIVEBOARD_IDS, {}).values()))
            validate_screen_config(config)
        except (ValueError, TypeError, OverflowError, RecursionError) as err:
            connection.send_error(msg["id"], "invalid_config", str(err))
            return
        previous = data["config"]
        try:
            await data["store"].async_save(config)
        except (OSError, ValueError, TypeError):
            _LOGGER.warning("Tiny LiveBoard configuration could not be saved")
            connection.send_error(msg["id"], "save_failed", "Konfigurationen kunne ikke gemmes.")
            return
        data["config"] = config
        data["remote"].expire()
        data["playback"].clear()
        if any(previous.get(key) != config.get(key) for key in previous.keys() | config.keys()
               if key.startswith(("motion", "camera", "captureRtsp"))):
            await data["motion"].configure(config)
        if any(previous.get(key) != config.get(key) for key in previous.keys() | config.keys()
               if key.startswith(("rewind", "camera", "captureRtsp"))):
            await data["rolling"].configure(config)
        if settings(previous) != settings(config) or previous.get("profiles") != config.get("profiles"):
            data["news"].updated.clear()
        connection.send_result(msg["id"], config)

@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/calendar",
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
    vol.Required("start"): vol.Match(r"^\d{4}-\d{2}-\d{2}$"),
    vol.Required("end"): vol.Match(r"^\d{4}-\d{2}-\d{2}$"),
})
@active_response
async def calendar_events(hass, connection, msg):
    data = hass.data[DOMAIN]
    config = request_config(hass, connection, msg)
    if config is None:
        return
    try:
        result = await data["agenda"].get(
            connection.user, config,
            date.fromisoformat(msg["start"]), date.fromisoformat(msg["end"]),
        )
    except ValueError:
        connection.send_error(msg["id"], "invalid_range", "Invalid calendar range")
        return
    user = await hass.auth.async_get_user(connection.user.id)
    if not user or not user.is_active or hass.data.get(DOMAIN) is not data or data.get("closing"):
        connection.send_error(msg["id"], "calendar_unavailable", "Kalenderen er ikke tilgængelig.")
        return
    name = msg.get("profile", "")
    if not allowed_profile(data["config"], user, name):
        connection.send_error(msg["id"], "unauthorized", "Dashboard profile not permitted")
        return
    config = profile_config(data["config"], name)
    entities = {entity for entity in configured_calendars(config)
                if user.permissions.check_entity(entity, POLICY_READ)}
    items = [item for item in result["items"] if not item["entity"] or item["entity"] in entities]
    result = {**result, "items": items, "unavailable": result["unavailable"] or len(items) != len(result["items"])}
    writable = data["agenda"].writable_targets(user, config)
    preferred = config.get("calendarWrite", "")
    connection.send_result(msg["id"], dict(
        result, writable=writable,
        preferred=preferred if any(target["id"] == preferred for target in writable) else "",
    ))


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/calendar_create",
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
    vol.Optional("request_id"): vol.Match(r"^[0-9a-f]{32}\Z"),
    vol.Optional("check_only", default=False): bool,
    vol.Required("entity"): vol.Match(r"^calendar\.[a-z0-9_]{1,120}$"),
    vol.Required("summary"): vol.All(str, vol.Length(min=1, max=300)),
    vol.Required("start"): vol.Match(r"^\d{4}-\d{2}-\d{2}$"),
    vol.Required("end"): vol.Match(r"^\d{4}-\d{2}-\d{2}$"),
    vol.Optional("start_time", default=""): vol.All(str, vol.Length(max=5)),
    vol.Optional("end_time", default=""): vol.All(str, vol.Length(max=5)),
    vol.Optional("all_day", default=False): bool,
    vol.Optional("birthday", default=False): bool,
    vol.Optional("description"): vol.All(str, vol.Length(max=2000)),
    vol.Optional("location"): vol.All(str, vol.Length(max=300)),
})
@active_response
async def calendar_create(hass, connection, msg):
    config = request_config(hass, connection, msg)
    if config is None:
        return
    data = hass.data[DOMAIN]
    user = await hass.auth.async_get_user(connection.user.id)
    if not user or not user.is_active or hass.data.get(DOMAIN) is not data or data.get("closing"):
        connection.send_error(msg["id"], "calendar_read_only", "Kalenderen er ikke tilgængelig.")
        return
    name = msg.get("profile", "")
    agenda = data["agenda"]
    calendar = (agenda.writable_calendar(user, profile_config(data["config"], name), msg["entity"])
                if allowed_profile(data["config"], user, name) else None)
    if calendar is None:
        connection.send_error(msg["id"], "calendar_read_only",
                              "Kalenderen er utilgængelig eller kan ikke ændres af denne bruger.")
        return
    try:
        event = event_data(msg, ZoneInfo(hass.config.time_zone))
    except (ValueError, OverflowError) as err:
        connection.send_error(msg["id"], "invalid_event", str(err))
        return
    # Old cached clients remain functional; current clients supply a retry key.
    result = await agenda.create_once(user.id, msg["entity"], msg.get("request_id") or secrets.token_hex(16),
                                      calendar, event, check_only=msg.get("check_only", False))
    if result == "created":
        connection.send_result(msg["id"], None)
        return
    messages = {
        "pending": "Aftalen gemmes stadig. Vent og tjek samme forsøg igen.",
        "conflict": "Aftalen er ændret siden forsøget. Kontrollér kalenderen, før du opretter en ny.",
        "busy": "Kalenderen modtager mange ændringer. Prøv senere.",
        "unknown": "Det tidligere forsøg kan ikke bekræftes. Kontrollér kalenderen, før du opretter aftalen igen.",
        "uncertain": "Kalendertjenesten kunne ikke bekræfte aftalen. Kontrollér kalenderen, før du opretter den igen.",
    }
    connection.send_error(msg["id"], "calendar_" + result, messages[result])


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/wall_prices",
    vol.Optional("region", default="auto"): vol.In(("auto", "DK1", "DK2")),
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
})
@active_response
async def wall_prices(hass, connection, msg):
    if request_config(hass, connection, msg) is None:
        return
    connection.send_result(msg["id"], await hass.data[DOMAIN]["prices"].get(msg["region"]))


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/offers",
    vol.Required("retailer"): vol.In(STORE_KEYS),
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
})
@active_response
async def grocery_offers(hass, connection, msg):
    if request_config(hass, connection, msg) is None:
        return
    result = await hass.data[DOMAIN]["offers"].get(msg["retailer"])
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/news_article", vol.Required("url"): str, vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64))})
@active_response
async def news_article(hass, connection, msg):
    engine = hass.data[DOMAIN]["news"]
    url = msg["url"]
    config = request_config(hass, connection, msg)
    if config is None:
        return
    selected = {**SOURCES, **settings(config)}
    item = engine.find(url, selected)
    if item is None:
        connection.send_error(msg["id"], "not_found", "Article unavailable")
        return
    try:
        result = await engine.metadata(item, selected)
        connection.send_result(msg["id"], result)
    except Exception:
        connection.send_result(msg["id"], {})

@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/news_archive", vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)), vol.Required("action"): vol.In(["list","save","delete"]), vol.Optional("url", default=""): str})
@active_response
async def news_archive(hass, connection, msg):
    import hashlib
    uid = connection.user.id
    data = hass.data[DOMAIN]
    config = request_config(hass, connection, msg) if msg["action"] == "save" else {}
    if config is None:
        return
    async with data["archive_lock"]:
        store = data["archive"]
        archive = await store.async_load() or {}
        entries = archive.get(uid, [])
        url = msg["url"]
        key = hashlib.sha256(url.encode()).hexdigest()
        if msg["action"] == "save":
            selected = {**SOURCES, **settings(config)}
            item = data["news"].find(url, selected)
            if item is None:
                connection.send_error(msg["id"], "not_found", "Article is no longer in feed cache")
                return
            if not any(x["id"] == key for x in entries):
                if len(entries) >= 500:
                    connection.send_error(msg["id"], "limit", "Archive limit reached (500)")
                    return
                try:
                    metadata = await data["news"].metadata(item, selected)
                except Exception:
                    metadata = {}
                saved_item = {k: v for k, v in item.items() if k != "_metadata"}
                metadata = metadata or {}
                for field in ("title", "publisher"):
                    if metadata.get(field):
                        saved_item[field] = metadata[field]
                content = metadata.get("article") or metadata.get("body") or ""
                if len(content) > len(saved_item.get("body") or ""):
                    saved_item["body"] = content
                saved_item["article_complete"] = bool(metadata.get("article"))
                saved_item["image"] = metadata.get("image") or saved_item.get("image", "")
                saved_item["original_url"] = metadata.get("url") or url
                if metadata.get("published") is not None:
                    saved_item["published"] = metadata["published"]
                saved_item["article_source"] = metadata.get("article_source", "rss")
                entries.insert(0, {**saved_item, "id": key, "saved": time.time()})
        elif msg["action"] == "delete":
            entries = [x for x in entries if x["id"] != key]
        if msg["action"] != "list":
            if entries:
                archive[uid] = entries
            else:
                archive.pop(uid, None)
            # Oldest saves are removed first when the shared budget is exceeded.
            import json
            total = sum(len(json.dumps(group, ensure_ascii=False).encode()) for group in archive.values())
            while total > 32 * 1024 * 1024:
                owner = min(archive, key=lambda user: archive[user][-1].get("saved", 0))
                group = archive[owner]
                total -= len(json.dumps(group.pop(), ensure_ascii=False).encode()) + 2
                if not group:
                    del archive[owner]
            await store.async_save(archive)
        connection.send_result(msg["id"], {"items": entries})

@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/news",
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
    vol.Optional("feeds"): vol.All([vol.In(tuple(SOURCES))], vol.Length(max=20)),
})
@active_response
async def get_news(hass, connection, msg):
    data = hass.data[DOMAIN]
    config = request_config(hass, connection, msg)
    if config is None:
        return
    selected = settings(config)
    if "feeds" in msg:
        selected = {name: SOURCES[name] for name in msg["feeds"]}
    items = await data["news"].get(selected)
    connection.send_result(msg["id"], {"items": items, "status": {name: data["news"].status[name] for name in selected if name in data["news"].status}})

@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/screen_heartbeat",vol.Required("screen"):vol.Match(r"^[a-zA-Z0-9_-]{1,64}$"),vol.Required("profile"):vol.All(str,vol.Length(max=64)),vol.Required("visible"):bool,vol.Required("revision"):vol.All(int,vol.Range(min=0)),
    vol.Optional("viewport"): {vol.Required("width"): vol.All(int, vol.Range(min=1, max=16384)),
                              vol.Required("height"): vol.All(int, vol.Range(min=1, max=16384))},
})
@active_response
async def screen_heartbeat(hass, connection, msg):
    data=hass.data[DOMAIN]
    assigned = data["config"].get("screens", {}).get(msg["screen"])
    if not assigned or not allowed_profile(data["config"], connection.user, assigned):
        connection.send_error(msg["id"],"unknown_screen","Screen not registered")
        return
    if not allowed_profile(data["config"], connection.user, msg["profile"]):
        connection.send_error(msg["id"], "unauthorized", "Dashboard profile not permitted")
        return
    live=data["screens_live"]
    live[msg["screen"]]={"last_seen":time.time(),"profile":msg["profile"],"visible":msg["visible"],"revision":msg["revision"]}
    if "viewport" in msg:
        live[msg["screen"]]["viewport"] = msg["viewport"]
    for key in list(live):
        if key not in data["config"].get("screens",{}): live.pop(key,None)
    connection.send_result(msg["id"])

@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/screen_status"})
@websocket_api.require_admin
@active_response
async def screen_status(hass, connection, msg):
    data=hass.data[DOMAIN]
    now=time.time()
    result=[]
    for key,profile in data["config"].get("screens",{}).items():
        state=data["screens_live"].get(key,{})
        age=max(0,now-state["last_seen"]) if state else None
        result.append({"screen":key,"assigned_profile":profile,**state,"online":age is not None and age<90,"age":age})
    connection.send_result(msg["id"],result)

@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/camera_media", vol.Required("action"): vol.In(("snapshot","start","stop","status")), vol.Required("entity"): vol.Match(r"^camera\.[a-z0-9_]+$"), vol.Optional("slot"): vol.In((0,1)), vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)), vol.Optional("minutes", default=30): vol.All(int,vol.Range(min=1,max=60))})
@active_response
async def camera_media(hass, connection, msg):
    engine = hass.data[DOMAIN]["media"]
    entity = msg["entity"]
    cfg = request_config(hass, connection, msg)
    if cfg is None:
        return
    try:
        if not connection.user.is_admin:
            allowed = str(cfg.get("captureUsers","")).split(",")
            slot = msg.get("slot")
            if connection.user.id not in [x.strip() for x in allowed] or slot not in (0,1) or cfg.get("capture"+str(slot)) != "yes" or entity != (cfg.get("camera"+str(slot)) or "camera.tiny_liveboard_direct_"+str(slot)):
                connection.send_error(msg["id"], "unauthorized", "Camera capture not permitted")
                return
            permission = "captureAllowSnapshot" if msg["action"] == "snapshot" else "captureAllowRecord"
            if cfg.get(permission) != "yes" or configured_stream(cfg, slot) or not camera_readable(connection.user, entity):
                connection.send_error(msg["id"], "unauthorized", "Capture action not permitted")
                return
        source = None
        if "slot" in msg:
            source = configured_stream(cfg, msg["slot"])
            if source:
                entity = "camera.tiny_liveboard_direct_"+str(msg["slot"])
        if source is None and msg["action"] in ("start", "snapshot"):
            state = hass.states.get(entity)
            if state is None or state.state in ("unknown", "unavailable"):
                connection.send_error(msg["id"], "unavailable", "Home Assistant-kameraet er utilgængeligt.")
                return
        if msg["action"] == "status":
            result = {"recording": entity in engine.jobs, "elapsed": max(0, int(time.monotonic() - engine.started[entity])) if entity in engine.started else 0, "error": engine.recording_errors.get(entity)}
        elif msg["action"] == "stop":
            result = await engine.stop(entity)
        elif msg["action"] == "snapshot":
            result = await engine.snapshot(entity, source)
        else:
            result = await engine.start(entity, msg["minutes"], source)
        connection.send_result(msg["id"], result)
    except MediaError as err:
        connection.send_error(msg["id"], "media_failed", str(err))
    except Exception:
        connection.send_error(msg["id"], "media_failed", "Kamerahandlingen mislykkedes. Kontrollér FFmpeg og medielageret.")

@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/share_contacts"})
@websocket_api.require_admin
@active_response
async def share_contacts(hass, connection, msg):
    entry = hass.data[DOMAIN]["drive"].entry
    connection.send_result(msg["id"], entry.options.get("share_contacts", []))


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/drive_status"})
@websocket_api.require_admin
@active_response
async def drive_status(hass, connection, msg):
    drive = hass.data[DOMAIN]["drive"]
    connection.send_result(msg["id"], {
        "enabled": bool(drive.enabled_account), "status": drive.state,
        "pending": sum(row.get("account") == drive.enabled_account for row in drive.pending),
    })


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/rewind",
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
    vol.Required("slot"): vol.In((0, 1)),
    vol.Optional("action", default="list"): vol.In(("list", "clip")),
    vol.Optional("start"): vol.All(vol.Coerce(float), vol.Range(min=0, max=4_000_000_000)),
    vol.Optional("end"): vol.All(vol.Coerce(float), vol.Range(min=0, max=4_000_000_000)),
})
@active_response
async def rewind_history(hass, connection, msg):
    cfg = request_config(hass, connection, msg)
    if cfg is None:
        return
    slot = msg["slot"]
    direct = configured_stream(cfg, slot)
    entity = f"camera.tiny_liveboard_direct_{slot}" if direct else cfg.get(f"camera{slot}")
    user = connection.user
    allowed = user.is_admin or (
        user.id in str(cfg.get("captureUsers", "")).replace(" ", "").split(",")
        and cfg.get("captureAllowGallery") == "yes" and cfg.get("captureAllowPlayback") == "yes"
        and cfg.get(f"rewind{slot}") == "yes" and not direct and camera_readable(user, entity)
    )
    if not allowed or not entity:
        connection.send_error(msg["id"], "unauthorized", "Tilbagespoling er ikke tilgængelig for dette kamera.")
        return
    engine = hass.data[DOMAIN]["rolling"]
    if msg["action"] == "clip":
        if not user.is_admin and cfg.get("captureAllowRecord") != "yes":
            connection.send_error(msg["id"], "unauthorized", "Gemning af klip er ikke tilladt.")
            return
        try:
            result = await engine.save_range(entity, msg.get("start", 0), msg.get("end", 0))
        except MediaError as err:
            connection.send_error(msg["id"], "media_failed", str(err))
        except (ValueError, OSError, TimeoutError):
            connection.send_error(msg["id"], "media_failed", "Klippet kunne ikke gemmes. Kontrollér optagelserne og lagerpladsen.")
        else:
            connection.send_result(msg["id"], result)
        return
    items = await hass.async_add_executor_job(engine.listing, entity)
    now = time.time()
    markers = [{"time": event["time"]} for event in hass.data[DOMAIN]["motion"].history
               if event.get("camera") == entity and type(event.get("time")) in (int, float)
               and now - 86400 <= event["time"] <= now]
    connection.send_result(msg["id"], {
        "items": items, "status": engine.states.get(entity, "") if entity in engine.tasks else "Tilbagespoling er slået fra",
        "now": now, "markers": markers,
    })


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/media_gallery", vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)), vol.Required("action"): vol.In(("list","delete","resolve","lock","unlock","thumbnail","rename","clip")), vol.Optional("kind"): vol.In(("snapshots","recordings","rolling")), vol.Optional("file"): vol.Match(r"^[a-zA-Z0-9_]+\.(jpg|png|mp4)$"), vol.Optional("label"): vol.All(str, vol.Length(max=120)), vol.Optional("start"): vol.All(vol.Coerce(float), vol.Range(min=0, max=86400)), vol.Optional("end"): vol.All(vol.Coerce(float), vol.Range(min=0, max=86400))})
@active_response
async def media_gallery(hass, connection, msg):
    cfg = request_config(hass, connection, msg)
    if cfg is None:
        return
    required = {"resolve": ("kind", "file"), "thumbnail": ("kind", "file"),
                "delete": ("kind", "file"), "lock": ("kind", "file"),
                "unlock": ("kind", "file"), "rename": ("kind", "file", "label"),
                "clip": ("kind", "file", "start", "end")}
    if any(key not in msg for key in required.get(msg["action"], ())):
        connection.send_error(msg["id"], "invalid_item", "Manglende medieoplysninger.")
        return
    if msg["action"] == "thumbnail" and msg.get("kind") not in ("recordings", "rolling"):
        connection.send_error(msg["id"], "invalid_item", "Miniaturer kræver en optagelse.")
        return
    if msg.get("kind") == "rolling" and (msg["action"] not in ("resolve", "clip", "thumbnail") or not REWIND_NAME.fullmatch(msg.get("file", ""))):
        connection.send_error(msg["id"], "invalid_item", "Ugyldigt arkivsegment.")
        return
    if msg["action"] == "clip" and (
        msg.get("kind") not in ("recordings", "rolling") or "start" not in msg or "end" not in msg
    ):
        connection.send_error(msg["id"], "invalid_range", "Markér start og slut i en video.")
        return
    if msg["action"] == "rename" and not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Kun administratorer kan omdøbe optagelser.")
        return
    if not connection.user.is_admin:
        allowed = [x.strip() for x in str(cfg.get("captureUsers","")).split(",")]
        permission = {"list":"captureAllowGallery","resolve":"captureAllowPlayback","thumbnail":"captureAllowPlayback","delete":"captureAllowDelete","lock":"captureAllowLock","unlock":"captureAllowLock","clip":"captureAllowRecord"}[msg["action"]]
        if (connection.user.id not in allowed or cfg.get("captureAllowGallery") != "yes"
                or cfg.get(permission) != "yes" or msg["action"] == "clip" and cfg.get("captureAllowPlayback") != "yes"):
            connection.send_error(msg["id"], "unauthorized", "Media gallery action not permitted")
            return

    def allowed_file(name):
        if connection.user.is_admin:
            return True
        if msg.get("kind") == "rolling":
            match = REWIND_NAME.fullmatch(name or "")
            flag = "rewind"
        else:
            match = re.fullmatch(r"(.+)_\d{8}_\d{6}_[a-f0-9]{8}(?:_pre)?\.(?:jpg|png|mp4)", name or "")
            flag = "capture"
        cameras = {cfg[f"camera{slot}"].replace(".", "_") for slot in (0, 1)
                   if cfg.get(f"{flag}{slot}") == "yes" and not configured_stream(cfg, slot)
                   and camera_readable(connection.user, cfg.get(f"camera{slot}"))}
        return bool(match and match.group(1) in cameras)
    if msg["action"] != "list" and not allowed_file(msg.get("file")):
        connection.send_error(msg["id"], "unauthorized", "Camera media not permitted")
        return
    engine = hass.data[DOMAIN]["media"]
    try:
        if msg["action"] == "list":
            result = await hass.async_add_executor_job(engine.list_files, None)
            permitted = [item for item in result["items"] if allowed_file(item["file"])]
            result = {"items": permitted[:500], "bytes": sum(item["size"] for item in permitted)}
        elif msg["action"] == "thumbnail":
            result = await engine.thumbnail(msg["file"], msg["kind"])
        elif msg["action"] == "clip":
            result = await engine.save_clip(msg["kind"], msg["file"], msg["start"], msg["end"])
        elif msg["action"] in ("lock", "unlock"):
            result = await hass.async_add_executor_job(engine.set_locked, msg["kind"], msg["file"], msg["action"] == "lock")
        elif msg["action"] == "rename":
            result = await hass.async_add_executor_job(engine.rename_label, msg["kind"], msg["file"], msg["label"])
        elif msg["action"] == "delete":
            await hass.async_add_executor_job(engine.delete_file, msg["kind"], msg["file"])
            result = {}
        else:
            await engine.verify_playback(msg["kind"], msg["file"])
            grants = hass.data[DOMAIN]["playback"]
            now = time.monotonic()
            for key, grant in list(grants.items()):
                if grant[0] < now:
                    del grants[key]
            while len(grants) >= 256:
                del grants[next(iter(grants))]
            token = secrets.token_urlsafe(32)
            grants[token] = (now + 3600, msg["kind"], msg["file"])
            result = {"url": "/api/tiny_liveboard/playback/" + token}
        connection.send_result(msg["id"], result)
    except MediaError as err:
        connection.send_error(msg["id"], "media_failed", str(err))
    except Exception:
        connection.send_error(msg["id"], "media_failed", "Mediefilen kunne ikke åbnes eller ændres.")

@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/motion_history", vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64))})
@active_response
async def motion_history(hass, connection, msg):
    history = list(reversed(hass.data[DOMAIN]["motion"].history))
    cfg = request_config(hass, connection, msg)
    if cfg is None:
        return
    if not connection.user.is_admin:
        if connection.user.id not in [x.strip() for x in str(cfg.get("captureUsers","")).split(",")] or cfg.get("captureAllowGallery") != "yes":
            connection.send_error(msg["id"], "unauthorized", "Motion history not permitted")
            return
        cameras = {cfg.get("camera"+str(slot)) or "camera.tiny_liveboard_direct_"+str(slot) for slot in (0,1) if cfg.get("capture"+str(slot)) == "yes" and not configured_stream(cfg, slot) and camera_readable(connection.user, cfg.get("camera"+str(slot)))}
        history = [item for item in history if item.get("camera") in cameras]
    connection.send_result(msg["id"], history)


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/dmi_observations"})
@websocket_api.async_response
async def dmi_observations(hass, connection, msg):
    data = hass.data.get(DOMAIN)
    if not data:
        connection.send_error(msg["id"], "not_loaded", "Tiny LiveBoard is not loaded")
        return
    result = await data["dmi"].observations(hass.config.latitude, hass.config.longitude)
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/dmi_hourly_forecast",
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
})
@active_response
async def dmi_hourly_forecast(hass, connection, msg):
    if request_config(hass, connection, msg) is None:
        return
    rows = await hass.data[DOMAIN]["dmi"].hourly_forecast(hass.config.latitude, hass.config.longitude)
    connection.send_result(msg["id"], {"rows": rows, "source": "DMI", "temperature_unit": "°C"})


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/radar_frames",
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
})
@active_response
async def radar_frames(hass, connection, msg):
    if request_config(hass, connection, msg) is None:
        return
    frames = await hass.data[DOMAIN]["radar"].frames()
    connection.send_result(msg["id"], {"frames": frames, "source": "DMI"})


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/radar_image",
    vol.Required("scan"): vol.Match(SCAN_ID.pattern + "$"),
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
})
@active_response
async def radar_image(hass, connection, msg):
    import base64

    if request_config(hass, connection, msg) is None:
        return
    try:
        png, metadata = await hass.data[DOMAIN]["radar"].image(msg["scan"])
        projection = await hass.async_add_executor_job(
            project_home, metadata, hass.config.latitude, hass.config.longitude
        )
        encoded = await hass.async_add_executor_job(base64.b64encode, png)
    except Exception as err:
        _LOGGER.debug("Radar image unavailable: %s", type(err).__name__)
        connection.send_error(msg["id"], "radar_unavailable", "DMI-radarbilledet er utilgængeligt.")
        return
    connection.send_result(msg["id"], {
        "id": msg["scan"], "png": encoded.decode("ascii"),
        "metadata": {**metadata, **projection},
    })


@websocket_api.websocket_command({
    vol.Required("type"): "tiny_liveboard/radar_lightning",
    vol.Required("scan"): vol.Match(SCAN_ID.pattern + "$"),
    vol.Optional("profile", default=""): vol.All(str, vol.Length(max=64)),
})
@active_response
async def radar_lightning(hass, connection, msg):
    if request_config(hass, connection, msg) is None:
        return
    try:
        result = await hass.data[DOMAIN]["lightning"].observations()
        _, metadata = await hass.data[DOMAIN]["radar"].image(msg["scan"])
        projection = await hass.async_add_executor_job(project_home, metadata, hass.config.latitude, hass.config.longitude)
        points = await hass.async_add_executor_job(project_lightning, {**metadata, **projection}, result["observations"])
        result = {**result, "observations": points}
    except Exception:
        connection.send_error(msg["id"], "lightning_unavailable", "DMI-lyndata er utilgængelige.")
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): "tiny_liveboard/system_status"})
@websocket_api.require_admin
@active_response
async def system_status(hass, connection, msg):
    """Expose operational counts without credentials or camera URLs."""
    data = hass.data[DOMAIN]
    cfg = data["config"]
    connection.send_result(msg["id"], {
        "schema": cfg.get("_layout_schema", 2),
        "revision": cfg.get("_revision", 0),
        "profiles": len(cfg.get("profiles", {})),
        "screens": len(cfg.get("screens", {})),
        "widgets": len(cfg.get("widgets", [])),
        "playback_grants": sum(grant[0] >= time.monotonic() for grant in data["playback"].values()),
        "closing": bool(data.get("closing")),
    })
