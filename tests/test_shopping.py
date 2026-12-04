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
