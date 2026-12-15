import ast
import math
import asyncio
from collections import deque
from pathlib import Path
import re
import sys
import time
from types import SimpleNamespace, ModuleType

from test_screen_config import validate
import pytest


def test_person_sensor_config_validation():
    assert validate({'motionPersonSensor0': 'binary_sensor.person'})
    assert validate({'motionPersonSensor1': ''})
    for value in (None, 42, 'sensor.person', 'binary_sensor.bad/name'):
        with pytest.raises(ValueError):
            validate({'motionPersonSensor0': value})


def test_person_sensor_lifecycle_and_classification(monkeypatch):
    path = Path(__file__).resolve().parents[1] / 'custom_components/tiny_liveboard/motion.py'
    tree = ast.parse(path.read_text())
    cls = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'MotionEngine')
    calls = []
    class Store:
        def __init__(self, *args, **kwargs): pass
        async def async_load(self): return {'items': [{'camera': 'camera.old', 'time': time.time()-1}]}
        def async_delay_save(self, fn, delay): calls.append(('save', fn()))
    def subscribe(hass, sensors, fn):
        calls.append(('subscribe', sensors, fn))
        return lambda: calls.append(('unsubscribe',))
    core = ModuleType('homeassistant.core'); core.callback = lambda fn: fn
    event = ModuleType('homeassistant.helpers.event'); event.async_track_state_change_event = subscribe
    monkeypatch.setitem(sys.modules, 'homeassistant.core', core)
    monkeypatch.setitem(sys.modules, 'homeassistant.helpers.event', event)
    ns = dict(math=math, HISTORY_SECONDS=86400, HISTORY_PER_KIND=4096, HISTORY_TOTAL=16384, Store=Store, deque=deque, asyncio=asyncio, re=re, time=time, configured_stream=lambda *_: None)
    exec(compile(ast.Module(body=[next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == "prune_history"), cls], type_ignores=[]), str(path), 'exec'), ns)
    async def run():
        engine = ns['MotionEngine'](None, SimpleNamespace(buffers={}))
        cfg = {'camera0': 'camera.front', 'camera1': 'camera.back', 'motionPersonSensor0': 'binary_sensor.front_person', 'motionPersonSensor1': 'binary_sensor.back_person'}
        await engine.configure(cfg)
        _, sensors, fn = calls[-1]
        assert set(sensors) == {'binary_sensor.front_person', 'binary_sensor.back_person'}
        def emit(sensor, old, new):
            fn(SimpleNamespace(data={'entity_id': sensor, 'old_state': SimpleNamespace(state=old), 'new_state': SimpleNamespace(state=new)}))
        emit('binary_sensor.front_person', 'off', 'on')
        emit('binary_sensor.front_person', 'on', 'on')
        emit('binary_sensor.back_person', 'unavailable', 'on')
        emit('binary_sensor.back_person', 'off', 'on')
        assert [(x['camera'], x.get('kind')) for x in engine.history] == [('camera.old', None), ('camera.front','person'), ('camera.back','person')]
        assert len([c for c in calls if c[0] == 'save']) == 2
        await engine.configure({})
        assert calls[-1] == ('unsubscribe',)
        assert engine.person_unsub is None
    asyncio.run(run())


def test_history_retention_and_independent_budgets():
    path = Path(__file__).resolve().parents[1] / 'custom_components/tiny_liveboard/motion.py'
    tree = ast.parse(path.read_text())
    fn = next(n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'prune_history')
    ns = dict(math=math, HISTORY_SECONDS=86400, HISTORY_PER_KIND=4096, HISTORY_TOTAL=16384)
    exec(compile(ast.Module(body=[fn], type_ignores=[]), str(path), 'exec'), ns)
    now = 100000
    events = [{'camera': 'camera.front', 'time': now-i} for i in range(5000)]
    events += [{'camera': 'camera.front', 'time': now-5000, 'kind': 'person'},
               {'camera': 'camera.back', 'time': now-6000},
               {'camera': 'camera.back', 'time': now-86401},
               {'camera': 'camera.back', 'time': now+1}, None,
               {'camera': 'camera.back', 'time': float('nan')}]
    result = ns['prune_history'](events, now)
    assert len(result) == 4098
    assert result[0]['camera'] == 'camera.back'
    assert result[1]['kind'] == 'person'
    assert result[-1]['time'] == now
    assert sum(x['camera']=='camera.front' and 'kind' not in x for x in result) == 4096
