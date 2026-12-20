"""Isolated HASwitch adapter; registration belongs to the integration."""
import asyncio
import re


_ID = re.compile(r"[0-9a-f]{32}\Z")
_GROUP_ARGS = {"group_id", "board_id", "revision", "expected_profiles"}
_GROUP_SERVICES = (
    "list_group_targets", "plan_group_switch", "switch_group", "authorize_group_automation",
    "list_group_automations", "revoke_group_automation", "run_group_automation",
)


class HASwitchError(ValueError):
    """Invalid or unauthorized service request."""


async def _admin(resolve_user, user_id):
    if not isinstance(user_id, str) or not user_id:
        raise HASwitchError("Administrator context required")
    user = await resolve_user(user_id)
    if (user is None or user.id != user_id or not user.is_admin
            or not user.is_active):
        raise HASwitchError("Administrator context required")
    return user


def _field(value, name, allow_empty=False):
    if not isinstance(value, str) or (not allow_empty and not value.strip()):
        raise HASwitchError(f"Invalid {name}")
    return value


async def request_switch(resolve_user, dispatch, user_id, data):
    """Dispatch as the actual administrator; never imply application."""
    user = await _admin(resolve_user, user_id)
    if not isinstance(data, dict) or set(data) != {
        "device", "board_id", "expected_profile"
    }:
        raise HASwitchError("Expected device, board_id and expected_profile")
    msg = {key: _field(value, key, key == "expected_profile")
           for key, value in data.items()}
    result = await dispatch(user, msg)
    if (not isinstance(result, dict) or result.get("status") != "requested"
            or result.get("device") != msg["device"]):
        raise HASwitchError("Invalid dispatch response")
    return {"status": "requested", "device": msg["device"],
            "request_id": _field(result.get("request_id"), "request_id")}


async def read_status(resolve_user, status_reader, user_id, request_id):
    """Read the original request through the server's ownership check."""
    user = await _admin(resolve_user, user_id)
    request_id = _field(request_id, "request_id")
    result = status_reader(user, request_id)
    if (not isinstance(result, dict) or result.get("request_id") != request_id
            or result.get("status") not in ("requested", "applied", "timeout")):
        raise HASwitchError("Invalid status response")
    return {"status": result["status"], "request_id": request_id,
            "device": _field(result.get("device"), "device")}


def _group_key(value, label):
    if not isinstance(value, str) or not _ID.fullmatch(value):
        raise HASwitchError("Invalid " + label)
    return value


def _group_args(data):
    if not isinstance(data, dict) or set(data) != _GROUP_ARGS:
        raise HASwitchError("Expected group_id, board_id, revision and expected_profiles")
    expected = data["expected_profiles"]
    if (type(data["revision"]) is not int or data["revision"] < 0
            or not isinstance(expected, dict) or not 1 <= len(expected) <= 16
            or any(not isinstance(key, str) or not _ID.fullmatch(key)
                   or not isinstance(profile, str) or len(profile) > 64
                   for key, profile in expected.items())):
        raise HASwitchError("Invalid group revision or expected profiles")
    return {"group_id": _group_key(data["group_id"], "group ID"),
            "board_id": _group_key(data["board_id"], "LiveBoard ID"),
            "revision": data["revision"], "expected_profiles": dict(expected)}


async def request_group_switch(resolve_user, dispatch, user_id, data):
    user = await _admin(resolve_user, user_id)
    return await dispatch(user, _group_args(data), resolve_user=resolve_user)


async def finish_group_switch(remote, user, result, *, wait=15.2, pause=.2):
    """Wait for each existing request, never retry or synthesize an applied state."""
    rows = [dict(row) for row in result["results"]]
    pending = {row["request_id"]: row for row in rows if row["status"] == "requested"}
    loop = asyncio.get_running_loop()
    until = loop.time() + wait
    while pending:
        for request_id, row in list(pending.items()):
            try:
                status = remote.control_status(user, request_id)
            except Exception:
                status = None
            if (not status or status.get("request_id") != request_id or status.get("device") != row["device"]
                    or status.get("status") not in {"requested", "applied", "timeout"}):
                row["status"] = "unconfirmed"
            elif status["status"] != "requested":
                row["status"] = status["status"]
            if row["status"] != "requested":
                del pending[request_id]
        if not pending or loop.time() >= until:
            break
        await asyncio.sleep(min(pause, max(0, until - loop.time())))
    for row in pending.values():
        row["status"] = "unconfirmed"
    return {**result, "results": rows}


