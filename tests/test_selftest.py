import importlib.util
import json
from pathlib import Path
import sys
from types import SimpleNamespace

path = Path(__file__).parents[1] / "custom_components/tiny_liveboard/selftest.py"
spec = importlib.util.spec_from_file_location("tiny_liveboard_selftest_fixture", path)
checks = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = checks
spec.loader.exec_module(checks)


def test_wrong_target_socket_nonce_and_expired_ack_cannot_pass():
    clock = [100]
    s = checks.ScreenChecks(lambda: clock[0], lambda: 1700000000 + clock[0])
    c = object()
    w = SimpleNamespace(connection=c)
    pending, token = s.start("private-owner", "private-device", w, checks.UI_BUILD)
    assert pending["status"] == "pending"
    assert s.report("other-owner") is None
    assert s.start("private-owner", "private-device", w, checks.UI_BUILD)[1] is None
    for device, watch, conn, nonce in [
        ("other-device", w, c, token),
        ("private-device", SimpleNamespace(connection=c), c, token),
        ("private-device", w, object(), token),
        ("private-device", w, c, "0" * 32),
    ]:
        s.ack(device, watch, conn, nonce, checks.UI_BUILD)
    assert s.report("private-owner")["status"] == "pending"
    clock[0] += checks.TIMEOUT
    s.ack("private-device", w, c, token, checks.UI_BUILD)
    report = s.report("private-owner")
    assert report["status"] == "blocked" and report["reason"] == "no_fresh_ack"
    assert report["target_ui_build"] is None
    clock[0] += checks.RETENTION
    assert s.report("private-owner") is None


def test_new_report_is_redacted_and_does_not_depend_on_target_after_acknowledgment():
    s = checks.ScreenChecks()
    socket = SimpleNamespace(uri="https://private.example/camera")
    watch = SimpleNamespace(connection=socket)
    _, token = s.start("private-user", "private-device", watch, checks.UI_BUILD)
    s.ack("private-device", watch, socket, token, checks.UI_BUILD, 96, True)
    ready = s.report("private-user")
    watch.connection = None
    assert s.report("private-user") == ready
    assert ready["status"] == "passed" and ready["target_chromium_major"] == 96
    assert ready["backend_build"] != ready["phone_ui_build"]
    assert ready["target_ui_build"] == ready["phone_ui_build"]
    for forbidden in ("private-", "https:", token):
        assert forbidden not in json.dumps(ready)


def test_same_release_label_does_not_make_another_ui_build_pass():
    s = checks.ScreenChecks()
    c = object()
    w = SimpleNamespace(connection=c)
    _, token = s.start("a", "wall", w, checks.UI_BUILD)
    s.ack("wall", w, c, token, "tlb-ui-20261220-00")
    assert s.report("a")["reason"] == "different_build"
    _, token = s.start("a", "wall", w, checks.UI_BUILD)
    s.ack("wall", w, c, token, "https://private.example", 10000, "wv")
    result = s.report("a")
    assert result["reason"] == "missing_build" and result["target_ui_build"] is None
    assert result["target_chromium_major"] is None and result["target_webview"] is None


def test_offline_target_and_bounded_account_store():
    s = checks.ScreenChecks()
    for i in range(checks.MAX_REPORTS):
        report, token = s.start(str(i), "wall", None, checks.UI_BUILD, "target_offline")
        assert token is None and report["reason"] == "target_offline"
    assert s.start("additional", "wall", None, checks.UI_BUILD, "target_offline") == (None, None)


def test_guided_switch_is_fresh_per_account_connection_and_request():
    clock = [100]
    s = checks.ScreenChecks(lambda: clock[0], lambda: 1700000000 + clock[0])
    c = object()
    w = SimpleNamespace(connection=c)
    _, token = s.start("admin", "device", w, checks.UI_BUILD)
    s.ack("device", w, c, token, checks.UI_BUILD)
    row = lambda: next(x for x in s.report("admin")["checks"] if x["id"] == "remote_switch")
    request = SimpleNamespace(owner="admin", device="device", watch=w, deadline=115)
    s.observe_switch(request)
    s.guided("admin", w, "start")
    s.observe_switch(request, confirmed=True)
    assert row()["status"] == "pending"  # dispatch predates the opt-in
    s.observe_switch(SimpleNamespace(owner="other", device="device", watch=w, deadline=115))
    s.observe_switch(SimpleNamespace(owner="admin", device="device", watch=object(), deadline=115))
    s.observe_switch(request)
    s.observe_switch(SimpleNamespace(**vars(request)), confirmed=True)
    assert row()["status"] == "pending"
    s.observe_switch(request, confirmed=True)
    assert row()["status"] == "passed" and row()["reason"] == "switch_confirmed"
    s.guided("admin", w, "start")
    s.observe_switch(request)
    clock[0] = 116
    assert row()["status"] == "failed"
    s.guided("admin", w, "start")
    s.guided("admin", w, "cancel")
    assert row()["status"] == "not_tested"
    s.guided("admin", object(), "start")
    assert row()["reason"] == "connection_required"


def test_manual_results_do_not_overwrite_measured_checks_and_camera_race_is_ignored():
    s = checks.ScreenChecks()
    s.start("a", "device", None, checks.UI_BUILD, "target_offline")
    original = s.runs["a"]
    report = s.manual("a", "target_connection", "passed")
    assert report["status"] == "blocked"
    report = s.manual("a", "display", "failed")
    assert next(row for row in report["checks"] if row["id"] == "display")["reason"] == "user_observation"
    assert s.manual("b", "display", "passed") is None
    s.start("a", "new", None, checks.UI_BUILD, "target_offline")
    report = s.camera("a", original, ("passed", "measured_coverage", []))
    assert next(r for r in report["checks"] if r["id"] == "camera_archive")["status"] == "not_tested"
    assert next(r for r in report["checks"] if r["id"] == "display")["status"] == "manual_required"
