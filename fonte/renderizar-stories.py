"""Diagrama as dez artes de Natal previstas de 14 a 20 de dezembro."""

from functools import lru_cache
from pathlib import Path
from runpy import run_path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps, ImageStat


WORK = Path(__file__).resolve().parent
STYLE = run_path(str(WORK / "diagramar.py"))
FONT, LINES = STYLE["font"], STYLE["lines"]
SIZE = (1080, 1920)
LANCZOS = Image.Resampling.LANCZOS
INK = "#29211D"
RUBY = "#B91732"
GOLD = "#9B7046"



@lru_cache
def stock_photo(filename, shift):
    with Image.open(filename) as source:
        art = source.convert("RGB")
    if not shift and art.height > art.width:
        return ImageOps.fit(art, SIZE, LANCZOS)
    height = round(art.height * SIZE[0] / art.width)
    art = ImageOps.fit(art, (SIZE[0], max(height, SIZE[1] - shift)), LANCZOS)
    upper = tuple(round(value) for value in ImageStat.Stat(art.crop((60, 0, 1020, 65))).median)
    result = Image.new("RGB", SIZE, upper)
    mask = STYLE["fade"](SIZE[0], art.height, top=150)
    result.paste(art, (0, shift), mask)
    return result


def festive_detail(art, variant):
    overlay = Image.new("RGBA", art.size)
    draw = ImageDraw.Draw(overlay)
    STYLE["spruce"](draw, (1080, 8), (859, 67), dark=False)
    STYLE["spruce"](draw, (1086, 43), (962, 122), dark=False)
    STYLE["bauble"](draw, 965, 164, 25, GOLD, wine=variant, hangs_from=86)
    STYLE["bauble"](draw, 1032, 200, 32, GOLD, hangs_from=94)
    STYLE["sparkle"](draw, 1015, 269, 12, GOLD)
    STYLE["sparkle"](draw, 902, 125, 8, GOLD)
    art.paste(overlay, (0, 0), overlay)


def amount(art, value, y, size):
    """Usa relevo escarlate com sombra de contato, sem apagar a face das cifras."""
    money = value.startswith("R$")
    digits = value.removeprefix("R$ ").removesuffix("%")
    symbol = "R$" if money else "%"
    figure = FONT(size, True)
    unit = FONT(round(size * 0.39), True)
    width = round(figure.getlength(digits))
    marker = round(unit.getlength(symbol))
    start = round((SIZE[0] - width - marker - 14) / 2)
    x = start + marker + 14 if money else start
    unit_x = start if money else x + width + 14
    unit_y = y + round(size * 0.14)
    if money:
        ImageDraw.Draw(art).text((unit_x, unit_y), symbol, font=unit, anchor="lt", fill=RUBY)
    raised_text(art, digits, x, y, size)
    if not money:
        raised_text(art, symbol, unit_x, unit_y, unit.size)


def raised_text(art, text, x, y, size):
    face = FONT(size, True)
    width = round(face.getlength(text))
    pad, depth = 37, round(size * 0.058)
    _, _, _, height = face.getbbox(text, anchor="lt")
    mask = Image.new("L", (width + 2 * pad, height + 2 * pad))
    ImageDraw.Draw(mask).text((pad, pad), text, font=face, anchor="lt", fill=255)
    position = (x - pad, y - pad)
    region = (*position, position[0] + mask.width, position[1] + mask.height)
    shadow = ImageChops.offset(mask, depth + 3, depth + 7).filter(ImageFilter.GaussianBlur(8))
    art.paste("#682638", region, shadow.point(lambda value: value // 4))
    for step in range(depth, 0, -1):
        art.paste("#851329", region, ImageChops.offset(mask, round(step * .70), step))
    paint = Image.new("RGB", mask.size)
    draw = ImageDraw.Draw(paint)
    upper, lower = (246, 50, 69), (190, 15, 43)
    for row in range(paint.height):
        progress = max(0, min(1, (row - pad) / height))
        draw.line((0, row, paint.width, row), fill=tuple(round(a + (b - a) * progress) for a, b in zip(upper, lower)))
    art.paste(paint, position, mask)
    art.paste("#FF8790", region, ImageChops.subtract(mask, ImageChops.offset(mask, 3, 3)))
    art.paste("#AB1530", region, ImageChops.subtract(mask, ImageChops.offset(mask, -2, -2)))


def center(draw, text, y, size, *, bold=False, color=INK, spacing=None):
    return LINES(draw, text, y, size, color, bold=bold, center=True, spacing=spacing)


def render(story, image_path, shift):
    blocks = story["texto"].strip().split("\n\n")
    label = blocks[0]
    linked = blocks[1] == "Já está no nosso feed."
    if linked:
        call, headline, condition, models = blocks[1:]
        money, rest = headline.split(" de desconto", 1)
        subtitle = "de desconto" + rest.replace("\n", " ")
    else:
        headline, condition, models, cta = blocks[1:]
        money, subtitle = headline.split(" de desconto ", 1)
        subtitle = "de desconto " + subtitle
    assert money in {"R$ 70", "R$ 100", "50%"}
    assert "Natal" in label and "iPhone 14 e iPhone 15" in models

    art = stock_photo(image_path, shift).copy()
    festive_detail(art, linked)
    draw = ImageDraw.Draw(art)
    center(draw, label.upper(), 156, 31, bold=True)
    if linked:
        center(draw, call, 221, 50, bold=True)
    y = 323 if linked else 269
    size = (235 if money == "R$ 100" else 254) if linked else (264 if money == "R$ 100" else 280)
    amount(art, money, y, size)
    sub_y = y + round(size * .81) + 17
    center(draw, subtitle, sub_y, 44, bold=True)
    style_y = sub_y + 73
    STYLE["divider"](draw, style_y, GOLD, center=True, length=90)
    condition_y = style_y + 34
    center(draw, condition, condition_y, 38, spacing=46)
    models_y = condition_y + 46 * len(condition.splitlines()) + 20
    center(draw, models, models_y, 31, spacing=39)
    if not linked:
        center(draw, cta, models_y + 96, 27, bold=True)
    return art
