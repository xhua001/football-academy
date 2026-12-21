"""Import football academy artwork. See docs/codex_art_prompts.md."""

import argparse
import json
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from shutil import copy2, rmtree
from uuid import uuid4

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

from verify_art_assets import ROOT, SIZES, _paths, _raster, load_data, verify


RESAMPLE = Image.Resampling.LANCZOS
SHEETS = {"portraits": "players", "facilities": "facilities"}


def jobs(manifest, facilities):
    """Yield raw stem, optional sheet stem and cell, and runtime destination."""
    for name, faces in manifest["characters"].items():
        for face, dest in faces.items():
            yield f"characters/{name}_{face}", None, None, Path(dest)
    for group in ("backgrounds", "cg"):
        for name, dest in manifest[group].items():
            yield f"{group}/{name}", None, None, Path(dest)
    for group, prefix in SHEETS.items():
        ids = ([f["id"] for f in facilities] if group == "facilities"
               else sorted(manifest["portraits"]))
        for i, name in enumerate(ids):
            dest = Path(manifest[group][name])
            stem = dest.relative_to("assets").with_suffix("").as_posix()
            yield stem, f"sheets/{prefix}_sheet_{i // 12 + 1}", i % 12, dest


def collect(raw, entries, strict=True):
    if not raw.is_dir():
        raise ValueError(f"Missing raw directory: {raw}")
    expected = {stem for single, sheet, _, _ in entries for stem in (single, sheet) if stem}
    files = {}
    for path in sorted(raw.rglob("*")):
        if not path.is_file() or path.suffix.lower() not in (".jpg", ".jpeg", ".png", ".webp"):
            continue
        stem = path.relative_to(raw).with_suffix("").as_posix()
        if stem not in expected:
            if strict:
                raise ValueError(f"Unknown image name: {path}")
            continue
        if stem in files:
            if strict:
                raise ValueError(f"Duplicate sources: {files[stem]} and {path}")
            if path.stat().st_mtime > files[stem].stat().st_mtime:
                files[stem] = path
            continue
        files[stem] = path
    return files


def read_image(path):
    with Image.open(path, formats=["PNG", "JPEG", "WEBP"]) as source:
        if getattr(source, "n_frames", 1) != 1:
            raise ValueError("Expected one still image")
        return ImageOps.exif_transpose(source).convert("RGBA")


def sheet_cell(sheet, index):
    col, row = index % 4, index // 4
    w, h = sheet.size
    left, right = col * w // 4, (col + 1) * w // 4
    top, bottom = row * h // 3, (row + 1) * h // 3
    # Discard printed dividers and a small amount of JPEG bleed.
    inset = max(2, round(min(right - left, bottom - top) * .015))
    if min(right - left, bottom - top) <= 2 * inset:
        raise ValueError("Sheet too small for a 4x3 grid")
    return sheet.crop((left + inset, top + inset, right - inset, bottom - inset))


