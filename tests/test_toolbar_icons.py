"""Pinned icon assets remain verifiable without FontTools or a WordPress checkout."""

import importlib.util
import base64
import json
import re
from pathlib import Path
import runpy
import unittest

ROOT = Path(__file__).resolve().parent.parent


class ToolbarIcons(unittest.TestCase):
    def test_generated_resources_and_original_declarations(self):
        runpy.run_path(str(ROOT / "tools/toolbar-icons.py"))["check"]()

    def test_subset_preserves_bounds_outlines_and_horizontal_metrics(self):
        helper = runpy.run_path(str(ROOT / "tools/toolbar-icons.py"))
        assets = ROOT / "assets/toolbar-icons"
        metadata = json.loads((assets / "manifest.json").read_text())
        points = [int(value[2:], 16) for value in metadata["unicode_range"].split(",")]
        original = (assets / metadata["woff"]).read_bytes()

        def subset(css):
            return base64.b64decode(re.search(r"base64,([^\"]+)", css)[1])

        helper["verify_glyph_bytes"](
            original, subset((assets / metadata["css"]).read_text()), points
        )
        # rc.2 recalculated stored glyf bounds: outlines looked equal but WebKit shifted icons.
        previous = subset((assets / "dashicons-270a9f583927.css").read_text())
        with self.assertRaisesRegex(AssertionError, r"Glyph U\+F100"):
            helper["verify_glyph_bytes"](original, previous, points)

    def test_font_package_allowlist_is_local_and_named(self):
        spec = importlib.util.spec_from_file_location("release", ROOT / "tools/release.py")
        release = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(release)
        for ext in ("woff", "eot", "ttf"):
            self.assertTrue(
                release.installation_name(f"assets/toolbar-icons/dashicons-123456abcdef.{ext}")
            )
            self.assertFalse(release.installation_name(f"assets/unrelated/font.{ext}"))
            self.assertFalse(release.installation_name(f"assets/toolbar-icons/custom.{ext}"))
            self.assertFalse(
                release.installation_name(
                    f"assets/toolbar-icons/nested/dashicons-123456abcdef.{ext}"
                )
            )
