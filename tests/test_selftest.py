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
