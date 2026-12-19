"""Isolated HASwitch adapter; registration belongs to the integration."""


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

    hass.services.async_register(domain, "switch_board", switch,
        schema=vol.Schema({vol.Required("device"): str,
                           vol.Required("board_id"): str,
                           vol.Required("expected_profile"): str}),
        supports_response=SupportsResponse.ONLY)
    hass.services.async_register(domain, "switch_status", status,
        schema=vol.Schema({vol.Required("request_id"): str}),
        supports_response=SupportsResponse.ONLY)


def unregister_services(hass, domain):
    for service in ("switch_board", "switch_status"):
        hass.services.async_remove(domain, service)
