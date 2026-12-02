"""Update pinned WordPress toolbar icons once; ordinary checks need only Python stdlib."""

import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
import re
import struct
import zlib

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/toolbar-icons"
CORE_SHA = "26a7e7b9d4bb9948771c126085b99fba6546af4399e6263e8a69a3e33f6271cb"
WOFF_SHA = "6db83b2803fed3f9b574567755102b18c401904a374c8acf4c9a2e9b0159cb4f"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def woff_tables(data):
    """Decode pinned WOFF tables without a build-time font dependency."""
    assert data[:4] == b"wOFF"
    tables = {}
    for index in range(struct.unpack_from(">H", data, 12)[0]):
        tag, offset, length, original, _ = struct.unpack_from(">4sIIII", data, 44 + index * 20)
        value = data[offset : offset + length]
        tables[tag] = zlib.decompress(value) if length < original else value
    return tables


def cmap_mapping(tables):
    """Read the pinned font's BMP Unicode mappings, including all aliases."""
    cmap = tables[b"cmap"]
    mapping = {}
    for index in range(struct.unpack_from(">H", cmap, 2)[0]):
        offset = struct.unpack_from(">I", cmap, 8 + index * 8)[0]
        if struct.unpack_from(">H", cmap, offset)[0] != 4:
            continue
        count = struct.unpack_from(">H", cmap, offset + 6)[0] // 2
        end = offset + 14
        start = end + count * 2 + 2
        delta = start + count * 2
        ranges = delta + count * 2
        for segment in range(count):
            low = struct.unpack_from(">H", cmap, start + segment * 2)[0]
            high = struct.unpack_from(">H", cmap, end + segment * 2)[0]
            shift = struct.unpack_from(">h", cmap, delta + segment * 2)[0]
            address = ranges + segment * 2
            relative = struct.unpack_from(">H", cmap, address)[0]
            for point in range(low, min(high, 0xFFFE) + 1):
                glyph = point
                if relative:
                    glyph = struct.unpack_from(">H", cmap, address + relative + 2 * (point - low))[
                        0
                    ]
                glyph = (glyph + shift) % 65536 if glyph else 0
                if glyph:
                    assert point not in mapping or mapping[point] == glyph
                    mapping[point] = glyph
    return mapping


def glyph_bytes(data, points):
    """Read pinned TrueType glyph bytes and horizontal metrics using only stdlib."""
    tables = woff_tables(data)
    mapping = cmap_mapping(tables)
    assert set(points) <= set(mapping), "Missing pinned glyphs"
    mapping = {point: mapping[point] for point in points}
    long_loca = struct.unpack_from(">h", tables[b"head"], 50)[0]
    metrics = struct.unpack_from(">H", tables[b"hhea"], 34)[0]
    signatures = {}
    for point, glyph in mapping.items():
        width = 4 if long_loca else 2
        offsets = struct.unpack_from(">II" if long_loca else ">HH", tables[b"loca"], glyph * width)
        begin, end = offsets if long_loca else tuple(value * 2 for value in offsets)
        raw = tables[b"glyf"][begin:end].rstrip(b"\0")
        # These reviewed toolbar glyphs are simple; composite indexes need separate review.
        assert struct.unpack_from(">h", raw)[0] >= 0
        advance = struct.unpack_from(">H", tables[b"hmtx"], min(glyph, metrics - 1) * 4)[0]
        bearing_at = glyph * 4 + 2 if glyph < metrics else metrics * 4 + (glyph - metrics) * 2
        bearing = struct.unpack_from(">h", tables[b"hmtx"], bearing_at)[0]
        signatures[point] = (raw, advance, bearing)
    return signatures


def verify_glyph_bytes(original, generated, points):
    before, after = (glyph_bytes(data, points) for data in (original, generated))
    for point in points:
        assert before[point] == after[point], f"Glyph U+{point:04X} bytes or metrics changed"


