"""Validate 130 runtime asset paths (93 original and 37 v2) against a public directory."""

import argparse
from hashlib import sha256
import json
from math import isfinite
from pathlib import Path
import subprocess
from xml.etree import ElementTree

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SIZES = {
    "characters": (768, 1024),
    "portraits": (512, 512),
    "facilities": (256, 256),
    "backgrounds": (1600, 900),
    "cg": (1600, 900),
    "campusGround": (1774, 887),
    "campusGroundTall": (1024, 1536),
    "starterFacilities": (256, 256),
    "trainingIcons": (256, 256),
    "v2Backgrounds": (1600, 900),
    "matchCutin": (1600, 900),
    "tournamentBadges": (256, 256),
    "sponsors": (256, 256),
    "coaches": (512, 512),
}
COUNTS = dict(
    characters=22, portraits=24, facilities=24, backgrounds=8, cg=7, ui=5, anchors=1,
    campusGround=1, campusGroundTall=1,
)
V2_COUNTS = dict(
    starterFacilities=3, trainingIcons=6, backgrounds=3, matchCutin=1,
    tournamentBadges=4, sponsors=12, coaches=8,
)


def load_data():
    """Run the project's five data modules in memory, without Vite or emitted JS."""
    script = """
    const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
    const modules = new Map();
    function local(name) {
        if (modules.has(name)) return modules.get(name);
        if (name.startsWith('./')) {
            const filename = 'src/data/' + name.slice(2) + '.ts';
            if (fs.existsSync(filename)) {
                const {outputText} = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
                    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
                });
                const exports = {};
                modules.set(name, exports);
                vm.runInNewContext(outputText, {exports, require: local}, {filename});
                return exports;
            }
        }
        throw new Error('Unknown data dependency: ' + name);
    }
    for (const name of ['facilities', 'heroines', 'coaches', 'sponsors', 'assetManifest']) {
        local('./' + name);
    }
    const am = local('./assetManifest');
    const fac = local('./facilities');
    process.stdout.write(JSON.stringify([am.assetManifest, am.v2Assets, fac.facilities, fac.starterFacilities]));
    """
    data = subprocess.check_output(["node", "-e", script], cwd=ROOT, encoding="utf-8")
    manifest, v2_assets, facilities, starter_facilities = json.loads(data)
    return manifest, v2_assets, facilities, starter_facilities


def _paths(tree):
    if isinstance(tree, dict):
        for branch in tree.values():
            yield from _paths(branch)
    elif isinstance(tree, str) and tree.startswith("./assets/") and ".." not in tree:
        yield tree
    else:
        raise ValueError(f"Invalid manifest path: {tree!r}")


def _raster(path, group):
    expected = "WEBP" if group in ("backgrounds", "cg", "campusGround", "campusGroundTall", "v2Backgrounds", "matchCutin") else "PNG"
    with Image.open(path) as image:
        if image.format != expected or image.size != SIZES[group] or image.n_frames != 1:
            raise ValueError(f"Expected {SIZES[group]} {expected}, got {image.size} {image.format}")
        image.load()
        if expected == "PNG":
            if image.mode != "RGBA":
                raise ValueError(f"Expected RGBA, got {image.mode}")
            alpha = image.getchannel("A")
            transparent_fraction = alpha.histogram()[0] / (image.width * image.height)
            if alpha.getextrema() != (0, 255) or transparent_fraction < 0.01:
                raise ValueError("Missing opaque artwork or transparent background")
            if group == "characters":
                px = getattr(image, "get_flattened_data", image.getdata)()
                chroma = sum(1 for r, g, b, a in px if a > 0 and g > 150 and g - max(r, b) > 60)
                if chroma > 50:
                    raise ValueError(f"Residual green-screen pixels detected: {chroma}")
            # Ignore differences in invisible RGB bytes when comparing sprites.
            image = image.convert("RGBa")
        else:
            image = image.convert("RGB")
        if all(lo == hi for lo, hi in image.getextrema()[:3]):
            raise ValueError("Empty or solid-color image")
        return sha256(image.tobytes()).digest()


