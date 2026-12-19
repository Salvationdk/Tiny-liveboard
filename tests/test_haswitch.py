import importlib.util
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock

spec = importlib.util.spec_from_file_location("haswitch", Path(__file__).resolve().parents[1] / "custom_components/tiny_liveboard/haswitch.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)


class TestHASwitch(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.user = SimpleNamespace(id="admin", is_admin=True, is_active=True)
        self.resolve = AsyncMock(return_value=self.user)
        self.dispatch = AsyncMock(return_value={"status": "requested", "device": "d", "request_id": "r"})
        self.data = {"device": "d", "board_id": "b", "expected_profile": "old"}

    async def test_dispatch(self):
        result = await mod.request_switch(self.resolve, self.dispatch, "admin", self.data)
        self.assertEqual(result["status"], "requested")
        self.dispatch.assert_awaited_once_with(self.user, self.data)

    async def test_missing_context(self):
        with self.assertRaises(mod.HASwitchError):
            await mod.request_switch(self.resolve, self.dispatch, None, self.data)
        self.dispatch.assert_not_called()

    async def test_non_admin_or_inactive(self):
        for admin, active in [(False, True), (True, False)]:
            self.user.is_admin, self.user.is_active = admin, active
            with self.assertRaises(mod.HASwitchError):
                await mod.request_switch(self.resolve, self.dispatch, "admin", self.data)
        self.dispatch.assert_not_called()

    async def test_missing_precondition(self):
        del self.data["expected_profile"]
        with self.assertRaises(mod.HASwitchError):
            await mod.request_switch(self.resolve, self.dispatch, "admin", self.data)
        self.dispatch.assert_not_called()

    async def test_no_false_applied(self):
        self.dispatch.return_value["status"] = "applied"
        with self.assertRaises(mod.HASwitchError):
            await mod.request_switch(self.resolve, self.dispatch, "admin", self.data)

    async def test_status(self):
        for status in ("requested", "applied", "timeout"):
            reader = Mock(return_value={"status": status, "device": "d", "request_id": "r"})
            result = await mod.read_status(self.resolve, reader, "admin", "r")
            self.assertEqual(result["status"], status)
            reader.assert_called_once_with(self.user, "r")

    async def test_server_rejection_propagates(self):
        self.dispatch.side_effect = RuntimeError("conflict")
        with self.assertRaisesRegex(RuntimeError, "conflict"):
            await mod.request_switch(self.resolve, self.dispatch, "admin", self.data)
