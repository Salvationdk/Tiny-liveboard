"""Pure preflight for an administrator-requested remote board switch.

The caller must supply current server-owned state and recheck under its lock.
This module does not send commands or grant access.
"""
def validate_switch(*, admin, registered, online, editing, current_profile,
                    expected_profile, target_profile, allowed_profiles):
    if admin is not True:
        return "unauthorized"
    if not registered:
        return "not_found"
    if not online:
        return "offline"
    if editing:
        return "busy"
    if not isinstance(expected_profile, str) or expected_profile != current_profile:
        return "conflict"
    if not isinstance(target_profile, str) or not target_profile or target_profile not in allowed_profiles:
        return "unauthorized"
    return None
