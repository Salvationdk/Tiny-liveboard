"""Stable identities for saved layouts while legacy names remain valid."""
import re
from uuid import uuid4

_ID = re.compile(r"[0-9a-f]{32}")
KEY = "_liveboard_ids"


def bind_liveboard_ids(config, known=None):
    """Preserve server-issued IDs for existing profiles; never alter their data."""
    profiles = config.get("profiles")
    if not isinstance(profiles, dict):
        return {**config, KEY: {}}
    known = known if isinstance(known, dict) else {}
    ids = {}
    used = set()
    for name in profiles:
        value = known.get(name)
        if isinstance(value, str) and _ID.fullmatch(value) and value not in used:
            ids[name] = value
            used.add(value)
    for name in profiles:
        if name not in ids:
            value = uuid4().hex
            while value in used:
                value = uuid4().hex
            ids[name] = value
            used.add(value)
    return {**config, KEY: ids}

ASSIGNMENTS = "_liveboard_assignments"


def board_assignments(config):
    """Return only well-formed assignments to boards that still exist."""
    rows = config.get(ASSIGNMENTS)
    if not isinstance(rows, dict):
        return {}
    ids = set(config.get(KEY, {}).values())
    return {device: board for device, board in rows.items()
            if isinstance(device, str) and _ID.fullmatch(device)
            and isinstance(board, str) and board in ids}


def profile_for_board(config, board):
    """Resolve a current name; callers still enforce profile access."""
    return next((name for name, value in config.get(KEY, {}).items()
                 if value == board and name in config.get("profiles", {})), None)

TITLES = "_liveboard_titles"


def board_titles(config):
    """Keep only titles belonging to boards that still exist."""
    titles = config.get(TITLES)
    if not isinstance(titles, dict):
        return {}
    ids = set(config.get(KEY, {}).values())
    return {board: title for board, title in titles.items()
            if board in ids and isinstance(title, str) and 1 <= len(title) <= 64
            and title == title.strip() and title.isprintable()}


def rename_liveboard(config, board, name):
    """Change presentation, not any profile or remote lookup key."""
    profile = profile_for_board(config, board)
    if profile is None:
        raise LookupError("Unknown board")
    title = name.strip()
    if not 1 <= len(title) <= 64 or not title.isprintable():
        raise ValueError("Invalid title")
    titles = board_titles(config)
    if any(other != board and title.casefold() == titles.get(other, key).casefold()
           for key, other in config[KEY].items()):
        raise ValueError("Duplicate title")
    if title == titles.get(board, profile):
        return config
    if title == profile:
        titles.pop(board, None)
    else:
        titles[board] = title
    return {**config, TITLES: titles, "_revision": config.get("_revision", 0) + 1}
