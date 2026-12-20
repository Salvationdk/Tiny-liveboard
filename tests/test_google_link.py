"""Google linking contract; no real consent or outbound requests."""
import asyncio
import base64
import hashlib
from pathlib import Path
import runpy
from urllib.parse import parse_qs, urlsplit

import pytest

module = runpy.run_path(str(Path(__file__).resolve().parents[1] /
                            "custom_components/tiny_liveboard/google_link.py"))
GoogleLink = module["GoogleLink"]
LinkError = module["GoogleLinkError"]
callback = "https://ha.example.org" + module["CALLBACK_PATH"]


class Store:
    state = None

    async def async_load(self):
        return self.state

    async def async_save(self, state):
        self.state = state


class Response:
    def __init__(self, value=None, status=200):
        self.value, self.status = value, status

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        pass

    async def json(self):
        return self.value


class Provider:
    def __init__(self):
        self.requests = []
        self.scopes = module["SCOPE"]
        self.revoke_status = 200

    def request(self, method, url, **kwargs):
        self.requests.append((method, url, kwargs))
        assert kwargs["allow_redirects"] is False
        if url == module["TOKEN_URL"]:
            assert method == "POST"
            return Response({"access_token": "temporary", "refresh_token": "private-token",
                             "scope": self.scopes, "token_type": "Bearer"})
        if url == module["USERINFO_URL"]:
            assert method == "GET" and kwargs["headers"]["Authorization"] == "Bearer temporary"
            return Response({"email": "owner@example.test", "email_verified": True, "sub": "123"})
        if url == module["REVOKE_URL"]:
            assert method == "POST" and kwargs["data"] == {"token": "private-token"}
            return Response(status=self.revoke_status)
        raise AssertionError("Unexpected provider")

async def admin(owner):
    return owner == "admin"


def test_full_authorize_confirm_disconnect_and_redaction():
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        assert not service.status("admin")["configured"]
        await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback)
        start = urlsplit(await service.begin("admin"))
        q = parse_qs(start.query)
        assert start.netloc == "accounts.google.com" and q["scope"] == ["openid email"]
        assert q["redirect_uri"] == [callback] and q["code_challenge_method"] == ["S256"]
        assert "client-secret" not in start.geturl()
        assert await service.complete(q["state"][0], "google-code", "", admin)
        sent = provider.requests[0][2]["data"]
        digest = hashlib.sha256(sent["code_verifier"].encode()).digest()
        assert base64.urlsafe_b64encode(digest).rstrip(b"=").decode() == q["code_challenge"][0]
        assert not await service.complete(q["state"][0], "google-code", "", admin)
        assert "private-token" not in str(store.state)
        assert service.status("admin")["confirm_email"] == "owner@example.test"
        assert not service.status("another-admin")["pending"]
        with pytest.raises(LinkError):
            await service.confirm("another-admin")
        await service.confirm("admin")
        assert "private-token" in str(store.state)
        assert service.status("admin")["email"] == "owner@example.test"
        assert not any(word in str(service.status("admin")) for word in ("private-token", "client-secret"))
        instance = GoogleLink(store, provider)
        await instance.load()
        assert instance.status("admin")["linked"]
        with pytest.raises(LinkError):
            await instance.configure("admin", "example.apps.googleusercontent.com", "other-secret", callback)
        provider.revoke_status = 503
        assert await instance.disconnect("admin") is False
        assert not instance.status("admin")["linked"]
        assert "private-token" not in str(store.state)
    asyncio.run(run())


def test_failed_expired_and_overbroad_flows_do_not_link():
    async def run():
        clock = [0]
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider, lambda: clock[0])
        with pytest.raises(LinkError):
            await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback.replace("https:", "http:"))
        await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback)
        state = lambda url: parse_qs(urlsplit(url).query)["state"][0]
        s = state(await service.begin("admin"))
        clock[0] = 601
        assert not await service.complete(s, "stale", "", admin)
        s = state(await service.begin("admin"))
        assert not await service.complete(s, "", "access_denied", admin)
        s = state(await service.begin("admin"))
        await service.cancel("admin")
        assert not await service.complete(s, "cancelled", "", admin)
        s = state(await service.begin("someone-else")) if service.status("someone-else")["configured"] else ""
        assert not s and not provider.requests
        s = state(await service.begin("admin"))
        provider.scopes += " https://mail.google.com/"
        assert not await service.complete(s, "broad", "", admin)
        assert len(provider.requests) == 1
        assert not service.status("admin")["pending"]
        assert not service.status("admin")["linked"]
    asyncio.run(run())


