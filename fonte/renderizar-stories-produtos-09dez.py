"""Compõe as duplas de Stories de produto da iSolution."""

import json
from pathlib import Path
from runpy import run_path
from sys import argv

from PIL import Image, ImageDraw, ImageOps


FONTE = Path(__file__).resolve().parent
ROOT = FONTE.parent
STYLE = run_path(str(FONTE / "diagramar.py"))
SIZE = (1080, 1920)


def render(label, story):
    with Image.open(ROOT / story["photo"]) as photo:
        art = ImageOps.fit(ImageOps.exif_transpose(photo).convert("RGB"), SIZE, Image.Resampling.LANCZOS)

    if not story.get("final"):
        draw = ImageDraw.Draw(art)
        ink, accent = ("#FFF7EC", "#F5D5A6") if story.get("theme") == "dark" else ("#2C2119", "#795022")
        lines = STYLE["lines"]
        lines(draw, label.upper(), 177, 30, accent, bold=True)
        title_bottom = lines(draw, story["title"], 246, 73, ink, bold=True, spacing=81)
        STYLE["divider"](draw, title_bottom + 18, accent, length=82)
        note_bottom = lines(draw, story["note"], title_bottom + 54, 37, ink, spacing=48)
        if story.get("cta"):
            lines(draw, story["cta"], note_bottom + 23, 37, accent, bold=True, spacing=46)

    path = ROOT / story["art"]
    art.save(path, compress_level=5)
    with Image.open(path) as image:
        assert image.size == SIZE and image.mode == "RGB", path
        image.verify()


def main(*dates):
    for date in dates or ("2026-12-09",):
        source = FONTE / f"stories-produtos-{date}.json"
        render_pairs(json.loads(source.read_text(encoding="utf-8")))


def render_pairs(pairs):
    for pair in pairs:
        opens, closes = pair["stories"]
        assert not opens.get("cta") and closes["cta"]
        for story in pair["stories"]:
            render(pair["label"], story)


if __name__ == "__main__":
    main(*argv[1:])
