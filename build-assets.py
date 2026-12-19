"""Generate or verify the browser assets and their PHP manifest."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
SOURCES = {
    "css": "layout.css",
    "editorial": "editorial.css",
    "admin_design": "admin-design.css",
    "customizer_design": "customizer-design.css",
    "customizer_design_js": "customizer-design.js",
    "appearance": "appearance.css",
    "browsing": "browsing.css",
    "presentation_css": "presentation.css",
    "presentation_js": "presentation.js",
    "reader_preferences_css": "reader-preferences.css",
    "reader_preferences_js": "reader-preferences.js",
    "discovery_css": "discovery.css",
    "discovery_js": "discovery.js",
    "js": "navigation.js",
    "overlays_js": "overlays.js",
    "header_reading_js": "header-reading.js",
    "header_reading_css": "header-reading.css",
    "reading_tools_js": "reading-tools.js",
    "reading_tools_css": "reading-tools.css",
    "reading": "reading.js",
    "login": "login.css",
    "login_js": "login.js",
    "content": "content.css",
    "content_js": "content.js",
    "native_code_css": "native-code.css",
    "native_code_js": "native-code.js",
}


def outputs():
    originals = {name: (ASSETS / name).read_bytes() for name in SOURCES.values()}
    styles = {name: data.decode() for name, data in originals.items() if name.endswith(".css")}
    compact = json.loads(
        subprocess.check_output(
            ["node", ROOT / "tools/compact-styles.cjs"], input=json.dumps(styles).encode()
        )
    )
    manifest = ["<?php", "return ["]
    integrity = ["<?php", "return ["]
    for key, name in SOURCES.items():
        source = ASSETS / name
        original = originals[name]
        content = compact[name].encode() if source.suffix == ".css" else original
        source_hash = hashlib.sha256(original).hexdigest()
        asset_hash = hashlib.sha256(content).hexdigest()
        target = f"{source.stem}-{asset_hash[:12]}{source.suffix}"
        manifest.append(f"    '{key}' => '{target}',")
        integrity.extend(
            [
                f"    '{key}' => [",
                f"        '{name}',",
                f"        '{source_hash}',",
                f"        '{asset_hash}',",
                "    ],",
            ]
        )
        yield ASSETS / target, content
    yield ASSETS / "integrity.php", "\n".join([*integrity, "];", ""]).encode()
    # Publish the manifest only after all of its files are available.
    yield ASSETS / "manifest.php", "\n".join([*manifest, "];", ""]).encode()


def build(check):
    pending = []
    for path, content in outputs():
        if path.is_file() and path.read_bytes() == content:
            continue
        if check:
            raise SystemExit(f"Run npm run build to regenerate assets/{path.name}")
        pending.append((path, content))
    if pending:
        with tempfile.TemporaryDirectory(dir=ASSETS) as staging:
            for path, content in pending:
                staged = Path(staging) / path.name
                staged.write_bytes(content)
                staged.replace(path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify without writing")
    build(parser.parse_args().check)