def verify_glyphs(original, generated, points):
    """FontTools must retain stored bounds as well as outlines and horizontal metrics."""
    from fontTools.ttLib import TTFont

    fonts = [TTFont(io.BytesIO(data), recalcBBoxes=False) for data in (original, generated)]
    assert set(fonts[1].getBestCmap()) == set(points)
    for point in points:
        signatures = []
        for font in fonts:
            name = font.getBestCmap()[point]
            glyph = font["glyf"][name]
            bounds = tuple(getattr(glyph, key) for key in ("xMin", "yMin", "xMax", "yMax"))
            coordinates, endpoints, flags = glyph.getCoordinates(font["glyf"])
            signatures.append(
                (bounds, list(coordinates), list(endpoints), list(flags), font["hmtx"][name])
            )
        assert signatures[0] == signatures[1], f"Glyph U+{point:04X} changed"
    print(f"Original bounds, outlines and horizontal metrics retained: {len(points)} glyphs")


def unicode_ranges(points):
    runs = []
    for point in sorted(points):
        if runs and point == runs[-1][1] + 1:
            runs[-1][1] = point
        else:
            runs.append([point, point])
    return ",".join(
        f"U+{low:04X}" if low == high else f"U+{low:04X}-{high:04X}" for low, high in runs
    )


def expand_ranges(value):
    points = set()
    for run in value.split(","):
        low, _, high = run.removeprefix("U+").partition("-")
        points.update(range(int(low, 16), int(high or low, 16) + 1))
    return points


def verify_ranges(full, small, full_range, small_range):
    complete = set(cmap_mapping(woff_tables(full)))
    inline = set(cmap_mapping(woff_tables(small)))
    inline_range = expand_ranges(small_range)
    external_range = expand_ranges(full_range)
    # Chromium uses the family's space face for line metrics even without a cmap glyph.
    # Keep that probe inline; never let ordinary spaces request the external font.
    assert inline_range == inline | {0x20}, "Inline range must include metric space"
    assert external_range == complete - inline, "External range differs from remaining cmap"
    assert not inline_range & external_range
    assert len(complete) == 342 and len(inline) == 14
    assert not {0x20, 0xFFFD} & complete
    assert not {0x20, 0xFFFD} & external_range
    return complete


def update(core):
    from fontTools import subset
    from fontTools.ttLib import TTFont

    css = (core / "wp-includes/css/dashicons.min.css").read_bytes()
    assert digest(css) == CORE_SHA, "Unreviewed core CSS; review and update pin first"
    admin = (core / "wp-includes/css/admin-bar.css").read_bytes()
    points = sorted(
        set(int(n, 16) for n in re.findall(rb'content:\s*["\']\\([0-9a-fA-F]+)', admin))
    )
    assert len(points) == 14, "Review changed toolbar glyphs"
    text = css.decode()
    encoded = re.search(r'data:application/x-font-woff;charset=utf-8;base64,([^"\)]+)', text)
    woff = base64.b64decode(encoded[1], validate=True)
    assert digest(woff) == WOFF_SHA
    font = TTFont(io.BytesIO(woff), recalcTimestamp=False, recalcBBoxes=False)
    full_points = set(font.getBestCmap())
    assert full_points == set(cmap_mapping(woff_tables(woff)))
    assert set(points) <= full_points, "Missing toolbar glyph"
    full_ranges = unicode_ranges(full_points - set(points))
    text = text.replace(
        "font-weight:400;font-style:normal}",
        "font-weight:400;font-style:normal;unicode-range:" + full_ranges + "}",
        1,
    )
    options = subset.Options()
    options.recalc_timestamp = False
    worker = subset.Subsetter(options=options)
    worker.populate(unicodes=points)
    worker.subset(font)
    output = io.BytesIO()
    font.save(output)
    small = output.getvalue()
    verify_glyphs(woff, small, points)
    OUT.mkdir(exist_ok=True)
    files = {}

    def save(data, ext):
        name = f"dashicons-{digest(data)[:12]}.{ext}"
        (OUT / name).write_bytes(data)
        files[name] = digest(data)
        return name

    full = save(woff, "woff")
    text = text.replace(encoded[0], full)
    for ext in ("eot", "ttf"):
        name = save((core / f"wp-includes/fonts/dashicons.{ext}").read_bytes(), ext)
        text = text.replace(f"../fonts/dashicons.{ext}", name)
    ranges = "U+0020," + ",".join(f"U+{n:04X}" for n in points)
    # Disjoint ranges keep text probes out of the external face; original classes stay intact.
    text += (
        '\n@font-face{font-family:dashicons;src:url("data:application/x-font-woff;charset=utf-8;base64,'
        + base64.b64encode(small).decode()
        + '") format("woff");font-weight:400;font-style:normal;unicode-range:'
        + ranges
        + "}\n"
    )
    name = save(text.encode(), "css")
    metadata = dict(
        core_sha256=CORE_SHA,
        admin_sha256=digest(admin),
        css=name,
        woff=full,
        unicode_range=ranges,
        full_unicode_range=full_ranges,
        inline_metric_range="U+0020",
        subset_bytes=len(small),
        files=files,
    )
    (OUT / "manifest.json").write_text(json.dumps(metadata, indent=2) + "\n")
    (OUT / "manifest.php").write_text(
        "<?php\n// Generated by tools/toolbar-icons.py; do not edit.\nreturn [\n"
        + "".join(f"    '{key}' => '{metadata[key]}',\n" for key in ("core_sha256", "css"))
        + "];\n"
    )
    check()


