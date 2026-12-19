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
