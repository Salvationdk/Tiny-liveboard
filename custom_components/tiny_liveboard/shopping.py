"""Persistent shopping lists, scoped to the connected Home Assistant user."""
import asyncio
from datetime import date
from uuid import uuid4

MAX_LINES = 100
MAX_USERS = 200
MAX_QUANTITY = 99


class ShoppingLists:
    def __init__(self, store):
        self.store = store
        self.lock = asyncio.Lock()
        self.lists = None

    async def apply(self, user_id, message):
        async with self.lock:
            if self.lists is None:
                self.lists = await self.store.async_load() or {}
            items = self.lists.get(user_id, [])
            action = message["action"]
            if action == "list":
                return items

            updated = [dict(item) for item in items]
            if action == "add":
                self._add(updated, message)
            elif action == "add_many":
                names = {" ".join(name.split()).casefold(): " ".join(name.split())
                         for name in message.get("names", []) if name.strip()}
                for key, name in names.items():
                    if not any(item["name"].casefold() == key and not item["checked"] for item in updated):
                        self._add(updated, {"name": name})
            else:
                item = next((item for item in updated if item["id"] == message.get("item_id")), None)
                if item is None:
                    return items
                if action == "remove":
                    updated.remove(item)
                else:
                    item["checked"] = message["checked"]

            new_lists = dict(self.lists)
            if updated:
                if user_id not in new_lists and len(new_lists) >= MAX_USERS:
                    raise ValueError("Der er ikke plads til flere indkøbslister.")
                new_lists[user_id] = updated
            else:
                new_lists.pop(user_id, None)
            await self.store.async_save(new_lists)
            self.lists = new_lists
            return updated

    @staticmethod
    def _add(items, message):
        name = " ".join(message.get("name", "").split())
        if not name:
            raise ValueError("Skriv navnet på varen.")
        store = message.get("store", "")
        cents = message.get("cents") if store else None
        valid_until = message.get("valid_until", "") if cents is not None else ""
        if valid_until:
            try:
                date.fromisoformat(valid_until)
            except ValueError as err:
                raise ValueError("Tilbuddets udløbsdato er ugyldig.") from err
        match = next((item for item in items
                      if item["name"].casefold() == name.casefold()
                      and item["store"] == store and item["cents"] == cents), None)
        if match:
            if match["quantity"] >= MAX_QUANTITY:
                raise ValueError("Varen har nået det maksimale antal.")
            match["quantity"] += 1
            match["checked"] = False
            if valid_until:
                match["valid_until"] = valid_until
            return
        if len(items) >= MAX_LINES:
            raise ValueError("Fjern en vare, før du tilføjer flere.")
        items.append({"id": uuid4().hex, "name": name, "store": store,
                      "cents": cents, "valid_until": valid_until, "quantity": 1, "checked": False})
