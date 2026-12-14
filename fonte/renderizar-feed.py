from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw, ImageOps


WORK = Path(__file__).resolve().parent
LAYOUT = run_path(str(WORK / "diagramar.py"))
FONT = LAYOUT["font"]
INK = "#27211E"
RED = "#BC102B"
WINE = "#8F343A"
GOLD = "#916536"
WIDTH, HEIGHT = (1080, 1350)
MARGIN = 104
LANCZOS = Image.Resampling.LANCZOS
OFFERS = {
    "O05": ("15/12", "100", "R$", "Em compras de R$ 600", "R$ 600", 226),
    "O06": ("17/12", "50", "%", "Na compra de uma película Zeus.", "película Zeus", 245),
    "O07": ("19/12", "70", "R$", "Em compras de R$ 300", "R$ 300", 241),
}


def header(art, centered):
    draw = ImageDraw.Draw(art)
    x = WIDTH // 2 if centered else MARGIN
    anchor = "mt" if centered else "lt"
    draw.text((x, 73), "Promoção de Natal", fill=INK, font=FONT(42, True), anchor=anchor)
    draw.text((x, 129), "TechMoove", fill=GOLD, font=FONT(30, True), anchor=anchor)
    LAYOUT["spruce"](draw, (1081, -1), (884, 49), dark=False)
    LAYOUT["spruce"](draw, (1086, 15), (1007, 94), dark=False)
    LAYOUT["bauble"](draw, 1016, 121, 24, GOLD, hangs_from=37)
    LAYOUT["bauble"](draw, 964, 76, 12, GOLD, wine=True, hangs_from=28)
    LAYOUT["sparkle"](draw, 963, 124, 8, GOLD)


def monetary(art, digits, symbol, size):
    draw = ImageDraw.Draw(art)
    figure_y = 194
    mark = FONT(71, True)
    unit_width = draw.textlength(symbol, font=mark)
    digits_x = MARGIN + unit_width + 9
    draw.text((MARGIN, 242), symbol, font=mark, fill=RED, anchor="lt")
    LAYOUT["raised_digits"](art, digits, digits_x, figure_y, size, dark=False)
    joint_x = round(digits_x + draw.textlength(digits, font=FONT(size, True)) + 28)
    draw.line((joint_x, 225, joint_x, 309), fill=WINE, width=3)
    draw.text((joint_x + 22, 230), "de desconto", font=FONT(42, True), fill=INK, anchor="lt")
    draw.text((joint_x + 22, 282), "na capa", font=FONT(36), fill=INK, anchor="lt")
    LAYOUT["divider"](draw, 385, WINE, length=86)


def percentage(art, digits, symbol, size):
    draw = ImageDraw.Draw(art)
    main_font, unit_font = FONT(size, True), FONT(104, True)
    numeral_w = draw.textlength(digits, font=main_font)
    offset = (WIDTH - numeral_w - draw.textlength(symbol, font=unit_font) - 12) / 2
    LAYOUT["raised_digits"](art, digits, offset, 183, size, dark=False)
    LAYOUT["raised_digits"](art, symbol, offset + numeral_w + 12, 214, unit_font.size, dark=False)
    draw.text((WIDTH // 2, 382), "de desconto na capa", font=FONT(43, True), fill=INK, anchor="mt")


def render(post_id, source):
    _, digits, symbol, condition, emphasis, size = OFFERS[post_id]
    centered = symbol == "%"
    with Image.open(source) as reference:
        art = ImageOps.fit(reference.convert("RGB"), (WIDTH, HEIGHT), method=LANCZOS)
    header(art, centered)
    draw = ImageDraw.Draw(art)
    if centered:
        percentage(art, digits, symbol, size)
        LAYOUT["condition"](draw, condition, emphasis, 483, INK, center=True, size=39)
    else:
        monetary(art, digits, symbol, size)
        LAYOUT["condition"](draw, condition, emphasis, 451, INK, size=42)
        LAYOUT["lines"](draw, "em produtos ou serviços.", 465, 35, INK)
    LAYOUT["lines"](draw, "Capas TechMoove para as famílias iPhone 14 e iPhone 15.",
                    530 if centered else 529, 29, INK, center=centered)
    return art