def test_callback_text_does_not_disclose_identifiers():
    response = module["callback_response"](True)
    assert response.status == 200 and response.headers["Cache-Control"] == "no-store"
    assert response.headers["Referrer-Policy"] == "no-referrer"
    assert "Studio" in response.text


def test_ha_admin_gate_and_optional_panel_loading_are_wired():
    import ast
    root = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard"
    module_ast = ast.parse((root / "__init__.py").read_text())
    command = next(node for node in module_ast.body if getattr(node, "name", "") == "google_link_command")
    assert any(ast.unparse(d) == "websocket_api.require_admin" for d in command.decorator_list)
    source = (root / "__init__.py").read_text()
    assert "hass.http.register_view(GoogleLinkCallback(hass))" in source
    assert "websocket_api.async_register_command(hass, google_link_command)" in source
    assert "Tiny LiveBoard Google account storage unavailable" in source
    display = (root / "frontend/display.js").read_text()
    assert 'await import("./google-link.js?v=' in display
    assert 'import {googleAccountPanel}' not in display


def test_calendar_read_is_explicit_owner_scoped_and_preview_is_minimal():
    class CalendarProvider(Provider):
        subject = "123"

        def request(self, method, url, **kwargs):
            if url == module["USERINFO_URL"]:
                return Response({"email": "owner@example.test", "email_verified": True, "sub": self.subject})
            if url == module["CALENDAR_URL"]:
                self.requests.append((method, url, kwargs))
                assert method == "GET" and kwargs["allow_redirects"] is False
                assert kwargs["headers"] == {"Authorization": "Bearer temporary"}
                assert kwargs["params"]["maxResults"] == "20"
                assert kwargs["params"]["singleEvents"] == "true"
                return Response({"nextPageToken": "not-returned", "items": [
                    {"start": {"date": "2026-12-20"}, "summary": "Aftale", "location": "not-returned"},
                    {"status": "cancelled", "start": {"date": "2026-12-20"}},
                    {"start": "malformed"},
                ]})
            return super().request(method, url, **kwargs)

    async def run():
        store, provider = Store(), CalendarProvider()
        service = GoogleLink(store, provider)
        await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback)
        state = lambda url: parse_qs(urlsplit(url).query)["state"][0]
        s = state(await service.begin("admin"))
        assert await service.complete(s, "login", "", admin)
        await service.confirm("admin")
        assert not service.status("admin")["calendar_linked"]
        with pytest.raises(LinkError):
            await service.calendar_preview("admin")
        q = parse_qs(urlsplit(await service.begin("admin", calendar=True)).query)
        assert module["CALENDAR_SCOPE"] in q["scope"][0].split()
        # The provider is allowed to grant identity only; no durable calendar access then.
        assert not await service.complete(q["state"][0], "no-calendar", "", admin)
        provider.scopes += " " + module["CALENDAR_SCOPE"]
        provider.subject = "different-google-account"
        assert not await service.complete(state(await service.begin("admin", calendar=True)), "wrong", "", admin)
        provider.subject = "123"
        assert await service.complete(state(await service.begin("admin", calendar=True)), "calendar", "", admin)
        with pytest.raises(LinkError):
            await service.calendar_preview("admin")
        await service.confirm("admin")
        with pytest.raises(LinkError):
            await service.calendar_preview("other-admin")
        actual = await service.calendar_preview("admin")
        assert actual == {"items": [{"when": "2026-12-20", "title": "Aftale"}], "more": True}
        assert provider.requests[-2][2]["data"]["grant_type"] == "refresh_token"
        assert "Aftale" not in repr(store.state)
        assert await service.disconnect("admin")
        with pytest.raises(LinkError):
            await service.calendar_preview("admin")
    asyncio.run(run())


