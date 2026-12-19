"""Calendar display model uses no HA runtime, credentials or network."""
from dataclasses import replace
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

import pytest

_source = Path(__file__).parents[1] / "custom_components/tiny_liveboard/google_calendar_display.py"
_spec = spec_from_file_location("tiny_google_calendar_display", _source)
model = module_from_spec(_spec)
_spec.loader.exec_module(model)
board, device = "a" * 32, "b" * 32
grant = model.CalendarDisplayGrant(True, "owner", "subject", board, device)
screen = model.CalendarDisplaySession("owner", board, device, "owner", True, True)
link = model.CalendarLinkState("owner", "subject", True, True)

event = {"status": "confirmed", "summary": "Private title", "description": "Private notes",
         "location": "Private address", "id": "Private source ID",
         "start": {"dateTime": "2027-01-03T08:30:00Z"},
         "end": {"dateTime": "2027-01-03T10:00:00+01:00"}}


def test_only_time_windows_are_projected():
    assert model.calendar_busy_blocks(grant, screen, link, [event]) == [
        {"start": "2027-01-03T08:30:00+00:00", "end": "2027-01-03T10:00:00+01:00",
         "all_day": False}]


@pytest.mark.parametrize(("which", "changes"), [
    (0, {"enabled": False}), (0, {"enabled": 1}),
    (1, {"device_id": "c" * 32}), (1, {"active_board_id": "c" * 32}),
    (1, {"user": "other"}), (1, {"registered_user": "other"}),
    (1, {"current_watcher": False}), (1, {"can_view_board": False}),
    (2, {"owner_active_admin": False}), (2, {"calendar_consent": False}),
    (2, {"google_subject": "replacement"}), (2, {"owner": "other"}),
])
def test_hidden_when_any_current_permission_or_binding_changes(which, changes):
    args = [grant, screen, link]
    args[which] = replace(args[which], **changes)
    assert model.calendar_busy_blocks(*args, [event]) == []


@pytest.mark.parametrize("changes", [
    {"status": "cancelled"}, {"status": "tentative"}, {"transparency": "transparent"},
    {"start": {"dateTime": "2027-01-03T08:30:00"}}, {"end": {"date": "2027-01-04"}},
    {"end": {"dateTime": "2027-01-03T09:00:00+01:00"}}, {"start": {"dateTime": "invalid"}},
])
def test_non_busy_or_invalid_intervals_do_not_appear(changes):
    assert model.calendar_busy_blocks(grant, screen, link, [{**event, **changes}]) == []


def test_all_day_end_is_exclusive_and_output_bounded():
    day = {"status": "confirmed", "start": {"date": "2027-01-04"}, "end": {"date": "2027-01-05"}}
    blocks = model.calendar_busy_blocks(grant, screen, link, [day] * 22)
    assert len(blocks) == 20
    assert blocks[0] == {"start": "2027-01-04", "end": "2027-01-05", "all_day": True}
    assert model.calendar_busy_blocks(None, screen, link, [day]) == []