def check():
    metadata = json.loads((OUT / "manifest.json").read_text())
    assert metadata["core_sha256"] == CORE_SHA
    manifest = (OUT / "manifest.php").read_text()
    for key in ("core_sha256", "css"):
        assert f"'{key}' => '{metadata[key]}'" in manifest
    for name, sha in metadata["files"].items():
        assert re.fullmatch(r"dashicons-[a-f0-9]{12}\.(css|woff|eot|ttf)", name)
        data = (OUT / name).read_bytes()
        assert digest(data) == sha and sha[:12] in name, name
    assert metadata["files"][metadata["woff"]] == WOFF_SHA
    css = (OUT / metadata["css"]).read_text()
    assert css.count("@font-face") == 2 and css.count("base64,") == 1
    assert "unicode-range:" + metadata["unicode_range"] in css
    assert "../fonts/" not in css
    assert len(base64.b64decode(re.search(r"base64,([^\"]+)", css)[1])) == metadata["subset_bytes"]
    assert metadata["subset_bytes"] < 5000
    verify_ranges(
        (OUT / metadata["woff"]).read_bytes(),
        base64.b64decode(re.search(r"base64,([^\"]+)", css)[1]),
        metadata["full_unicode_range"],
        metadata["unicode_range"],
    )
    assert metadata["inline_metric_range"] == "U+0020"
    points = sorted(
        cmap_mapping(woff_tables(base64.b64decode(re.search(r"base64,([^\"]+)", css)[1])))
    )
    verify_glyph_bytes(
        (OUT / metadata["woff"]).read_bytes(),
        base64.b64decode(re.search(r"base64,([^\"]+)", css)[1]),
        points,
    )
    original = css.rsplit("\n@font-face", 1)[0]
    original = original.replace(";unicode-range:" + metadata["full_unicode_range"], "", 1)
    original = original.replace(
        metadata["woff"],
        "data:application/x-font-woff;charset=utf-8;base64,"
        + base64.b64encode((OUT / metadata["woff"]).read_bytes()).decode(),
    )
    for name in metadata["files"]:
        if name.endswith((".eot", ".ttf")):
            original = original.replace(name, "../fonts/dashicons" + Path(name).suffix)
    assert digest(original.encode()) == CORE_SHA, "Original declarations changed"
    print(f"Toolbar icons verified: {metadata['css']}, subset {metadata['subset_bytes']} bytes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--update",
        type=Path,
        metavar="WORDPRESS_ROOT",
        help="requires FontTools; reviewed WordPress 7.1.4 source",
    )
    args = parser.parse_args()
    if args.update:
        update(args.update)
    else:
        check()
