"""Normalise tabler + phosphor SVGs into the kit's unified icon format.

Usage: python3 -I bin/normalize-icons.py <raw-dir> assets/icons

<raw-dir> holds the unzipped downloads: tabler/tabler-icons-<version>/ (github
release zip) and phosphor/ (phosphoricons.com "download all"). Unzip them into
their own empty directory, never into the repo. Bump TABLER below for a new
tabler release. Re-running replaces assets/icons wholesale.

Unified format, one file per icon at <out>/<set>/<name>.svg, one line:
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="…" ROOT_ATTRS>children</svg>
- no comments, width/height, ids, classes or background rects
- colour is always currentColor
- stroke sets draw at 2px on a 24px grid (lucide's weight)
Only plain shape elements survive; anything else aborts the run.
"""
import json
import re
import shutil
import sys
from pathlib import Path

RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
TABLER = RAW / "tabler/tabler-icons-3.49.0"  # bump with the release
PHOSPHOR = RAW / "phosphor"

ALLOWED_TAGS = {"svg", "g", "path", "circle", "ellipse", "line", "polygon", "polyline", "rect"}
ALLOWED_ATTRS = {
    "xmlns", "viewBox", "fill", "stroke", "stroke-width", "stroke-linecap",
    "stroke-linejoin", "stroke-miterlimit", "fill-rule", "clip-rule", "opacity",
    "fill-opacity", "stroke-opacity", "d", "cx", "cy", "r", "rx", "ry", "x", "y",
    "x1", "y1", "x2", "y2", "points", "width", "height", "transform",
}

STROKE_ROOT = (
    'fill="none" stroke="currentColor" stroke-width="2" '
    'stroke-linecap="round" stroke-linejoin="round"'
)

SETS = {
    "tabler": {
        "source": "Tabler Icons 3.49.0 (outline)",
        "license": "MIT, © Paweł Kuna",
        "viewBox": "0 0 24 24",
        "style": "stroke, 2px at 24",
    },
    "tabler-filled": {
        "source": "Tabler Icons 3.49.0 (filled)",
        "license": "MIT, © Paweł Kuna",
        "viewBox": "0 0 24 24",
        "style": "fill",
    },
    "phosphor": {
        "source": "Phosphor Icons (regular, stroked SVGs)",
        "license": "MIT, © Phosphor Icons",
        "viewBox": "0 0 256 256",
        "style": "stroke, 2px at 24 (normalised from 1.5px)",
    },
    "phosphor-fill": {
        "source": "Phosphor Icons (fill)",
        "license": "MIT, © Phosphor Icons",
        "viewBox": "0 0 256 256",
        "style": "fill",
    },
}


def check(svg: str, where: Path) -> None:
    for tag in re.findall(r"<\s*([a-zA-Z][\w:-]*)", svg):
        if tag not in ALLOWED_TAGS:
            raise SystemExit(f"{where}: element <{tag}> not allowed")
    for attr in re.findall(r'\s([a-zA-Z][\w:-]*)\s*=\s*"', svg):
        if attr not in ALLOWED_ATTRS:
            raise SystemExit(f"{where}: attribute {attr} not allowed")


def inner(svg: str) -> str:
    body = re.sub(r"^.*?<svg\b[^>]*>", "", svg, count=1, flags=re.S)
    body = re.sub(r"</svg>\s*$", "", body.strip())
    return re.sub(r">\s+<", "><", re.sub(r"\s+", " ", body)).strip()


def tabler_tags(text: str) -> list[str]:
    match = re.search(r"tags:\s*\[([^\]]*)\]", text)
    if not match:
        return []
    return [t.strip().strip("'\"") for t in match.group(1).split(",") if t.strip()]


def write(set_name: str, name: str, root: str, body: str, where: Path) -> None:
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{SETS[set_name]["viewBox"]}"{root}>{body}</svg>'
    check(svg, where)
    (OUT / set_name / f"{name}.svg").write_text(svg + "\n")


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    for name in SETS:
        (OUT / name).mkdir(parents=True)
    manifest: dict = {"format": 1, "sets": SETS, "icons": {name: {} for name in SETS}}

    for src in sorted((TABLER / "icons/outline").glob("*.svg")):
        text = src.read_text()
        body = re.sub(r"<!--.*?-->", "", inner(text), flags=re.S)
        write("tabler", src.stem, " " + STROKE_ROOT, body, src)
        manifest["icons"]["tabler"][src.stem] = tabler_tags(text)

    for src in sorted((TABLER / "icons/filled").glob("*.svg")):
        text = src.read_text()
        body = inner(re.sub(r"<!--.*?-->", "", text, flags=re.S))
        write("tabler-filled", src.stem, ' fill="currentColor"', body, src)
        manifest["icons"]["tabler-filled"][src.stem] = tabler_tags(text)

    for src in sorted((PHOSPHOR / "SVGs/regular").glob("*.svg")):
        body = inner(src.read_text())
        body = body.replace('<rect width="256" height="256" fill="none"/>', "")
        body = body.replace('stroke-width="16"', 'stroke-width="21.333"')
        # Root fill: bare dots (<circle r=12/>) inherit currentColor, not black.
        write("phosphor", src.stem, ' fill="currentColor"', body, src)
        manifest["icons"]["phosphor"][src.stem] = []

    for src in sorted((PHOSPHOR / "SVGs Flat/fill").glob("*-fill.svg")):
        name = src.stem.removesuffix("-fill")
        body = inner(src.read_text())
        write("phosphor-fill", name, ' fill="currentColor"', body, src)
        manifest["icons"]["phosphor-fill"][name] = []

    (OUT / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n")
    shutil.copy(TABLER / "LICENSE", OUT / "LICENSE-tabler")
    shutil.copy(PHOSPHOR / "LICENSE", OUT / "LICENSE-phosphor")
    for name in SETS:
        print(name, len(manifest["icons"][name]))


main()
