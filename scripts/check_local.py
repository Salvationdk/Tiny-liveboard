"""Local syntax and module reference checks; no Home Assistant or CI required."""
import ast
import pathlib
import re
import shutil
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = ROOT / "custom_components" / "tiny_liveboard"
errors = []
for path in BASE.rglob("*.py"):
    try:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    except SyntaxError as exc:
        errors.append(str(exc))
node = shutil.which("node")
if not node:
    errors.append("Node.js is required for JavaScript syntax checks")
for path in (BASE / "frontend").rglob("*.js"):
    source = path.read_text(encoding="utf-8")
    if node:
        result = subprocess.run([node, "--input-type=module", "--check"], input=source,
                                text=True, capture_output=True)
        if result.returncode:
            errors.append(f"{path.name}: {result.stderr}")
    for match in re.finditer(r"""(?:from\s*|import\s*\(\s*|import\s*)["'](\./[^"'?]+\.js)(?:\?[^"']*)?["']""", source):
        if not (path.parent / match.group(1)).is_file():
            errors.append(f"{path.name}: missing {match.group(1)}")
for error in errors:
    print(error, file=sys.stderr)
print(f"Local static checks: {len(errors)} error(s)")
sys.exit(bool(errors))
