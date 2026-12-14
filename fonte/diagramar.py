"""Funções de composição recuperadas do histórico da campanha TechMoove."""

import math
from functools import lru_cache
from pathlib import Path
from random import Random

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

FONTS = Path(__file__).resolve().parents[1] / "fontes"
WIDTH = 1080
MARGIN = 107
MEASURE = WIDTH - 2 * MARGIN


@lru_cache
def font(size, bold=False):
    name = "ExtraBold" if bold else "Regular"
    return ImageFont.truetype(str(FONTS / f"Montserrat-{name}.ttf"), size)


def lines(draw, content, y, size, color, *, bold=False, center=False, spacing=None):
    pieces = content.split("\n")
    face = font(size, bold)
    while max(draw.textlength(part, font=face) for part in pieces) > MEASURE:
        size -= 1
        face = font(size, bold)
    x = WIDTH // 2 if center else MARGIN
    leading = spacing or round(size * 1.2)
    for piece in pieces:
        if piece:
            draw.text((x, y), piece, fill=color, font=face, anchor="mt" if center else "lt")
        y += leading
    return y


def divider(draw, y, color, *, center=False, length=96):
    x = (WIDTH - length) // 2 if center else MARGIN
    draw.rectangle((x, y, x + length, y + 3), fill=color)


def raised_digits(art, digits, x, y, size, *, dark):
    face = font(size, True)
    depth = round(size * 0.065)
    edge = max(2, round(size * 0.017))
    padding = 24
    _, _, right, bottom = face.getbbox(digits, anchor="lt")
    mask = Image.new("L", (right + padding * 2, bottom + padding * 2))
    ImageDraw.Draw(mask).text((padding, padding), digits, font=face, fill=255, anchor="lt")
    position = (round(x) - padding, y - padding)

    top, base = ((255, 225, 177), (224, 156, 88)) if dark else ((204, 28, 48), (151, 14, 35))
    side = "#865226" if dark else "#640F1D"
    lit_edge = "#FFF1CE" if dark else "#E8797B"
    shade_edge = "#B2743D" if dark else "#831425"

    shadow = ImageChops.offset(mask, depth, depth + 3).filter(ImageFilter.GaussianBlur(7))
    strength = 0.55 if dark else 0.28
    art.paste("#170E0F", (*position, position[0] + mask.width, position[1] + mask.height),
              shadow.point(lambda value: round(value * strength)))
    bounds = (*position, position[0] + mask.width, position[1] + mask.height)
    for step in range(depth, 0, -1):
        art.paste(side, bounds, ImageChops.offset(mask, round(step * 0.75), step))

    face_color = Image.new("RGB", mask.size)
    fill = ImageDraw.Draw(face_color)
    for row in range(mask.height):
        mix = max(0, min(1, (row - padding) / bottom))
        color = tuple(round(a + (b - a) * mix) for a, b in zip(top, base))
        fill.line((0, row, mask.width, row), fill=color)
    art.paste(face_color, position, mask)
    art.paste(lit_edge, bounds, ImageChops.subtract(mask, ImageChops.offset(mask, edge, edge)))
    art.paste(shade_edge, bounds, ImageChops.subtract(mask, ImageChops.offset(mask, -edge, -edge)))


def condition(draw, text, emphasis, y, ink, *, center=False, size=36):
    before, after = text.split(emphasis, 1)
    segments = ((before, font(size)), (emphasis, font(size, True)), (after, font(size)))
    width = sum(draw.textlength(part, font=face) for part, face in segments)
    assert width <= MEASURE
    x = (WIDTH - width) / 2 if center else MARGIN
    for part, face in segments:
        draw.text((x, y), part, fill=ink, font=face, anchor="ls")
        x += draw.textlength(part, font=face)


def sparkle(draw, x, y, radius, color):
    n = radius * 0.19
    draw.polygon(((x, y - radius), (x + n, y - n), (x + radius, y), (x + n, y + n),
                  (x, y + radius), (x - n, y + n), (x - radius, y), (x - n, y + n)),
                 fill=color)


def spruce(draw, start, tip, *, dark):
    bark = "#99836B" if dark else "#80634C"
    needles = ("#536953", "#788672", "#8A9275") if dark else ("#3C554A", "#5F725A", "#87927A")
    dx, dy = tip[0] - start[0], tip[1] - start[1]
    length = math.hypot(dx, dy)
    ux, uy = dx / length, dy / length
    draw.line((start, tip), fill=bark, width=3)
    rng = Random(round(start[0] + start[1] + length))
    for index in range(27):
        t = (index + 1) / 28
        x, y = start[0] + t * dx, start[1] + t * dy
        span = (length * 0.31) * math.sin(math.pi * t ** 0.70) + 4
        for flank in (-1, 1):
            aside = flank * span * rng.uniform(0.6, 1.13)
            ahead = span * rng.uniform(0.75, 1.18)
            draw.line((x, y, x + ux * ahead - uy * aside, y + uy * ahead + ux * aside),
                      fill=rng.choice(needles), width=rng.choice((1, 2, 2, 3)))


def bauble(draw, x, y, radius, gold, *, wine=False, hangs_from=0):
    plum = ((95, 38, 42), (184, 98, 91))
    amber = ((143, 94, 49), (248, 212, 150))
    shade, shine = plum if wine else amber
    draw.line((x, hangs_from, x, y - radius - 10), fill=gold, width=2)
    draw.rounded_rectangle((x - 10, y - radius - 9, x + 10, y - radius + 3), 3, fill=gold)
    for size in range(radius, 0, -1):
        t = 1 - size / radius
        color = tuple(round(a + (b - a) * (t ** 0.68)) for a, b in zip(shade, shine))
        cx, cy = x - t * radius * 0.31, y - t * radius * 0.33
        draw.ellipse((cx - size, cy - size, cx + size, cy + size), fill=color)
    draw.ellipse((x - radius, y - radius, x + radius, y + radius), outline=gold, width=2)
    for rib in (0.42, 0.76):
        half = int(radius * rib)
        draw.ellipse((x - half, y - radius + 2, x + half, y + radius - 2), outline=gold, width=1)
    sparkle(draw, x - radius * 0.45, y - radius * 0.43, max(radius * 0.13, 5), "#FCE3B1")


def fade(length, height, top=0, bottom=0):
    mask = Image.new("L", (length, height), 255)
    draw = ImageDraw.Draw(mask)
    for y in range(top):
        draw.line((0, y, length, y), fill=round(255 * y / top))
    for y in range(bottom):
        draw.line((0, height - y - 1, length, height - y - 1), fill=round(255 * y / bottom))
    return mask