def register_services(hass, domain, data):
    """Expose response-only actions while this integration is active."""
    import voluptuous as vol
    from homeassistant.core import SupportsResponse
    from homeassistant.exceptions import HomeAssistantError

    def remote():
        if data.get("closing"):
            raise HomeAssistantError("Tiny LiveBoard is reloading")
        return data["remote"]

    async def switch(call):
        try:
            return await request_switch(hass.auth.async_get_user,
                                        remote().control_switch,
                                        call.context.user_id, dict(call.data))
        except HASwitchError as error:
            raise HomeAssistantError(str(error)) from error

    async def status(call):
        try:
            return await read_status(hass.auth.async_get_user,
                                     remote().control_status,
                                     call.context.user_id, call.data["request_id"])
        except HASwitchError as error:
            raise HomeAssistantError(str(error)) from error

    def grants():
        remote()
        if "group_automation" not in data:
            raise HomeAssistantError("Group automation storage is unavailable")
        return data["group_automation"]

    async def authorize(call):
        user = await _admin(hass.auth.async_get_user, call.context.user_id)
        scope = {"group_id": _group_key(call.data["group_id"], "group ID"),
                 "board_id": _group_key(call.data["board_id"], "LiveBoard ID"),
                 "revision": call.data["revision"]}
        plan = await remote().control_group_plan(user, scope["group_id"], scope["board_id"])
        if type(scope["revision"]) is not int or plan["revision"] != scope["revision"]:
            raise HASwitchError("Screen groups changed; obtain a new plan")
        user = await _admin(hass.auth.async_get_user, user.id)
        return await grants().issue(user.id, scope)

    async def list_automations(call):
        user = await _admin(hass.auth.async_get_user, call.context.user_id)
        return grants().list(user.id)

    async def revoke(call):
        user = await _admin(hass.auth.async_get_user, call.context.user_id)
        return await grants().revoke(user.id, _group_key(call.data["grant_id"], "grant ID"))

    async def list_targets(call):
        user = await _admin(hass.auth.async_get_user, call.context.user_id)
        controller = remote()
        config = controller.config()
        boards = [{"id": board, "profile": profile}
                  for profile, board in config.get("_liveboard_ids", {}).items()
                  if profile and isinstance(board, str) and _ID.fullmatch(board)
                  and controller.allowed_profile(config, user, profile)]
        return {**controller.group_snapshot(), "boards": boards}

    async def plan_group(call):
        user = await _admin(hass.auth.async_get_user, call.context.user_id)
        return await remote().control_group_plan(user, _group_key(call.data["group_id"], "group ID"),
                                                 _group_key(call.data["board_id"], "LiveBoard ID"))

    async def switch_group(call):
        return await request_group_switch(hass.auth.async_get_user, remote().control_group_switch,
                                          call.context.user_id, dict(call.data))

    async def run_automation(call):
        ready = remote()
        storage = grants()

        async def submit(row):
            user = await _admin(hass.auth.async_get_user, row["owner"])
            plan = await ready.control_group_plan(user, row["group_id"], row["board_id"])
            if remote() is not ready or plan["revision"] != row["revision"]:
                raise HASwitchError("Screen groups changed; authorize a new automation grant")
            scope = {k: plan[k] for k in _GROUP_ARGS}
            if not scope["expected_profiles"]:
                return user, {k: plan[k] for k in ("group_id", "board_id", "revision", "results")}
            sent = await ready.control_group_switch(user, _group_args(scope), resolve_user=hass.auth.async_get_user)
            initial = {item["device"]: item for item in plan["results"]}
            sent["results"] = [initial[item["device"]] if item.get("reason") == "not_previewed" else item
                               for item in sent["results"]]
            return user, sent

        key, user, requested = await storage.begin(call.data["credential"], submit, call.context.user_id)
        try:
            return await finish_group_switch(ready, user, requested)
        finally:
            storage.finish(key)

    def wrap(handler):
        async def run(call):
            try:
                return await handler(call)
            except (ValueError, OSError) as exc:
                if isinstance(exc, OSError):
                    raise HomeAssistantError("Could not save group automation settings") from None
                raise HomeAssistantError(str(exc)) from None
            except HomeAssistantError:
                raise
            except Exception as exc:
                if isinstance(getattr(exc, "code", None), str):
                    raise HomeAssistantError(str(exc)) from None
                raise HomeAssistantError("Group operation could not be completed") from None
        return run

    group_fields = {vol.Required("group_id"): str, vol.Required("board_id"): str}
    actions = (
        (list_targets, {}),
        (plan_group, group_fields),
        (switch_group, {**group_fields, vol.Required("revision"): int, vol.Required("expected_profiles"): dict}),
        (authorize, {**group_fields, vol.Required("revision"): int}),
        (list_automations, {}),
        (revoke, {vol.Required("grant_id"): str}),
        (run_automation, {vol.Required("credential"): str}),
    )
    for name, (handler, schema) in zip(_GROUP_SERVICES, actions, strict=True):
        hass.services.async_register(domain, name, wrap(handler), schema=vol.Schema(schema),
                                     supports_response=SupportsResponse.ONLY)

    hass.services.async_register(domain, "switch_board", switch,
        schema=vol.Schema({vol.Required("device"): str,
                           vol.Required("board_id"): str,
                           vol.Required("expected_profile"): str}),
        supports_response=SupportsResponse.ONLY)
    hass.services.async_register(domain, "switch_status", status,
        schema=vol.Schema({vol.Required("request_id"): str}),
        supports_response=SupportsResponse.ONLY)


def unregister_services(hass, domain):
    for service in ("switch_board", "switch_status", *_GROUP_SERVICES):
        hass.services.async_remove(domain, service)
