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
        points = sorted(helper["expand_ranges"](metadata["unicode_range"]) - {0x20})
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

    def test_font_ranges_cover_all_aliases_without_text_probes(self):
        helper = runpy.run_path(str(ROOT / "tools/toolbar-icons.py"))
        assets = ROOT / "assets/toolbar-icons"
        metadata = json.loads((assets / "manifest.json").read_text())
        css = (assets / metadata["css"]).read_text()
        full = (assets / metadata["woff"]).read_bytes()
        small = base64.b64decode(re.search(r"base64,([^\"]+)", css)[1])
        points = helper["verify_ranges"](
            full, small, metadata["full_unicode_range"], metadata["unicode_range"]
        )
        self.assertEqual(len(points), 342)
        self.assertFalse(points & set(range(128)))
        self.assertNotIn(0xFFFD, points)
        inline = set(helper["cmap_mapping"](helper["woff_tables"](small)))
        self.assertEqual(len(inline), 14)
        self.assertNotIn(0x20, inline)
        self.assertEqual(helper["expand_ranges"](metadata["unicode_range"]), inline | {0x20})
        with self.assertRaisesRegex(AssertionError, "Inline range"):
            helper["verify_ranges"](
                full,
                small,
                metadata["full_unicode_range"],
                metadata["unicode_range"].removeprefix("U+0020,"),
            )
        faces = re.findall(r"@font-face\{([^}]+)\}", css)
        self.assertEqual(len(faces), 1)
        self.assertIn("unicode-range:" + metadata["unicode_range"], faces[0])
        standalone = (assets / metadata["standalone_css"]).read_text()
        self.assertIn("unicode-range:" + metadata["full_unicode_range"], standalone)
        for extra in (",U+0020", ",U+FFFD", ",U+F100"):
            with self.assertRaisesRegex(AssertionError, "External range"):
                helper["verify_ranges"](
                    full, small, metadata["full_unicode_range"] + extra, metadata["unicode_range"]
                )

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