def test_calendar_reconnect_preserves_account_and_rejects_other_identity():
    class RenewalProvider(Provider):
        subject = "123"
        refresh_error = None
        issued_refresh = "initial-grant"

        def request(self, method, url, **kwargs):
            if url == module["TOKEN_URL"]:
                if kwargs["data"]["grant_type"] == "refresh_token":
                    assert kwargs["data"]["refresh_token"] == self.issued_refresh
                    if self.refresh_error:
                        return Response({"error": "invalid_grant", "error_description": "private provider detail"},
                                        status=self.refresh_error)
                return Response({"access_token": "temporary", "refresh_token": self.issued_refresh,
                                 "scope": self.scopes, "token_type": "Bearer"})
            if url == module["USERINFO_URL"]:
                return Response({"email": "owner@example.test", "email_verified": True, "sub": self.subject})
            if url == module["CALENDAR_URL"]:
                return Response({"items": []})
            raise AssertionError("Unexpected provider")

    async def run():
        store, provider = Store(), RenewalProvider()
        provider.scopes += " " + module["CALENDAR_SCOPE"]
        service = GoogleLink(store, provider)
        await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback)

        async def consent():
            url = await service.begin("admin", calendar=True)
            return await service.complete(parse_qs(urlsplit(url).query)["state"][0], "code", "", admin)

        assert await consent()
        await service.confirm("admin")
        saved = store.state
        provider.refresh_error = 400
        with pytest.raises(module["GoogleCalendarReconnectError"]) as err:
            await service.calendar_preview("admin")
        assert "private provider detail" not in str(err.value)
        assert store.state is saved and service.status("admin")["calendar_linked"]
        provider.refresh_error = 503
        with pytest.raises(LinkError) as err:
            await service.calendar_preview("admin")
        assert not isinstance(err.value, module["GoogleCalendarReconnectError"])
        assert store.state is saved
        provider.subject = "different-google-account"
        assert not await consent()
        assert store.state is saved
        provider.subject, provider.issued_refresh = "123", "new-grant"
        assert await consent()
        assert await service.cancel("admin") is False
        assert store.state is saved
        assert await consent()
        assert store.state is saved
        await service.confirm("admin")
        provider.refresh_error = None
        assert await service.calendar_preview("admin") == {"items": [], "more": False}
        assert store.state["owners"]["admin"]["account"]["revocation_token"] == "new-grant"
        assert "new-grant" not in str(service.status("admin"))
        assert not service.status("other-admin")["linked"]

    asyncio.run(run())


DISPLAY_BOARD, DISPLAY_DEVICE = "a" * 32, "b" * 32


def display_allowed(owner, board, device):
    return (owner, board, device) == ("admin", DISPLAY_BOARD, DISPLAY_DEVICE)


async def linked_for_display(service, provider):
    await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback)
    start = await service.begin("admin", calendar=True)
    provider.scopes = module["SCOPE"] + " " + module["CALENDAR_SCOPE"]
    assert await service.complete(parse_qs(urlsplit(start).query)["state"][0], "code", "", admin)
    await service.confirm("admin")


def test_display_grant_stays_in_private_store_and_can_be_removed():
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        assert service.calendar_display_settings("admin") == {"enabled": False, "revision": 0}
        await linked_for_display(service, provider)
        saved = await service.set_calendar_display(
            "admin", expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
            device_id=DISPLAY_DEVICE, can_use_target=display_allowed,
        )
        assert saved == {"enabled": True, "revision": 1, "board_id": DISPLAY_BOARD,
                         "device_id": DISPLAY_DEVICE}
        assert "display_grant" not in service.status("admin")
        assert "123" not in repr(saved) and "private-token" not in repr(saved)
        assert service.calendar_display_settings("other") == {"enabled": False, "revision": 0}
        restored = GoogleLink(store, provider)
        await restored.load()
        assert restored.calendar_display_settings("admin") == saved
        disabled = await restored.set_calendar_display(
            "admin", expected_revision=1, enabled=False, can_use_target=display_allowed,
        )
        assert disabled == {"enabled": False, "revision": 2}
        assert "display_grant" not in store.state["owners"]["admin"]
    asyncio.run(run())


def test_display_grant_rejects_stale_draft_and_unauthorized_target():
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await linked_for_display(service, provider)
        before = store.state
        for kwargs in ({"expected_revision": 9}, {"expected_revision": False},
                       {"board_id": "wrong"}, {"device_id": "c" * 32},
                       {"can_use_target": lambda *_: 1}):
            args = dict(expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
                        device_id=DISPLAY_DEVICE, can_use_target=display_allowed)
            with pytest.raises(LinkError):
                await service.set_calendar_display("admin", **(args | kwargs))
            assert store.state is before
    asyncio.run(run())


