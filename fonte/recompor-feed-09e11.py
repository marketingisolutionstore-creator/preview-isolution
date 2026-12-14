"""Recompõe os feeds de 9 e 11 de dezembro com a diagramação recuperada."""

from io import BytesIO
from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parents[1]
LAYOUT = run_path(str(Path(__file__).with_name("diagramar.py")))
WIDTH, HEIGHT = 1080, 1350
MARGIN = LAYOUT["MARGIN"]
RESAMPLE = Image.Resampling.LANCZOS
FONT = LAYOUT["font"]
MODELS = "Capas TechMoove para as famílias iPhone 14 e iPhone 15."


def reserve_space_above_product(art):
    # A arte de R$ 100 usava a foto reduzida a 93% para abrir espaço ao texto.
    photo = art.resize((round(WIDTH * 0.93), round(HEIGHT * 0.93)), RESAMPLE)
    height = photo.height
    left = (WIDTH - photo.width) // 2
    right = WIDTH - photo.width - left
    framed = Image.new("RGB", (WIDTH, height))
    edge = photo.crop((0, 0, left // 2, height))
    framed.paste(ImageOps.mirror(edge).resize((left, height), RESAMPLE), (0, 0))
    framed.paste(photo, (left, 0))
    edge = photo.crop((photo.width - right // 2, 0, photo.width, height))
    framed.paste(ImageOps.mirror(edge).resize((right, height), RESAMPLE), (left + photo.width, 0))

    top = HEIGHT - height
    art.paste(framed.crop((0, 0, WIDTH, 1)).resize((WIDTH, top)), (0, 0))
    art.paste(framed, (0, top))


def ornaments(art, dark):
    overlay = Image.new("RGBA", art.size)
    draw = ImageDraw.Draw(overlay)
    gold = "#E8C18D" if dark else "#9D6D40"
    LAYOUT["spruce"](draw, (1056, -4), (780, 73), dark=dark)
    LAYOUT["spruce"](draw, (1075, 5), (912, 129), dark=dark)
    LAYOUT["spruce"](draw, (1087, 44), (1033, 165), dark=dark)
    LAYOUT["bauble"](draw, 863, 171, 29, gold, wine=True, hangs_from=64)
    LAYOUT["bauble"](draw, 986, 223, 48, gold, hangs_from=99)
    for x, y, size in ((806, 146, 11), (928, 193, 11), (1042, 142, 10),
                       (910, 265, 7), (1034, 283, 14), (934, 310, 9)):
        LAYOUT["sparkle"](draw, x, y, size, gold)
    art.paste(overlay, (0, 0), overlay)


def discount(art, digits, symbol, ink, accent, dark):
    draw = ImageDraw.Draw(art)
    size = 199
    y = 163
    gap = 20
    unit = FONT(round(size * 0.43), True)
    caption = FONT(46, True)
    qualifier = FONT(34)
    figure_width = draw.textlength(digits, font=FONT(size, True))
    unit_width = draw.textlength(symbol, font=unit)
    amount_width = figure_width + unit_width + 7
    text_width = max(draw.textlength("de desconto", font=caption),
                     draw.textlength("na capa", font=qualifier))
    assert amount_width + gap * 2 + text_width <= WIDTH - 2 * MARGIN

    is_value = symbol == "R$"
    unit_x = MARGIN if is_value else MARGIN + figure_width + 7
    digits_x = MARGIN + unit_width + 7 if is_value else MARGIN
    unit_y = y + round(size * 0.16)
    if is_value:
        draw.text((unit_x, unit_y), symbol, fill=accent, font=unit, anchor="lt")
    else:
        LAYOUT["raised_digits"](art, symbol, unit_x, unit_y, unit.size, dark=dark)
    LAYOUT["raised_digits"](art, digits, digits_x, y, size, dark=dark)

    top = y + round(size * 0.37) - 28
    joint = round(MARGIN + amount_width + gap)
    draw.line((joint, top, joint, top + 84), fill=accent, width=3)
    draw.text((joint + gap, top), "de desconto", fill=ink, font=caption, anchor="lt")
    draw.text((joint + gap, top + 51), "na capa", fill=ink, font=qualifier, anchor="lt")


def render(source, digits, symbol):
    with Image.open(source) as photo:
        art = ImageOps.fit(photo.convert("RGB"), (WIDTH, HEIGHT), method=RESAMPLE)
    dark = symbol == "R$"
    if dark:
        reserve_space_above_product(art)
    ornaments(art, dark)
    draw = ImageDraw.Draw(art)
    ink, accent = ("#F7F1E9", "#F1C88D") if dark else ("#292522", "#7B3935")
    LAYOUT["lines"](draw, "Promoção de Natal  ·  TechMoove", 69, 36, ink, bold=True)
    discount(art, digits, symbol, ink, accent, dark)
    LAYOUT["divider"](draw, 349, accent, length=127)

    if dark:
        LAYOUT["condition"](draw, "Em compras de R$ 600", "R$ 600", 405, ink, size=42)
        LAYOUT["lines"](draw, "em produtos ou serviços.", 415, 35, ink)
        models_y = 467
    else:
        LAYOUT["condition"](draw, "Na compra de uma película Zeus.", "película Zeus", 405, ink, size=42)
        models_y = 428
    LAYOUT["lines"](draw, MODELS, models_y, 31, ink)
    return art


def main():
    offers = (
        ("O02", "O02-feed-foto-base.png", "100", "R$"),
        ("O03", "O03-feed-marfim-foto-base.png", "50", "%"),
    )
    for offer, source, digits, symbol in offers:
        destination = ROOT / "artes" / f"{offer}-feed.png"
        art = render(ROOT / "midia" / source, digits, symbol)
        with BytesIO() as output:
            art.save(output, format="PNG", compress_level=3)
            content = output.getvalue()
        try:
            with destination.open("xb") as file:
                file.write(content)
        except FileExistsError:
            if destination.read_bytes() != content:
                raise
        with Image.open(destination) as file:
            assert file.size == (WIDTH, HEIGHT) and file.mode == "RGB", destination
            file.verify()
        print(destination.name)


if __name__ == "__main__":
    main()
