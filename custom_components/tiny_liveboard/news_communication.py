"""One optional HA status source for explicitly selected, connected displays."""
import asyncio
import re
import time


class NewsCommunication:
    def __init__(self, store, states, read_policy, error):
        self.store = store
        self.states = states
        self.read_policy = read_policy
        self.error = error
        self.lock = asyncio.Lock()
        self._settings = None

    async def settings(self):
        # Only the routing rule is persistent. No sensor values in layouts or storage.
        if self._settings is None:
            async with self.lock:
                if self._settings is None:
                    self._settings = await self.store.async_load() or {"revision": 0, "source": "", "owners": {}}
        return self._settings

    async def configure(self, remote, user, msg=None):
        if not user.is_admin:
            raise self.error("unauthorized", "Kun administratorer kan vælge skærme.")
        config = await self.settings()
        if msg is not None:
            async with self.lock:
                config = self._settings
                if type(msg["revision"]) is not int or msg["revision"] != config["revision"]:
                    raise self.error("conflict", "Skærmvalget er ændret. Genåbn indstillingerne.")
                source, devices = msg["source"], msg["devices"]
                if not isinstance(devices, list) or not isinstance(source, str) or len(devices) > 128 or bool(source) != bool(devices):
                    raise self.error("invalid", "Vælg en kilde og mindst én skærm, eller slå visningen fra.")
                if source and (not re.fullmatch(r"sensor\.[a-z0-9_]{1,120}", source)
                               or not user.permissions.check_entity(source, self.read_policy)
                               or self.states.get(source) is None):
                    raise self.error("invalid", "Vælg en tilgængelig sensor.")
                owners = {}
                for device in devices:
                    if (not isinstance(device, str) or not re.fullmatch(r"[a-f0-9]{32}", device)
                            or device in owners or not remote.devices.get(device, {}).get("owner")):
                        raise self.error("invalid", "Vælg registrerede skærme uden dubletter.")
                    owners[device] = remote.devices[device]["owner"]
                config = {"source": source, "owners": owners, "revision": config["revision"] + 1}
                await self.store.async_save(config)
                self._settings = config
        return {"source": config["source"], "revision": config["revision"],
                "devices": [key for key, owner in config["owners"].items()
                            if remote.devices.get(key, {}).get("owner") == owner]}

    async def current(self, remote, connection, msg):
        config = await self.settings()
        device, profile = msg["device"], msg["profile"]
        user = connection.user
        watch = remote.watchers.get(device)
        record = remote.devices.get(device)
        source = config["source"]
        if (not source or not user.id or config["owners"].get(device) != user.id
                or not record or record["owner"] != user.id or record.get("profile") != profile
                or not watch or watch.connection is not connection or watch.profile != profile
                or time.monotonic() - watch.seen > 50 or device in remote.edits
                or not remote.allowed_profile(remote.config(), user, profile)
                or not user.permissions.check_entity(source, self.read_policy)):
            return {}
        state = self.states.get(source)
        value = state.state.strip() if state and isinstance(state.state, str) else ""
        if not value or value.lower() in ("unavailable", "unknown", "none"):
            return {"unavailable": True}
        label = state.attributes.get("friendly_name") or "Driftsmelding"
        unit = state.attributes.get("unit_of_measurement")
        return {"label": str(label)[:100], "message": (value + (" " + str(unit) if unit else ""))[:280]}
