"""Create the manual-install ZIP without source files, settings or vault data."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / "manifest.json").read_text())
package = json.loads((root / "package.json").read_text())
if manifest["version"] != package["version"]:
    raise SystemExit("package.json and manifest.json versions must match")
required = ["main.js", "manifest.json", "styles.css", "LICENSE"]
for filename in required:
    if not (root / filename).is_file():
        raise SystemExit(f"Missing {filename}; run bun run build first")
license_source = root / "node_modules" / "three" / "LICENSE"
if not license_source.is_file():
    raise SystemExit("Missing Three.js license; install dependencies first")
dist = root / "dist"
dist.mkdir(exist_ok=True)
(dist / "THREE-LICENSE.txt").write_bytes(license_source.read_bytes())
with ZipFile(dist / "folder-cosmos.zip", "w", ZIP_DEFLATED) as archive:
    for filename in required:
        archive.write(root / filename, f"folder-cosmos/{filename}")
    archive.write(license_source, "folder-cosmos/THREE-LICENSE.txt")
print(f"Created {dist / 'folder-cosmos.zip'} ({manifest['version']})")
