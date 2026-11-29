"""Migrate saved layouts to Home Assistant cards."""
import re

_WEATHER_ENTITY = re.compile(r"weather\.[a-z0-9_]+")
_LAYOUT_GROUPS = ("layout", "visibility", "layers", "elementSettings")


def _weather_card(entity, view):
    if isinstance(entity, str) and _WEATHER_ENTITY.fullmatch(entity):
        return {
            "type": "weather-forecast",
            "entity": entity,
            "forecast_type": "hourly" if view == "hourly" else "daily",
            "show_forecast": view != "current",
        }
    return {"type": "markdown", "content": "Vælg et vejrkort fra Home Assistant i Studio."}


def migrate_dashboard(values, inherited=None):
    """Convert weather slots without changing unrelated profile overrides."""
    result = dict(values)
    effective = {**(inherited or {}), **values}
    groups = {key: value if isinstance(value := effective.get(key), dict) else {}
              for key in _LAYOUT_GROUPS}
    rows = effective.get("widgets", [])
    if not isinstance(rows, list):
        rows = []
    weather = effective.get("weather")
    legacy = ("weather" in effective or any("weather" in group for group in groups.values())
              or any(isinstance(row, dict) and row.get("kind") == "weather" for row in rows))
    if legacy:
        widgets = []
        for row in rows:
            if isinstance(row, dict) and row.get("kind") == "weather":
                row = dict(row, kind="lovelace", card=_weather_card(row.get("entity") or weather, row.get("weatherView")))
                for key in ("entity", "weatherView", "weatherUnits"):
                    row.pop(key, None)
            widgets.append(row)
        if isinstance(weather, str) and _WEATHER_ENTITY.fullmatch(weather):
            visible = groups["visibility"]
            default_box = ({"x": 1, "y": 1, "w": 98, "h": 98}
                           if all(visible.get(key) is False for key in ("c0", "c1"))
                           else {"x": 50, "y": 1, "w": 49, "h": 98})
            box = groups["layout"].get("weather")
            if not isinstance(box, dict):
                box = default_box
                if not groups["layout"]:
                    stacked = visible.get("c0") is not False and visible.get("c1") is not False
                    height = 48 if stacked else 98
                    result["layout"] = {
                        "c0": {"x": 1, "y": 1, "w": 47, "h": height},
                        "c1": {"x": 1, "y": 51 if stacked else 1, "w": 47, "h": height},
                    }
            opts = groups["elementSettings"].get("weather")
            opts = opts if isinstance(opts, dict) else {}
            layer = groups["layers"].get("weather", 0)
            widget = {
                **opts, **box,
                "kind": "lovelace", "card": _weather_card(weather, "overview"),
                "title": opts.get("title") or "Vejr",
                "z": layer if isinstance(layer, int) else 0,
                "hidden": opts.get("hidden", False) or visible.get("weather") is False,
                "fullscreen": opts.get("fullscreen", effective.get("weatherFullscreen") != "no"),
            }
            # The former main weather panel came before user widgets at the same layer.
            widgets.insert(0, widget)
        result["widgets"] = widgets

    for key in _LAYOUT_GROUPS:
        if key in result and isinstance(result[key], dict):
            result[key] = {slot: value for slot, value in result[key].items() if slot != "weather"}
    for key in list(result):
        if key.startswith("weather") or key in (
            "dmiFeed", "externalWeather", "windEntity", "alertEntity", "pollenEntity",
            "externalRadar", "radarEntity", "scaleWeather", "scaleTemperature",
            "scaleweather", "scaletemperature",
        ):
            del result[key]
    for name in ("Board", "Ticker", "Reader", "Capture"):
        canonical = "scale" + name
        legacy_key = canonical.lower()
        if legacy_key in result:
            result.setdefault(canonical, result.pop(legacy_key))
    return result


def migrate_config(config):
    """Normalize the base and the effective configuration of each saved profile."""
    result = migrate_dashboard(config)
    profiles = config.get("profiles")
    if isinstance(profiles, dict):
        result["profiles"] = {
            name: migrate_dashboard(
                profile, config if profile.keys() & {*_LAYOUT_GROUPS, "widgets", "weather", "weatherFullscreen"} else None
            ) if isinstance(profile, dict) else profile
            for name, profile in profiles.items()
        }
    library = config.get("themeLibrary")
    if isinstance(library, dict):
        result["themeLibrary"] = {
            name: migrate_dashboard(theme) if isinstance(theme, dict) else theme
            for name, theme in library.items()
        }
    return result


def migrate_device_patch(patch, legacy_profile):
    """Keep screen-specific overrides and convert the old built-in slot once."""
    old_slot = any(isinstance(patch.get(key), dict) and "weather" in patch[key] for key in _LAYOUT_GROUPS)
    rows = patch.get("widgets")
    old_widget = isinstance(rows, list) and any(
        isinstance(row, dict) and row.get("kind") == "weather" for row in rows
    )
    return migrate_dashboard(patch, legacy_profile if old_slot or old_widget else None)
