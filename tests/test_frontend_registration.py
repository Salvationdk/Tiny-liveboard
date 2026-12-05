import json
import re
from pathlib import Path


ROOT = Path(__file__).parents[1]


def test_registered_panel_matches_frontend_custom_element():
    manifest = json.loads((ROOT / "custom_components/tiny_liveboard/manifest.json").read_text())
    version = manifest["version"]
    suffix = f"{int(version.rsplit('.', 1)[1]):03d}"
    init = (ROOT / "custom_components/tiny_liveboard/__init__.py").read_text()
    display = (ROOT / "custom_components/tiny_liveboard/frontend/display.js").read_text()
    bootstrap = (ROOT / "custom_components/tiny_liveboard/frontend/bootstrap.js").read_text()

    panel = f"tiny-liveboard-panel-{suffix}"
    assert f'"name": "{panel}"' in init
    assert f'customElements.define("{panel}"' in display
    assert f'customElements.define("{panel}"' in bootstrap
    assert f"bootstrap.js?v={version}" in init
    assert re.search(rf'display\.js\?v={re.escape(version)}', bootstrap)