def test_disconnect_erases_grant_and_old_revision_cannot_reenable_same_account():
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await linked_for_display(service, provider)
        await service.set_calendar_display(
            "admin", expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
            device_id=DISPLAY_DEVICE, can_use_target=display_allowed,
        )
        await service.disconnect("admin")
        assert service.calendar_display_settings("admin") == {"enabled": False, "revision": 2}
        await linked_for_display(service, provider)
        with pytest.raises(LinkError):
            await service.set_calendar_display(
                "admin", expected_revision=1, enabled=True, board_id=DISPLAY_BOARD,
                device_id=DISPLAY_DEVICE, can_use_target=display_allowed,
            )
        assert service.calendar_display_settings("admin") == {"enabled": False, "revision": 3}
    asyncio.run(run())


def test_display_requires_current_calendar_permission_and_does_not_save_on_write_failure():
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await service.configure("admin", "example.apps.googleusercontent.com", "client-secret", callback)
        args = dict(expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
                    device_id=DISPLAY_DEVICE, can_use_target=display_allowed)
        with pytest.raises(LinkError, match="Google Kalender"):
            await service.set_calendar_display("admin", **args)
        await linked_for_display(service, provider)
        before = store.state
        async def fail(_):
            raise OSError("private path")
        store.async_save = fail
        with pytest.raises(LinkError, match="ikke gemmes"):
            await service.set_calendar_display("admin", **args)
        assert store.state is before
        assert service.calendar_display_settings("admin") == {"enabled": False, "revision": 0}
    asyncio.run(run())


@pytest.mark.parametrize(("active", "admin_user", "device_owner", "permitted"), [
    (True, True, "admin", True),
    (False, True, "admin", False),
    (True, False, "admin", False),
    (True, True, "another-owner", False),
])
def test_display_websocket_uses_live_admin_and_registered_owner(active, admin_user, device_owner, permitted):
    import ast
    from types import SimpleNamespace
    source = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/__init__.py"
    command = next(node for node in ast.parse(source.read_text()).body
                   if getattr(node, "name", "") == "google_calendar_display_command")
    namespace = {"DOMAIN": "tiny_liveboard", "LIVEBOARD_IDS": "_liveboard_ids",
                 "GoogleLinkError": LinkError, "allowed_profile": lambda config, user, name: name == "Day"}
    notify = next(node for node in ast.parse(source.read_text()).body
                  if getattr(node, "name", "") == "notify_google_calendar_screen")
    exec(compile(ast.Module(body=[command, notify], type_ignores=[]), str(source), "exec"), namespace)
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await linked_for_display(service, provider)
        responses, errors = [], []
        async def auth(owner):
            assert owner == "admin"
            return SimpleNamespace(is_active=active, is_admin=admin_user)
        hass = SimpleNamespace(auth=SimpleNamespace(async_get_user=auth), data={"tiny_liveboard": {
            "config": {"_liveboard_ids": {"Day": DISPLAY_BOARD}},
            "remote": SimpleNamespace(devices={DISPLAY_DEVICE: {"owner": device_owner}}, watchers={}),
            "save_lock": asyncio.Lock(),
        }})
        connection = SimpleNamespace(user=SimpleNamespace(id="admin"),
                                     send_result=lambda *args: responses.append(args),
                                     send_error=lambda *args: errors.append(args))
        await namespace["google_calendar_display_command"](hass, connection, service, {
            "id": 8, "action": "display_configure", "display_enabled": True, "display_revision": 0,
            "display_board": DISPLAY_BOARD, "display_device": DISPLAY_DEVICE,
        })
        assert bool(responses) is permitted
        assert bool(errors) is not permitted
        assert service.calendar_display_settings("admin")["enabled"] is permitted
    asyncio.run(run())