def _svg(path):
    root = ElementTree.parse(path).getroot()
    box = [float(n) for n in root.get("viewBox", "").replace(",", " ").split()]
    if (root.tag != "{http://www.w3.org/2000/svg}svg" or len(box) != 4
            or not all(map(isfinite, box)) or min(box[2:]) <= 0):
        raise ValueError("Invalid SVG root or viewBox")
    shapes = {"path", "rect", "circle", "polygon", "polyline", "ellipse", "line", "text"}
    if not any(node.tag.split("}")[-1] in shapes for node in root.iter()):
        raise ValueError("Missing SVG graphics")
    if "\u534e\u5802\u5802" in ElementTree.tostring(root, encoding="unicode"):
        raise ValueError("Forbidden character name in public SVG")
    return sha256(path.read_bytes()).digest()


def verify(public: Path):
    manifest, v2_assets, facilities, starter_facilities = load_data()
    groups = {key: list(_paths(tree)) for key, tree in manifest.items()}
    counts = {key: len(paths) for key, paths in groups.items()}
    if counts != COUNTS or len(set(_paths(manifest))) != sum(COUNTS.values()):
        raise ValueError(f"Manifest count mismatch or repeated path: {counts}")
    v2_groups = {key: list(_paths(tree)) for key, tree in v2_assets.items()}
    v2_counts = {key: len(paths) for key, paths in v2_groups.items()}
    if v2_counts != V2_COUNTS or len(set(_paths(v2_assets))) != sum(V2_COUNTS.values()):
        raise ValueError(f"V2 manifest count mismatch or repeated path: {v2_counts}")
    all_facilities = facilities + starter_facilities
    expected_footprints = {item["id"]: (item["width"], item["height"]) for item in all_facilities}
    if len(facilities) != 24 or {f["id"] for f in facilities} != set(manifest["facilities"].keys()):
        raise ValueError("Facility ID mismatch")

    errors, seen = [], {}
    for group, paths in groups.items():
        for relative in paths:
            path = public / relative
            try:
                if not path.is_file() or not path.stat().st_size:
                    raise ValueError("Missing or empty")
                if group == "anchors":
                    actual = json.loads(path.read_text(encoding="utf-8"))
                    if set(actual.keys()) != set(expected_footprints.keys()):
                        raise ValueError("Anchor IDs differ from facilities + starterFacilities")
                    for fid, (fw, fh) in expected_footprints.items():
                        row = actual[fid]
                        if (row.get("footprintW") != fw or row.get("footprintH") != fh
                                or type(row.get("anchorX")) not in (int, float)
                                or type(row.get("anchorY")) not in (int, float)
                                or type(row.get("scale")) not in (int, float)):
                            raise ValueError(f"Invalid anchor row for {fid}: {row}")
                    continue
                digest = _svg(path) if group == "ui" else _raster(path, group)
                if digest in seen:
                    raise ValueError(f"Duplicate of {seen[digest]}")
                seen[digest] = relative
            except (OSError, ValueError, SyntaxError, ElementTree.ParseError) as exc:
                errors.append(f"{relative}: {exc}")
    for group, paths in v2_groups.items():
        raster_group = "v2Backgrounds" if group == "backgrounds" else group
        for relative in paths:
            path = public / relative
            try:
                if not path.is_file() or not path.stat().st_size:
                    raise ValueError("Missing or empty")
                digest = _raster(path, raster_group)
                if digest in seen:
                    raise ValueError(f"Duplicate of {seen[digest]}")
                seen[digest] = relative
            except (OSError, ValueError) as exc:
                errors.append(f"{relative}: {exc}")
    if errors:
        raise ValueError("\n".join(errors))
    print(f"Verified {sum(counts.values()) + sum(v2_counts.values())} paths: v1={counts}, v2={v2_counts}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("public", type=Path, nargs="?", default=ROOT / "public")
    verify(parser.parse_args().public)
