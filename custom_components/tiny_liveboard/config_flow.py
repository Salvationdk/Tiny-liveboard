import re

from homeassistant.core import callback
from homeassistant import config_entries
from homeassistant.helpers import selector
import voluptuous as vol

class LiveBoardConfigFlow(config_entries.ConfigFlow, domain="tiny_liveboard"):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Tiny LiveBoard", data=user_input)
        schema = vol.Schema({
            vol.Optional("camera0"): selector.EntitySelector(selector.EntitySelectorConfig(domain="camera")),
            vol.Optional("camera1"): selector.EntitySelector(selector.EntitySelectorConfig(domain="camera")),
        })
        return self.async_show_form(step_id="user", data_schema=schema)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return LiveBoardOptionsFlow()


class LiveBoardOptionsFlow(config_entries.OptionsFlow):
    async def async_step_init(self, user_input=None):
        account = self.config_entry.options.get("drive_account", "")
        accounts = {"": "Fra", **{
            entry.entry_id: entry.title
            for entry in self.hass.config_entries.async_entries("google_drive")
        }}
        if account and account not in accounts:
            accounts[account] = "Tidligere Google Drev-konto (utilgængelig)"
        rows = self.config_entry.options.get("share_contacts", [])
        contacts = "\n".join(row["name"] + " | " + row["email"] for row in rows)
        errors = {}
        if user_input is not None:
            account = user_input["drive_account"]
            contacts = user_input.get("contacts") or ""
            try:
                rows = parse_contacts(contacts)
            except ValueError:
                errors["contacts"] = "invalid_contacts"
            else:
                return self.async_create_entry(
                    title="", data={**self.config_entry.options, "drive_account": account, "share_contacts": rows}
                )
        schema = vol.Schema({
            vol.Required("drive_account", default=account): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=[{"value": value, "label": label} for value, label in accounts.items()],
                    mode=selector.SelectSelectorMode.DROPDOWN,
                )
            ),
            vol.Optional("contacts", description={"suggested_value": contacts}): selector.TextSelector(
                selector.TextSelectorConfig(multiline=True)
            ),
        })
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)


def parse_contacts(text):
    rows = []
    for line in text.splitlines():
        if not line.strip():
            continue
        name, separator, email = line.strip().partition("|")
        name, email = name.strip(), email.strip()
        if (not separator or not 1 <= len(name) <= 80 or any(ord(char) < 32 for char in name)
                or len(email) > 254
                or not re.fullmatch(r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+", email)
                or len(rows) >= 20):
            raise ValueError("Invalid recipient")
        rows.append({"name": name, "email": email})
    return rows