@pytest.mark.parametrize("interrupt", [None, "no-admin", "refresh", "read", "disable"])
def test_wall_busy_reader_excludes_private_data_and_rechecks_after_provider_wait(interrupt):
    from dataclasses import replace
    display = runpy.run_path(str(Path(__file__).resolve().parents[1] /
                                 "custom_components/tiny_liveboard/google_calendar_display.py"))
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await linked_for_display(service, provider)
        await service.set_calendar_display(
            "admin", expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
            device_id=DISPLAY_DEVICE, can_use_target=display_allowed,
        )
        session = display["CalendarDisplaySession"](
            "admin", DISPLAY_BOARD, DISPLAY_DEVICE, "admin", True, True, interrupt != "no-admin",
        )
        calls = []
        async def fake_json(method, url, **kwargs):
            nonlocal session
            calls.append(method)
            if method == "POST":
                assert kwargs["data"]["grant_type"] == "refresh_token"
                if interrupt == "refresh":
                    session = replace(session, current_watcher=False)
                return {"access_token": "temporary", "token_type": "Bearer", "scope": module["CALENDAR_SCOPE"]}
            assert url == module["CALENDAR_URL"]
            assert kwargs["params"]["fields"] == (
                "nextPageToken,items(status,transparency,start(date,dateTime),end(date,dateTime))"
            )
            if interrupt == "read":
                session = replace(session, device_id="c" * 32)
            if interrupt == "disable":
                await service.set_calendar_display(
                    "admin", expected_revision=1, enabled=False, can_use_target=display_allowed,
                )
            return {"items": [{"status": "confirmed", "summary": "Private title", "location": "Private",
                               "start": {"date": "2027-01-04"}, "end": {"date": "2027-01-05"}}]}
        service._json = fake_json
        result = await display["read_calendar_display"](service, "admin", lambda: session)
        if interrupt is None:
            assert calls == ["POST", "GET"]
            assert result == {"status": "complete",
                              "blocks": [{"start": "2027-01-04", "end": "2027-01-05", "all_day": True}]}
        else:
            assert result == {"status": "unavailable", "blocks": []}
            assert calls == ([] if interrupt == "no-admin" else ["POST"] if interrupt == "refresh" else ["POST", "GET"])
    asyncio.run(run())


@pytest.mark.parametrize("case, expected, page_count, count", [
    ("empty", "complete", 1, 0),
    ("empty-first", "complete", 2, 1),
    ("transparent-first", "complete", 2, 1),
    ("budget", "incomplete", 3, 0),
    ("loop", "incomplete", 2, 0),
    ("cap", "incomplete", 2, 20),
    ("failure", "unavailable", 2, 0),
    ("bad-token", "unavailable", 1, 0),
    ("revoked", "unavailable", 2, 0),
])
def test_wall_busy_reader_calendar_pages(case, expected, page_count, count):
    display = runpy.run_path(str(Path(__file__).resolve().parents[1] /
                                 "custom_components/tiny_liveboard/google_calendar_display.py"))
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await linked_for_display(service, provider)
        await service.set_calendar_display(
            "admin", expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
            device_id=DISPLAY_DEVICE, can_use_target=display_allowed,
        )
        session = display["CalendarDisplaySession"](
            "admin", DISPLAY_BOARD, DISPLAY_DEVICE, "admin", True, True, True,
        )
        pages = []
        busy = {"status": "confirmed", "summary": "Private",
                "start": {"date": "2027-01-04"}, "end": {"date": "2027-01-05"}}
        async def fake_json(method, url, **kwargs):
            if method == "POST":
                return {"access_token": "temporary", "token_type": "Bearer", "scope": module["CALENDAR_SCOPE"]}
            assert url == module["CALENDAR_URL"]
            params = kwargs["params"]
            if pages:
                assert params["timeMin"] == pages[0]["timeMin"]
                assert params["timeMax"] == pages[0]["timeMax"]
                assert params["pageToken"] == f"page-{len(pages)}"
            else:
                assert "pageToken" not in params
            pages.append(params)
            if case == "empty":
                return {"items": []}
            if case == "budget":
                return {"items": [], "nextPageToken": f"page-{len(pages)}"}
            if case == "loop":
                return {"items": [], "nextPageToken": "page-1"}
            if case == "bad-token":
                return {"nextPageToken": ["unexpected"]}
            if len(pages) == 1:
                return {"nextPageToken": "page-1", "items":
                        [busy] * 20 if case == "cap" else
                        [dict(busy, transparency="transparent")] * 20 if case == "transparent-first"
                        else [busy] if case in {"revoked", "failure"} else []}
            if case == "failure":
                raise LinkError("Provider failure")
            if case == "revoked":
                await service.set_calendar_display(
                    "admin", expected_revision=1, enabled=False, can_use_target=display_allowed,
                )
            return {"items": [busy]}
        service._json = fake_json
        result = await display["read_calendar_display"](service, "admin", lambda: session)
        assert len(pages) == page_count
        assert result == {"status": expected, "blocks": [
            {"start": "2027-01-04", "end": "2027-01-05", "all_day": True}
        ] * count}
    asyncio.run(run())


