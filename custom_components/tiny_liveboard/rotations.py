"""Validation and safe projection of per-device rotation plans."""
import re

def validate_plan(plan, allowed_ids):
    if not isinstance(plan, dict) or set(plan) != {"enabled", "entries"}:
        raise ValueError("Invalid rotation plan")
    if type(plan["enabled"]) is not bool or not isinstance(plan["entries"], list) or len(plan["entries"]) > 100:
        raise ValueError("Invalid rotation entries")
    entries = []
    for row in plan["entries"]:
        if not isinstance(row, dict) or set(row) != {"boardId", "seconds"}:
            raise ValueError("Invalid rotation entry")
        board, seconds = row["boardId"], row["seconds"]
        if not isinstance(board, str) or board not in allowed_ids or type(seconds) is not int or not 5 <= seconds <= 3600:
            raise ValueError("Invalid rotation board or interval")
        entries.append({"boardId": board, "seconds": seconds})
    if plan["enabled"] and len({row["boardId"] for row in entries}) < 2:
        raise ValueError("Rotation requires two distinct boards")
    return {"enabled": plan["enabled"], "entries": entries}

def filtered_plans(config, allowed_ids, device=None):
    plans = config.get("rotations", {})
    if not isinstance(plans, dict):
        return {}
    result = {}
    for key, plan in plans.items():
        if not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{32}", key) or (device is not None and key != device):
            continue
        if not isinstance(plan, dict) or not isinstance(plan.get("entries"), list):
            continue
        entries = []
        for row in plan["entries"][:100]:
            try:
                entries.extend(validate_plan({"enabled": False, "entries": [row]}, allowed_ids)["entries"])
            except ValueError:
                continue
        result[key] = {"enabled": plan.get("enabled") is True and len({row["boardId"] for row in entries}) >= 2, "entries": entries}
    return result
