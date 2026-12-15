import asyncio
import re
import time
from types import SimpleNamespace
from aiohttp import web
import pytest
from test_device_media import load_part

NAMESPACE = load_part('__init__.py', {'profile_config', 'allowed_profile', 'camera_readable', 'media_file_allowed', 'playback_allowed', 'PlaybackView'}, {
    're': re, 'time': time, 'web': web, 'HomeAssistantView': object,
    'DOMAIN': 'tiny_liveboard', 'POLICY_READ': 'read',
    'REWIND_NAME': re.compile(r'(camera_[a-z0-9_]+)_\d{8}_\d{6}_[a-f0-9]{8}_rewind\.mp4'),
    'configured_stream': lambda cfg, slot: cfg.get(f'direct{slot}'),
})
NAME = 'camera_front_20261215_123456_abcdef12.mp4'
ROLLING = 'camera_front_20261215_123456_abcdef12_rewind.mp4'

def fixture():
    user = SimpleNamespace(id='owner', is_admin=False, is_active=True, permissions=SimpleNamespace(check_entity=lambda entity, policy: entity == 'camera.front'))
    cfg = {'profiles': {'night': {'accessUsers': 'owner'}}, 'camera0': 'camera.front', 'capture0': 'yes', 'rewind0': 'yes', 'captureUsers': 'owner', 'captureAllowGallery': 'yes', 'captureAllowPlayback': 'yes'}
    return user, cfg

@pytest.mark.parametrize('change', ['camera', 'profile', 'gallery', 'playback', 'capture_user', 'inactive', 'deleted', 'direct'])
def test_playback_rechecks_current_permissions(change):
    user, cfg = fixture()
    allowed = NAMESPACE['playback_allowed']
    assert allowed(cfg, user, 'night', 'recordings', NAME)
    assert allowed(cfg, user, 'night', 'rolling', ROLLING)
    if change == 'camera': user.permissions.check_entity = lambda *_: False
    elif change == 'profile': cfg['profiles']['night']['accessUsers'] = 'another'
    elif change == 'gallery': cfg['captureAllowGallery'] = 'no'
    elif change == 'playback': cfg['captureAllowPlayback'] = 'no'
    elif change == 'capture_user': cfg['captureUsers'] = 'another'
    elif change == 'inactive': user.is_active = False
    elif change == 'deleted': user = None
    elif change == 'direct': cfg['direct0'] = 'configured'
    assert not allowed(cfg, user, 'night', 'recordings', NAME)
    assert not allowed(cfg, user, 'night', 'rolling', ROLLING)

def test_playback_view_revocation_and_expiry(tmp_path):
    user, cfg = fixture()
    path = tmp_path / NAME
    path.write_bytes(b'fixture')
    async def lookup(uid): return user if uid == user.id else None
    async def executor(fn, *args): return fn(*args)
    data = {'config': cfg, 'playback': {'token': (time.monotonic()+60, 'recordings', NAME, user.id, 'night')}, 'media': SimpleNamespace(playback_file=lambda *_: path)}
    hass = SimpleNamespace(data={'tiny_liveboard': data}, auth=SimpleNamespace(async_get_user=lookup), async_add_executor_job=executor)
    view = NAMESPACE['PlaybackView'](hass)
    async def run():
        response = await view.get(None, 'token')
        assert isinstance(response, web.FileResponse)
        assert response.headers['Cache-Control'] == 'private, no-store'
        cfg['captureAllowPlayback'] = 'no'
        with pytest.raises(web.HTTPNotFound): await view.get(None, 'token')
        assert 'token' not in data['playback']
        cfg['captureAllowPlayback'] = 'yes'
        data['playback']['token'] = (time.monotonic()-1, 'recordings', NAME, user.id, 'night')
        with pytest.raises(web.HTTPNotFound): await view.get(None, 'token')
        data['playback']['token'] = (time.monotonic()+60, 'recordings', NAME, user.id, 'night')
        async def revoke(fn,*args):
            user.is_active=False
            return fn(*args)
        hass.async_add_executor_job = revoke
        with pytest.raises(web.HTTPNotFound): await view.get(None, 'token')
    asyncio.run(run())