@pytest.mark.parametrize("case", [
    "ok", "other-socket", "other-owner", "inactive", "non-admin", "stale", "no-subscription",
    "wrong-board", "editing", "disabled", "demote-refresh", "demote-response", "replace-watcher",
    "switch-board", "disable-response", "reload", "concurrent",
])
def test_registered_screen_websocket_uses_current_scope_and_minimal_data(case):
    import ast
    import time
    from types import SimpleNamespace

    code = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard"
    display = runpy.run_path(str(code / "google_calendar_display.py"))
    source = code / "__init__.py"
    parsed = ast.parse(source.read_text())
    production = [node for node in parsed.body
                  if getattr(node, "name", "") in {"active_response", "google_calendar_screen"}]
    from functools import wraps
    namespace = dict(
        DOMAIN="tiny_liveboard", LIVEBOARD_IDS="_liveboard_ids",
        allowed_profile=lambda config, user, profile: profile in config["profiles"],
        time=time, asyncio=asyncio, wraps=wraps,
        vol=SimpleNamespace(Required=str, Match=lambda regex: regex),
        websocket_api=SimpleNamespace(
            websocket_command=lambda schema: lambda handler: handler,
            async_response=lambda handler: handler,
        ),
        CalendarDisplaySession=display["CalendarDisplaySession"],
        read_calendar_display=display["read_calendar_display"],
    )
    exec(compile(ast.Module(body=production, type_ignores=[]), str(source), "exec"), namespace)
    assert any(isinstance(node, ast.Call) and
               isinstance(node.func, ast.Attribute) and node.func.attr == "async_register_command" and
               any(isinstance(arg, ast.Name) and arg.id == "google_calendar_screen" for arg in node.args)
               for node in ast.walk(parsed))

    async def run():
        provider = Provider()
        service = GoogleLink(Store(), provider)
        await linked_for_display(service, provider)
        if case != "disabled":
            await service.set_calendar_display(
                "admin", expected_revision=0, enabled=True, board_id=DISPLAY_BOARD,
                device_id=DISPLAY_DEVICE, can_use_target=display_allowed,
            )
        user = SimpleNamespace(id="admin", is_active=case != "inactive", is_admin=case != "non-admin")
        results, calls = [], []
        started, release = asyncio.Event(), asyncio.Event()

        async def auth(owner):
            assert owner == "admin"
            return user

        connection = SimpleNamespace(user=SimpleNamespace(id="admin"),
                                     subscriptions={7: lambda: None},
                                     send_result=lambda *args: results.append(args))
        watch = SimpleNamespace(connection=connection, message_id=7, profile="Day", seen=time.monotonic())
        data = {"google_link": service,
                "remote": SimpleNamespace(watchers={DISPLAY_DEVICE: watch}, edits={},
                                          devices={DISPLAY_DEVICE: {"owner": "admin"}}),
                "config": {"_liveboard_ids": {"Day": DISPLAY_BOARD, "Night": "f" * 32},
                           "profiles": {"Day": {}, "Night": {}}}}
        hass = SimpleNamespace(auth=SimpleNamespace(async_get_user=auth), data={"tiny_liveboard": data})
        if case == "other-socket":
            watch.connection = object()
        if case == "other-owner":
            data["remote"].devices[DISPLAY_DEVICE]["owner"] = "elsewhere"
        if case == "wrong-board":
            watch.profile = "Night"
        if case == "stale":
            watch.seen -= 51
        if case == "editing":
            data["remote"].edits[DISPLAY_DEVICE] = object()
        if case == "no-subscription":
            connection.subscriptions.clear()

        async def fake_json(method, url, **kwargs):
            calls.append(method)
            if method == "POST":
                if case == "demote-refresh":
                    user.is_admin = False
                return {"access_token": "temporary", "token_type": "Bearer", "scope": module["CALENDAR_SCOPE"]}
            assert url == module["CALENDAR_URL"]
            if case == "demote-response":
                user.is_admin = False
            if case == "replace-watcher":
                data["remote"].watchers[DISPLAY_DEVICE] = SimpleNamespace(**vars(watch))
            if case == "switch-board":
                watch.profile = "Night"
            if case == "reload":
                hass.data["tiny_liveboard"] = {}
            if case == "disable-response":
                await service.set_calendar_display(
                    "admin", expected_revision=1, enabled=False, can_use_target=display_allowed,
                )
            if case == "concurrent":
                started.set()
                await release.wait()
            return {"items": [{"status": "confirmed", "summary": "Private event", "id": "secret-event-id",
                               "start": {"date": "2027-01-04"}, "end": {"date": "2027-01-05"}}]}

        service._json = fake_json
        handler = namespace["google_calendar_screen"]
        msg = {"id": 8, "device": DISPLAY_DEVICE}
        if case == "concurrent":
            pending = asyncio.create_task(handler(hass, connection, msg))
            await asyncio.wait_for(started.wait(), 1)
            await handler(hass, connection, {**msg, "id": 9})
            release.set()
            await pending
            await handler(hass, connection, {**msg, "id": 10})
            assert [(i, r["status"]) for i, r in results] == [
                (9, "throttled"), (8, "complete"), (10, "throttled"),
            ]
            assert calls == ["POST", "GET"]
        else:
            await handler(hass, connection, msg)
            good = {"status": "complete",
                    "blocks": [{"start": "2027-01-04", "end": "2027-01-05", "all_day": True}]}
            assert results == [(8, good if case == "ok" else {"status": "unavailable", "blocks": []})]
            before = {"other-socket", "other-owner", "inactive", "non-admin", "stale",
                      "no-subscription", "wrong-board", "disabled", "editing"}
            assert calls == ([] if case in before else ["POST"] if case == "demote-refresh" else ["POST", "GET"])

    asyncio.run(run())