def green_screen(image, gaps=(), allow_opaque=False):
    rgba = np.array(image)
    r, g, b = rgba[:, :, :3].astype(np.int16).transpose(2, 0, 1)
    key = (g > 170) & (g - r > 60) & (g - b > 60)
    n = max(1, min(image.size) // 40)
    corners = [key[y, x] for y in (slice(n), slice(-n, None))
               for x in (slice(n), slice(-n, None))]
    if sum(c.mean() > .5 for c in corners) < 2:
        if allow_opaque:
            return image
        raise ValueError("Expected transparency or neon green in at least two corners")

    # A padded ring connects every border seed, including both sides of a
    # waist touching the bottom. Only four-connected key pixels can flood.
    # fromarray may share a read-only buffer. Flood fill needs writable pixels.
    flood = Image.fromarray(np.pad(key.astype(np.uint8), 1, constant_values=1)).copy()
    ImageDraw.floodfill(flood, (0, 0), 255)
    # Optional artist annotations for enclosed negative space (e.g. between
    # an arm and the waist). Never infer interior seeds from color alone.
    for x, y in gaps:
        if not (0 <= x < image.width and 0 <= y < image.height and key[y, x]):
            raise ValueError(f"Invalid annotated gap at {(x, y)}")
        ImageDraw.floodfill(flood, (x + 1, y + 1), 255)
    background = np.asarray(flood)[1:-1, 1:-1] == 255
    if not background.any() or background.all():
        raise ValueError("Missing connected backdrop or empty subject")
    rgba[background] = 0

    # Smooth the mixed JPEG samples immediately inside the silhouette.
    # Never remap interior greens, even if they match the screen exactly.
    mask = Image.fromarray(background.astype(np.uint8))
    edge = np.asarray(mask.filter(ImageFilter.MaxFilter(5))).astype(bool) & ~key
    mixed = np.asarray(mask.filter(ImageFilter.MaxFilter(3))).astype(bool) & edge
    excess = np.maximum(0, g - np.maximum(r, b))
    rgba[mixed, 3] = 255 - np.minimum(220, excess[mixed] * 5 // 4)
    rgba[edge, 1] = g[edge] - excess[edge]
    return Image.fromarray(rgba)


def cutout(image, gaps, portrait):
    if image.getchannel("A").getextrema()[0] == 255:
        image = green_screen(image, gaps, allow_opaque=portrait)
        if image.getchannel("A").getextrema()[0] == 255:
            # Preserve an intentionally painted portrait background. Leave
            # a transparent inset around the fitted square for the runtime.
            width, height = SIZES["portraits"]
            return ImageOps.expand(ImageOps.fit(image, (width - 8, height - 8), RESAMPLE),
                                   border=4, fill=(0, 0, 0, 0))
    # v4 fringe cleanup in premultiplied color. Preserve opaque line work.
    alpha = image.getchannel("A").point(lambda a: max(0, (a - 12) * 255 / 243))
    if not alpha.getbbox():
        raise ValueError("No visible subject")
    image.putalpha(alpha)
    blurred = image.convert("RGBa").filter(ImageFilter.BoxBlur(2)).convert("RGBA")
    result = Image.composite(blurred, image, alpha.point(lambda a: max(0, 255 - 2 * a)))
    result.putalpha(alpha)
    return result


def convert(image, group, gaps=()):
    size = SIZES[group]
    if group in ("backgrounds", "cg"):
        if image.getchannel("A").getextrema()[0] != 255:
            raise ValueError("Scenes must be opaque")
        return ImageOps.fit(image.convert("RGB"), size, RESAMPLE)
    sprite = cutout(image, gaps, group == "portraits")
    if group == "portraits":
        return ImageOps.fit(sprite, size, RESAMPLE)
    width, height = size
    if group == "characters":
        bounds, bottom = (width, round(height * .93)), height
    else:
        bounds, bottom = (224, 224), 232
    figure = ImageOps.contain(sprite.crop(sprite.getchannel("A").getbbox()), bounds, RESAMPLE)
    canvas = Image.new("RGBA", size)
    canvas.paste(figure, ((width - figure.width) // 2, bottom - figure.height))
    return canvas


def install(stage, public, outputs):
    backup = stage.with_name("before-" + stage.name)
    changed = []
    for rel in outputs:
        target = public / rel
        if not target.resolve().is_relative_to(public / "assets"):
            raise ValueError(f"Unsafe target: {target}")
        if target.exists():
            if target.read_bytes() == (stage / rel).read_bytes():
                continue
            (backup / rel).parent.mkdir(parents=True, exist_ok=True)
            copy2(target, backup / rel)
            if target.read_bytes() != (backup / rel).read_bytes():
                raise OSError(f"Backup mismatch: {rel}")
        changed.append(rel)
    if backup.exists():
        print("Backup:", backup, flush=True)
    written = []
    try:
        for rel in changed:
            (public / rel).parent.mkdir(parents=True, exist_ok=True)
            (stage / rel).replace(public / rel)
            written.append(rel)
    except BaseException:
        for rel in reversed(written):
            if (backup / rel).exists():
                copy2(backup / rel, public / rel)
            else:
                (public / rel).unlink()
        raise
    return len(changed)


def run(raw, strict, public=ROOT / "public"):
    manifest, facilities = load_data()
    paths = list(_paths(manifest))
    entries = list(jobs(manifest, facilities))
    files = collect(raw, entries, strict)
    notes = raw / "characters" / "gaps.json"
    annotations = json.loads(notes.read_text(encoding="utf-8")) if notes.exists() else {}
    read_sheet = lru_cache(maxsize=1)(read_image)
    stage = ROOT / ".local" / ("ai-art-" + uuid4().hex)
    stage.mkdir(parents=True)
    try:
        outputs, seen = [], {}
        for stem, sheet, cell, rel in entries:
            path = files.get(stem) or files.get(sheet)
            if not path:
                continue
            group = rel.parts[1]
            try:
                image = (read_image(path) if stem in files
                         else sheet_cell(read_sheet(path), cell))
                note = annotations.get(path.name) if group == "characters" else None
                gaps = ()
                if note and sha256(path.read_bytes()).hexdigest() == note["sha256"]:
                    gaps = note["points"]
                result = convert(image, group, gaps)
                target = stage / rel
                target.parent.mkdir(parents=True, exist_ok=True)
                if group in ("backgrounds", "cg"):
                    result.save(target, "WEBP", quality=88)
                else:
                    result.save(target, "PNG")
                digest = _raster(target, group)
                if digest in seen:
                    raise ValueError(f"Duplicate artwork of {seen[digest]}")
                seen[digest] = rel
                outputs.append(rel)
            except (ValueError, OSError) as exc:
                raise ValueError(f"{path} -> {rel}: {exc}") from exc

        if strict:
            # Validate the prospective runtime tree, including existing UI
            # and anchors. Only freshly encoded images may be installed.
            for name in paths:
                if not (stage / name).exists() and (public / name).is_file():
                    (stage / name).parent.mkdir(parents=True, exist_ok=True)
                    copy2(public / name, stage / name)
            verify(stage)
        changed = install(stage, public, outputs)
        print(f"Imported {len(outputs)}/{len(entries)} raster assets, changed {changed}.")
    finally:
        if stage.resolve().parent == ROOT / ".local" and stage.name.startswith("ai-art-"):
            rmtree(stage)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw-dir", type=Path, default=ROOT / "raw_ai_assets")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--partial", action="store_true", help="Skip missing raw files (default)")
    mode.add_argument("--strict", action="store_true", help="Require all 91 runtime assets to validate")
    args = parser.parse_args()
    try:
        run(args.raw_dir, args.strict)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Import failed: {error}\n")
