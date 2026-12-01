"""Pinned icon assets remain verifiable without FontTools or a WordPress checkout."""

import importlib.util
from pathlib import Path
import runpy
import unittest

ROOT = Path(__file__).resolve().parent.parent


class ToolbarIcons(unittest.TestCase):
    def test_generated_resources_and_original_declarations(self):
        runpy.run_path(str(ROOT / "tools/toolbar-icons.py"))["check"]()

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