def test_display_settings_lists_only_owned_devices_and_revokes_old_display():
    import ast
    from types import SimpleNamespace
    source = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/__init__.py"
    functions = [node for node in ast.parse(source.read_text()).body
                 if getattr(node, "name", "") in {"notify_google_calendar_screen", "google_calendar_display_command"}]
    namespace = {"DOMAIN": "tiny_liveboard", "LIVEBOARD_IDS": "_liveboard_ids", "GoogleLinkError": LinkError,
                 "allowed_profile": lambda config, user, name: name == "Day",
                 "board_titles": lambda config: {DISPLAY_BOARD: "Dagen"}}
    exec(compile(ast.Module(body=functions, type_ignores=[]), str(source), "exec"), namespace)

    async def run():
        provider = Provider()
        service = GoogleLink(Store(), provider)
        await linked_for_display(service, provider)
        user = SimpleNamespace(id="admin", is_active=True, is_admin=True)
        other = "e" * 32
        events, results = [], []
        async def auth(owner):
            assert owner == "admin"
            return user
        winner = SimpleNamespace(connection=SimpleNamespace(user=user, send_event=lambda *a: events.append(a)),
                                 message_id=42)
        hass = SimpleNamespace(auth=SimpleNamespace(async_get_user=auth), data={"tiny_liveboard": {
            "config": {"_liveboard_ids": {"Day": DISPLAY_BOARD, "Night": "f" * 32}},
            "remote": SimpleNamespace(devices={DISPLAY_DEVICE: {"owner": "admin", "name": "Køkken"},
                                               other: {"owner": "someone else", "name": "Privat"}},
                                      watchers={DISPLAY_DEVICE: winner}),
            "save_lock": asyncio.Lock(),
        }})
        connection = SimpleNamespace(user=user, send_result=lambda *args: results.append(args))
        handler = namespace["google_calendar_display_command"]
        await handler(hass, connection, service, {"id": 1, "action": "display_status"})
        assert results[-1] == (1, {"calendar_display": {"revision": 0, "enabled": False},
                                   "boards": [{"id": DISPLAY_BOARD, "name": "Dagen"}],
                                   "devices": [{"id": DISPLAY_DEVICE, "name": "Køkken"}],
                                   "calendar_linked": True})
        assert not events
        await handler(hass, connection, service, {"id": 2, "action": "display_configure",
                      "display_revision": 0, "display_enabled": True, "display_board": DISPLAY_BOARD,
                      "display_device": DISPLAY_DEVICE})
        await handler(hass, connection, service, {"id": 3, "action": "display_configure",
                      "display_revision": 1, "display_enabled": False})
        assert events == [(42, {"google_calendar_changed": True})] * 2
        assert results[-1] == (3, {"calendar_display": {"revision": 2, "enabled": False}})

    asyncio.run(run())


