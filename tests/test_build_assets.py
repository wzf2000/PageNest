import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]


class AssetBuildTest(unittest.TestCase):
    def test_manifest_tracks_output_and_preserves_cached_files(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            assets = root / "assets"
            assets.mkdir()
            (root / "tools").mkdir()
            for name in ("build-assets.py", "tools/compact-styles.cjs", "package.json"):
                shutil.copyfile(ROOT / name, root / name)
            (root / "node_modules").symlink_to(ROOT / "node_modules", target_is_directory=True)
            for source in (ROOT / "assets").glob("*.*"):
                if source.suffix in (".css", ".js"):
                    shutil.copyfile(source, assets / source.name)

            def build(*args, success=True):
                result = subprocess.run(
                    [sys.executable, root / "build-assets.py", *args],
                    capture_output=True,
                    text=True,
                )
                self.assertEqual(result.returncode == 0, success, result.stderr)

            manifest = assets / "manifest.php"

            def names():
                return json.loads(
                    subprocess.check_output(
                        ["php", "-r", "echo json_encode(require $argv[1]);", manifest]
                    )
                )

            build()
            before = manifest.read_bytes()
            old = assets / names()["css"]
            original = old.read_bytes()
            source = assets / "layout.css"
            source.write_text(".example {\n    color: red;\n}\n")
            build("--check", success=False)
            self.assertEqual(manifest.read_bytes(), before)
            build()
            build("--check")
            current = names()
            data = (assets / current["css"]).read_bytes()
            self.assertLess(len(data), source.stat().st_size)
            digest = hashlib.sha256(data).hexdigest()[:12]
            self.assertEqual(current["css"], f"layout-{digest}.css")
            self.assertEqual(old.read_bytes(), original)
            self.assertEqual(
                (assets / current["js"]).read_bytes(), (assets / "navigation.js").read_bytes()
            )
            (assets / current["css"]).write_bytes(b"damaged")
            build("--check", success=False)
            build()
            self.assertEqual((assets / current["css"]).read_bytes(), data)
