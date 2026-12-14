"""Diagrama posts 4:5 e Stories 9:16 com a tipografia do preview iSolution."""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / "fontes"
RESAMPLE = Image.Resampling.LANCZOS


def font(size, bold=False):
    family = "ExtraBold" if bold else "Regular"
    return ImageFont.truetype(str(FONTS / f"Montserrat-{family}.ttf"), size)


def wrap(draw, text, face, width):
    paragraphs = []
    for paragraph in text.split("\n"):
        lines = [""]
        for word in paragraph.split():
            candidate = f"{lines[-1]} {word}".strip()
            if lines[-1] and draw.textlength(candidate, font=face) > width:
                lines.append(word)
            else:
                lines[-1] = candidate
        paragraphs.extend(lines)
    return paragraphs


def story(source, label, title, detail, *, full_bleed=False):
    paper = "#F4EAE0"
    ink, accent = "#231C16", "#7A511F"
    if full_bleed:
        canvas = ImageOps.fit(source, (1080, 1920), RESAMPLE)
    else:
        canvas = Image.new("RGB", (1080, 1920), paper)
        photo = ImageOps.fit(source, (1080, 1350), RESAMPLE)
        canvas.paste(photo, (0, 570))
    draw = ImageDraw.Draw(canvas)
    x, max_width = 106, 868
    draw.text((x, 146), label.upper(), font=font(29, True), fill=ink, anchor="lt")
    headline_face = font(69, True)
    lines = wrap(draw, title, headline_face, max_width)
    assert len(lines) <= 3, title
    for index, line in enumerate(lines):
        draw.text((x, 216 + index * 80), line, font=headline_face,
                  fill=ink if index == 0 else accent, anchor="lt")
    y = 225 + len(lines) * 80
    draw.rectangle((x, y, x + 78, y + 4), fill=accent)
    face = font(34)
    detail_lines = wrap(draw, detail, face, max_width)
    assert y + 30 + 44 * len(detail_lines) < 570, detail
    for index, line in enumerate(detail_lines):
        draw.text((x, y + 29 + index * 44), line, font=face, fill=ink, anchor="lt")
    return canvas


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--story", action="store_true")
    parser.add_argument("--full-bleed", action="store_true")
    parser.add_argument("--label", default="")
    parser.add_argument("--title", default="")
    parser.add_argument("--details", default="")
    args = parser.parse_args()
    with Image.open(args.source) as original:
        photo = ImageOps.exif_transpose(original).convert("RGB")
    if args.story:
        art = story(photo, args.label, args.title, args.details, full_bleed=args.full_bleed)
    else:
        art = ImageOps.fit(photo, (1080, 1350), RESAMPLE)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    art.save(args.output, compress_level=5)


if __name__ == "__main__":
    main()
