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


def test_relative_frontend_module_imports_use_current_cache_version():
    base = ROOT / "custom_components/tiny_liveboard"
    version = json.loads((base / "manifest.json").read_text())["version"]
    imports = re.compile(r"""(?:from\s+|import\s*(?:\(\s*)?)["'](\./[^"'?]+\.js)(?:\?v=([^"']+))?["']""")
    seen = set()
    for path in (base / "frontend").glob("*.js"):
        for module, tag in imports.findall(path.read_text()):
            seen.add(module)
            expected = "3" if module == "./appc-route.js" else version
            if module in {"./display.js", "./remote.js", "./selftest.js"}:
                expected += "&ui=20261220-02"
            assert tag == expected, f"{path.name}: {module} uses {tag!r}, expected {expected}"
    assert {"./display.js", "./event-studio.js", "./control-center-view.js",
            "./control-center-studio.js", "./control-center-actions.js", "./media-center.js"} <= seen
