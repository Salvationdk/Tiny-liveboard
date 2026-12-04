import asyncio
import importlib.util
from pathlib import Path

import pytest

module_path = Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/shopping.py"
spec = importlib.util.spec_from_file_location("tiny_liveboard_shopping_test", module_path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class MemoryStore:
    data = None
    fail = False

    async def async_load(self):
        return self.data

    async def async_save(self, data):
        if self.fail:
            raise OSError("test")
        self.data = data


def test_shopping_lists_are_private_persistent_and_updates_are_atomic():
    async def exercise():
        store = MemoryStore()
        lists = module.ShoppingLists(store)
        await asyncio.gather(
            lists.apply("owner", {"action": "add", "name": "  Mælk  ", "store": "rema", "cents": 995, "valid_until": "2027-01-03"}),
            lists.apply("owner", {"action": "add", "name": "Mælk", "store": "rema", "cents": 995, "valid_until": "2027-01-03"}),
        )
        owner = await lists.apply("owner", {"action": "list"})
        assert owner[0]["quantity"] == 2 and owner[0]["cents"] == 995
        assert await lists.apply("other", {"action": "list"}) == []
        assert await lists.apply("other", {"action": "remove", "item_id": owner[0]["id"]}) == []
        await lists.apply("owner", {"action": "check", "item_id": owner[0]["id"], "checked": True})
        await lists.apply("owner", {"action": "add", "name": "Brød"})
        saved = await module.ShoppingLists(store).apply("owner", {"action": "list"})
        assert saved[0]["checked"] and saved[0]["valid_until"] == "2027-01-03" and saved[1]["cents"] is None
        with pytest.raises(ValueError):
            await lists.apply("owner", {"action": "add", "name": "Æbler", "store": "netto",
                                        "cents": 200, "valid_until": "2027-02-31"})
        store.fail = True
        with pytest.raises(OSError):
            await lists.apply("owner", {"action": "remove", "item_id": owner[0]["id"]})
        assert await lists.apply("owner", {"action": "list"}) == saved

    asyncio.run(exercise())


def test_meal_ingredients_are_added_once_without_prices():
    async def exercise():
        lists = module.ShoppingLists(MemoryStore())
        await lists.apply("owner", {"action": "add", "name": "  Mælk  ", "store": "rema",
                                    "cents": 995, "valid_until": "2027-01-03"})
        message = {"action": "add_many", "names": ["mælk", "Ris", "  ris ", "Rugbrød"]}
        await lists.apply("owner", message)
        rows = await lists.apply("owner", message)
        assert [row["name"].casefold() for row in rows] == ["mælk", "ris", "rugbrød"]
        assert [row["cents"] for row in rows] == [995, None, None]
        assert all(row["quantity"] == 1 for row in rows)
        assert await lists.apply("other", {"action": "list"}) == []

    asyncio.run(exercise())


def test_household_storage_is_shared_only_by_profile_and_fill_keeps_manual_meals():
    from types import SimpleNamespace

    spec = importlib.util.spec_from_file_location("tiny_liveboard_household_test",
                                                 module_path.with_name("household.py"))
    household = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(household)

    async def exercise():
        store = MemoryStore()
        board = household.Household(store)
        alice = SimpleNamespace(id="a", name="Alice", is_admin=False)
        bob = SimpleNamespace(id="b", name="Bob", is_admin=False)
        admin = SimpleNamespace(id="admin", name="Admin", is_admin=True)
        day = "2026-12-04"
        soup = {"title": "Suppe", "minutes": 30, "ingredients": ["Kartofler", "Gulerødder"]}
        created = await board.apply(alice, "familie", {"action": "note", "text": "Husk mælk"})
        note = created["notes"][0]
        assert "owner" not in note
        assert (await board.apply(bob, "andet", {"action": "list"}))["notes"] == []
        unremoved = await board.apply(bob, "familie", {"action": "remove_note", "note_id": note["id"]})
        assert unremoved["notes"][0]["can_remove"] is False
        assert not (await board.apply(admin, "familie", {"action": "remove_note", "note_id": note["id"]}))["notes"]
        await board.apply(alice, "familie", {"action": "meals", "days": {day: soup}})
        changes = {day: {**soup, "title": "Brød"}, "2026-12-05": soup}
        refreshed = await board.apply(bob, "familie", {"action": "fill", "days": changes})
        assert refreshed["meals"] == {day: soup, "2026-12-05": soup}
        with pytest.raises(ValueError):
            await board.apply(bob, "familie", {"action": "meals", "days": {"2026-12-40": soup}})
        assert (await household.Household(store).apply(bob, "familie", {"action": "list"})) == refreshed

    asyncio.run(exercise())
