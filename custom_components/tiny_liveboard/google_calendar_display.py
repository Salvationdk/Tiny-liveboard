"""Opt-in policy and minimal Google Calendar data for an authorized LiveBoard.

Pure helpers. The caller must derive both the live screen session and Google
link from server-side state, and recheck them after any external await.
"""
from dataclasses import dataclass
from datetime import date, datetime
import re

_STABLE_ID = re.compile(r"[0-9a-f]{32}\Z")
_MAX_ITEMS = 20


@dataclass(frozen=True)
class CalendarDisplayGrant:
    """Private, explicitly saved grant; never serialize with layouts."""
    enabled: bool
    owner: str
    google_subject: str
    board_id: str
    device_id: str


@dataclass(frozen=True)
class CalendarDisplaySession:
    """Current authorization from the live HA session, never client claims."""
    user: str
    active_board_id: str
    device_id: str
    registered_user: str
    current_watcher: bool
    can_view_board: bool
    owner_active_admin: bool = False


@dataclass(frozen=True)
class CalendarLinkState:
    owner: str
    google_subject: str
    owner_active_admin: bool
    calendar_consent: bool


def calendar_display_allowed(grant, session, link):
    """Match one exact board/screen to its linked owner's active session."""
    if not (isinstance(grant, CalendarDisplayGrant)
            and isinstance(session, CalendarDisplaySession)
            and isinstance(link, CalendarLinkState)):
        return False
    return (
        grant.enabled is True and link.owner_active_admin is True
        and link.calendar_consent is True and session.current_watcher is True
        and session.can_view_board is True
        and isinstance(grant.board_id, str) and _STABLE_ID.fullmatch(grant.board_id) is not None
        and isinstance(grant.device_id, str) and _STABLE_ID.fullmatch(grant.device_id) is not None
        and session.active_board_id == grant.board_id and session.device_id == grant.device_id
        and bool(grant.owner) and grant.owner == session.user == session.registered_user == link.owner
        and bool(grant.google_subject) and grant.google_subject == link.google_subject
    )


def _busy_interval(item):
    if (not isinstance(item, dict) or item.get("status") != "confirmed"
            or item.get("transparency") not in (None, "opaque")):
        return None
    start, end = item.get("start"), item.get("end")
    if not isinstance(start, dict) or not isinstance(end, dict):
        return None
    both_day = "date" in start and "date" in end and "dateTime" not in start and "dateTime" not in end
    both_timed = "dateTime" in start and "dateTime" in end and "date" not in start and "date" not in end
    key = "date" if both_day else "dateTime" if both_timed else None
    if key is None:
        return None
    a, b = start[key], end[key]
    if not all(isinstance(value, str) and 10 <= len(value) <= 64 for value in (a, b)):
        return None
    try:
        if both_day:
            if len(a) != 10 or len(b) != 10:
                return None
            first, last = date.fromisoformat(a), date.fromisoformat(b)
        else:
            first, last = datetime.fromisoformat(a.replace("Z", "+00:00")), datetime.fromisoformat(b.replace("Z", "+00:00"))
            if first.utcoffset() is None or last.utcoffset() is None:
                return None
        if first >= last:
            return None
    except (ValueError, OverflowError):
        return None
    return {"start": first.isoformat(), "end": last.isoformat(), "all_day": both_day}


def calendar_busy_blocks(grant, session, link, events):
    """Release at most 20 intervals, never titles, descriptions or source IDs."""
    if not calendar_display_allowed(grant, session, link) or not isinstance(events, list):
        return []
    result = []
    for item in events[:100]:
        block = _busy_interval(item)
        if block is not None:
            result.append(block)
            if len(result) == _MAX_ITEMS:
                break
    return result


async def read_calendar_display(link_service, owner, screen_session, *, revalidate=None):
    """Server-only entry point; screen_session must inspect the current HA session.

    Its result must be sent only to that same authorized screen. An empty
    result means free only when its status is complete. A route must provide
    revalidate to check live user rights between provider calls.
    """
    def context(owner, subject, board_id, device_id):
        # The link service supplies only a confirmed, current row with consent.
        grant = CalendarDisplayGrant(True, owner, subject, board_id, device_id)
        session = screen_session()
        active = isinstance(session, CalendarDisplaySession) and session.owner_active_admin is True
        scope = CalendarLinkState(owner, subject, active, True)
        return grant, session, scope

    def authorize(owner, subject, board_id, device_id):
        return calendar_display_allowed(*context(owner, subject, board_id, device_id))

    def project(owner, subject, board_id, device_id, items):
        return calendar_busy_blocks(*context(owner, subject, board_id, device_id), items)

    return await link_service.calendar_display_window(
        owner, authorize=authorize, project=project, revalidate=revalidate,
    )