def test_separate_same_account_google_service_grants():
    async def run():
        store, provider = Store(), Provider()
        service = GoogleLink(store, provider)
        await linked_for_display(service, provider)
        scopes = module["SERVICE_SCOPES"]
        calls = []
        permit = True
        async def auth(owner="admin"):
            return owner == "admin" and permit
        provider_scope = scopes["tasks"]
        provider_subject = "123"

        async def fake_json(method, url, **kwargs):
            calls.append((method, url, kwargs))
            if url == module["TOKEN_URL"]:
                return {"access_token": "private-access", "refresh_token": "private-refresh",
                        "token_type": "Bearer", "scope": provider_scope}
            if url == module["USERINFO_URL"]:
                return {"email_verified": True, "email": "owner@example.test", "sub": provider_subject}
            return {"items": []}
        service._json = fake_json

        async def start(name):
            url = urlsplit(await service.begin("admin", service=name))
            values = parse_qs(url.query)
            assert values["scope"] == ["openid email " + scopes[name]]
            return values["state"][0]

        state = await start("tasks")
        provider_scope = scopes["tasks"] + " " + scopes["contacts"]
        assert not await service.complete(state, "fixture", "", auth)
        assert not service.status("admin")["services"]["tasks"]
        provider_scope = scopes["tasks"]
        provider_subject = "different"
        assert not await service.complete(await start("tasks"), "fixture", "", auth)
        provider_subject = "123"
        assert await service.complete(await start("tasks"), "fixture", "", auth)
        assert not service.status("admin")["services"]["tasks"]
        await service.confirm("admin")
        assert service.status("admin")["calendar_linked"]
        assert service.status("admin")["services"] == {"tasks": True, "contacts": False, "drive": False, "drive_media": False, "photos": False, "youtube": False, "gmail": False}
        assert "private-refresh" not in repr(service.status("admin"))
        assert not any(service.status("other")["services"].values())

        async def read(fetch):
            return await fetch("GET", "https://tasks.googleapis.com/fixture")

        assert await service.use_service("admin", "tasks", revalidate=auth, action=read) == {"items": []}
        provider_scope = scopes["contacts"]
        with pytest.raises(LinkError, match="Godkend"):
            await service.use_service("admin", "tasks", revalidate=auth, action=read)
        with pytest.raises(LinkError):
            await service.use_service("other", "tasks", revalidate=auth, action=read)
        provider_scope = scopes["tasks"]
        async def lost(fetch):
            nonlocal permit
            permit = False
            return await fetch("GET", "https://tasks.googleapis.com/fixture")
        with pytest.raises(LinkError, match="Ingen data"):
            await service.use_service("admin", "tasks", revalidate=auth, action=lost)
        permit = True
        await service.disable_service("admin", "tasks")
        assert service.status("admin")["calendar_linked"]
        assert not service.status("admin")["services"]["tasks"]
        assert not any(url == module["REVOKE_URL"] for _, url, _ in calls)
    asyncio.run(run())


def test_drive_media_consent_includes_open_with_but_not_full_drive_access():
    async def run():
        provider = Provider()
        service = GoogleLink(Store(), provider)
        await linked_for_display(service, provider)
        drive = module["SERVICE_SCOPES"]["drive_media"]
        install = module["DRIVE_INSTALL"]
        scopes = drive

        async def fake_json(method, url, **kwargs):
            if url == module["TOKEN_URL"]:
                return {"access_token": "fixture-access", "refresh_token": "fixture-refresh",
                        "token_type": "Bearer", "scope": scopes}
            return {"email_verified": True, "email": "owner@example.test", "sub": "123"}

        async def auth(owner="admin"):
            return owner == "admin"

        service._json = fake_json
        async def begin():
            params = parse_qs(urlsplit(await service.begin("admin", service="drive_media")).query)
            assert set(params["scope"][0].split()) == {"openid", "email", drive, install}
            return params["state"][0]
        assert not await service.complete(await begin(), "fixture", "", auth)
        scopes = drive + " " + install + " https://www.googleapis.com/auth/drive"
        assert not await service.complete(await begin(), "fixture", "", auth)
        scopes = drive + " " + install
        assert await service.complete(await begin(), "fixture", "", auth)
        await service.confirm("admin")
        assert service.status("admin")["services"]["drive_media"]
        assert not service.status("admin")["services"]["drive"]
    asyncio.run(run())
