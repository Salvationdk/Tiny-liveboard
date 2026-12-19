"""Exercise actual WS handler bodies without a running Home Assistant."""
import ast
import asyncio
import importlib.util
from pathlib import Path
from types import SimpleNamespace as NS
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock, Mock

ROOT = Path(__file__).resolve().parents[1] / 'custom_components/tiny_liveboard'
spec = importlib.util.spec_from_file_location('event_rules', ROOT / 'event_rules.py')
rules = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rules)
tree = ast.parse((ROOT / '__init__.py').read_text())
handler = next(n for n in tree.body if isinstance(n, ast.AsyncFunctionDef) and n.name == 'set_device_event_rules')
handler.decorator_list = []
env = dict(DOMAIN='tiny_liveboard', LIVEBOARD_IDS='ids', allowed_profile=lambda c,u,n: n in u.boards,
           camera_readable=lambda u,e: e in u.entities, filter_rules=rules.filter_rules,
           replace_visible_rules=rules.replace_visible_rules,
           validate_screen_config=lambda c: None)
exec(compile(ast.Module(body=[handler], type_ignores=[]), '<handler>', 'exec'), env)
RULE = dict(id='door', enabled=True, entityId='binary_sensor.door', toState='on', boardId='a', priority=1, holdMs=5000)

class EventRulesWS(IsolatedAsyncioTestCase):
    def setUp(self):
        self.owner = NS(is_active=True, boards={'A'}, entities={'binary_sensor.door'})
        self.data = dict(config={'_revision': 4, 'ids': {'A':'a'}, 'rotations': {'d': {'enabled':False,'entries':[]}}},
                         save_lock=asyncio.Lock(), remote=NS(devices={'d':{'owner':'u'}},expire=Mock()),
                         store=NS(async_save=AsyncMock()))
        self.hass = NS(data={'tiny_liveboard':self.data},auth=NS(async_get_user=AsyncMock(return_value=self.owner)),
                       states=NS(async_all=lambda:[NS(entity_id='binary_sensor.door')]))
        self.conn = NS(send_error=Mock(),send_result=Mock())
    async def call(self, revision=4):
        await env['set_device_event_rules'](self.hass,self.conn,dict(id=1,device='d',rules=[RULE],expected_revision=revision))
    async def test_conflict(self):
        await self.call(3)
        self.assertEqual(self.conn.send_error.call_args.args[1],'conflict')
        self.data['store'].async_save.assert_not_awaited()
    async def test_revoked_entity(self):
        self.owner.entities.clear()
        await self.call()
        self.assertEqual(self.conn.send_error.call_args.args[1],'invalid_config')
        self.data['store'].async_save.assert_not_awaited()
    async def test_preserve_rotation(self):
        before=self.data['config']['rotations']
        await self.call()
        self.assertEqual(self.data['config']['rotations'],before)
        self.assertEqual(self.data['config']['_revision'],5)
        self.assertEqual(self.data['config']['event_rules']['d'],[RULE])
    async def test_inactive_owner(self):
        self.owner.is_active=False
        await self.call()
        self.assertEqual(self.conn.send_error.call_args.args[1],'not_found')
        self.data['store'].async_save.assert_not_awaited()


    async def test_empty_draft_removes_only_seen_rules_and_returns_no_hidden_rule(self):
        hidden = {**RULE, 'id': 'hidden', 'entityId': 'binary_sensor.private'}
        other_device = [{**RULE, 'id': 'other'}]
        self.data['config']['event_rules'] = {'d': [RULE, hidden], 'd2': other_device}
        await env['set_device_event_rules'](self.hass, self.conn, dict(
            id=1, device='d', rules=[], replace_ids=['door'], expected_revision=4))
        self.assertEqual(self.data['config']['event_rules'], {'d': [hidden], 'd2': other_device})
        self.assertEqual(self.conn.send_result.call_args.args[1]['event_rules'], {'d': []})

    async def test_previously_unseen_rule_not_deleted_after_permissions_change(self):
        unseen = {**RULE, 'id': 'unseen'}
        self.data['config']['event_rules'] = {'d': [RULE, unseen]}
        await env['set_device_event_rules'](self.hass, self.conn, dict(
            id=1, device='d', rules=[], replace_ids=['door'], expected_revision=4))
        self.assertEqual(self.data['config']['event_rules']['d'], [unseen])

    async def test_cannot_remove_rule_after_access_is_revoked(self):
        self.data['config']['event_rules'] = {'d': [RULE]}
        self.owner.entities.clear()
        await env['set_device_event_rules'](self.hass, self.conn, dict(
            id=1, device='d', rules=[], replace_ids=['door'], expected_revision=4))
        self.assertEqual(self.conn.send_error.call_args.args[1], 'invalid_config')
        self.data['store'].async_save.assert_not_awaited()
