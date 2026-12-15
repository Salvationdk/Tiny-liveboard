"""Local FFmpeg integration smoke test with synthetic video, no HA services."""
import asyncio
import importlib.util
import shutil
import subprocess
from pathlib import Path
from types import SimpleNamespace
import pytest

@pytest.mark.skipif(not shutil.which('ffmpeg'), reason='FFmpeg unavailable')
def test_real_clip_preserves_source(tmp_path):
    p = Path(__file__).resolve().parents[1] / 'custom_components/tiny_liveboard/media.py'
    spec = importlib.util.spec_from_file_location('clip_media', p)
    module = importlib.util.module_from_spec(spec); spec.loader.exec_module(module)
    async def executor(fn, *args): return await asyncio.to_thread(fn, *args)
    engine = module.MediaEngine(SimpleNamespace(config=SimpleNamespace(path=lambda suffix: tmp_path / suffix), async_add_executor_job=executor))
    name = 'camera_front_20261215_123456_abcdef12.mp4'
    path = engine.root / 'recordings' / name
    path.parent.mkdir(parents=True)
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-f','lavfi','-i','color=c=blue:s=160x96:r=10','-t','4','-c:v','libx264','-threads','2','-pix_fmt','yuv420p',str(path)],check=True,timeout=30)
    original = path.read_bytes()
    async def run():
        await engine.verify_playback('recordings', name)
        result = await engine.save_clip('recordings', name, 1, 3)
        assert result['file'] != name
        await engine.verify_playback('recordings', result['file'])
        assert path.read_bytes() == original
        assert not engine.clipping
    asyncio.run(run())
