"""Store the household noticeboard and weekly meals in Home Assistant."""
import asyncio
import time
from datetime import date
from uuid import uuid4


class Household:
    def __init__(self, store):
        self.store = store
        self.lock = asyncio.Lock()

    async def apply(self, user, profile, message):
        async with self.lock:
            data = await self.store.async_load() or {}
            board = data.get(profile, {})
            notes = list(board.get("notes", []))
            meals = dict(board.get("meals", {}))
            action = message["action"]
            if action == "note":
                text = message.get("text", "").strip()
                if not text or len(notes) >= 30:
                    raise ValueError("Skriv en besked, eller fjern en gammel besked, hvis tavlen er fuld.")
                notes.append({"id": uuid4().hex, "text": text, "author": (user.name or "Bruger")[:80],
                              "owner": user.id, "created": time.time()})
            elif action == "remove_note":
                notes = [note for note in notes if note["id"] != message.get("note_id")
                         or (note["owner"] != user.id and not user.is_admin)]
            elif action in ("meals", "fill"):
                for day, meal in message.get("days", {}).items():
                    try:
                        date.fromisoformat(day)
                    except ValueError as err:
                        raise ValueError("Ugyldig dato for retten.") from err
                    if action == "fill" and day in meals:
                        continue
                    title = meal["title"].strip()
                    if title:
                        meals[day] = {"title": title, "minutes": meal["minutes"],
                                      "ingredients": [item.strip() for item in meal["ingredients"] if item.strip()]}
                    elif action == "meals":
                        meals.pop(day, None)
                if len(meals) > 370:
                    raise ValueError("Fjern gamle måltider, før du tilføjer flere.")
            if action != "list":
                if profile not in data and len(data) >= 100:
                    raise ValueError("Der er ikke plads til flere opslagstavler.")
                await self.store.async_save({**data, profile: {"notes": notes, "meals": meals}})
            return {"notes": [{"id": note["id"], "text": note["text"], "author": note["author"],
                               "created": note.get("created"), "can_remove": note["owner"] == user.id or user.is_admin} for note in notes],
                    "meals": meals}
