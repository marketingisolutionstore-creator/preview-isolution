"""Recompõe os Stories TechMoove de 9 e 11 de dezembro a partir das fotos originais.

A diagramação veio do script renderizar.py e do histórico de diagramar.py
da campanha. Os caminhos foram adaptados para a estrutura recuperada.
"""

from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw, ImageOps


WORK = Path(__file__).resolve().parents[1]
typography = run_path(str(Path(__file__).with_name("diagramar.py")))
WIDTH = typography["WIDTH"]
MARGIN = typography["MARGIN"]
MEASURE = typography["MEASURE"]
font = typography["font"]
lines = typography["lines"]
divider = typography["divider"]
condition = typography["condition"]
raised_digits = typography["raised_digits"]

INK = "#292522"
WHITE = "#F7F1E9"
WINE = "#7B3935"
GOLD = "#F1C88D"
HOLIDAY_LABEL = "Promoção de Natal  ·  TechMoove"

OFFER_COPY = {
    "2026-12-09": {
        "slug": "techmoove-100", "amount": "R$ 100", "dark": True,
        "purchase": "Em compras de R$ 600\nem produtos ou serviços.",
    },
    "2026-12-11": {
        "slug": "techmoove-zeus", "amount": "50%", "dark": False,
        "purchase": "Na compra de uma película Zeus.",
    },
}
COMPATIBILITY = "Capas TechMoove para as famílias\niPhone 14 e iPhone 15."
HEADER = "Já está no nosso feed."
CTA = "Toque no link e fale\ncom a @isolution no WhatsApp."


def discount(art, amount, detail, y, size, ink, accent, *, dark, center=False, gap=28):
    draw = ImageDraw.Draw(art)
    reais = amount.startswith("R$")
    digits = amount.removeprefix("R$ ").removesuffix("%")
    symbol = "R$" if reais else "%"
    figure = font(size, True)
    unit = font(round(size * 0.43), True)
    caption = font(46, True)
    qualifier = font(34)
    detail_width = max(draw.textlength("de desconto", font=caption),
                       draw.textlength(detail, font=qualifier))
    figure_width = draw.textlength(digits, font=figure)
    unit_width = draw.textlength(symbol, font=unit)
    amount_width = figure_width + unit_width + 7
    width = amount_width + gap * 2 + detail_width
    assert width <= MEASURE
    x = round((WIDTH - width) / 2) if center else MARGIN
    unit_x = x if reais else x + figure_width + 7
    digit_x = x + unit_width + 7 if reais else x
    unit_y = y + round(size * 0.16)
    if reais:
        draw.text((unit_x, unit_y), symbol, fill=accent, font=unit, anchor="lt")
    else:
        raised_digits(art, symbol, unit_x, unit_y, unit.size, dark=dark)
    raised_digits(art, digits, digit_x, y, size, dark=dark)

    top = y + round(size * 0.37) - 28
    joint = round(x + amount_width + gap)
    draw.line((joint, top, joint, top + 84), fill=accent, width=3)
    draw.text((joint + gap, top), "de desconto", fill=ink, font=caption, anchor="lt")
    draw.text((joint + gap, top + 51), detail, fill=ink, font=qualifier, anchor="lt")


def offer_terms(draw, text, y, ink, *, center=False):
    purchase, models = text.split("\n\n")
    if "película Zeus" in purchase:
        condition(draw, purchase, "película Zeus", y + 34, ink, center=center, size=42)
        lines(draw, models, y + 82, 37, ink, center=center, spacing=44)
        return
    first, second = purchase.split("\n")
    paid = first[first.index("R$"):]
    condition(draw, first, paid, y + 35, ink, center=center, size=43)
    lines(draw, second, y + 48, 40, ink, center=center)
    lines(draw, models, y + 112, 37, ink, center=center, spacing=44)


def render(photo, offer, slot):
    with Image.open(photo) as original:
        art = ImageOps.fit(original.convert("RGB"), (1080, 1920), method=Image.Resampling.LANCZOS)
    dark = offer["dark"]
    ink, accent = (WHITE, GOLD) if dark else (INK, WINE)
    center = slot == 5
    draw = ImageDraw.Draw(art)
    lines(draw, HOLIDAY_LABEL, 170, 34, ink, bold=True, center=center)
    lines(draw, HEADER, 238, 62, ink, bold=True, center=center)
    discount(art, offer["amount"], "na capa TechMoove.", 339, 167, ink, accent, dark=dark, center=center)
    divider(draw, 517, accent, center=center, length=115)
    terms = offer["purchase"] + "\n\n" + COMPATIBILITY
    offer_terms(draw, terms, 550, ink, center=center)
    if slot == 6:
        lines(draw, CTA, 773, 42, ink, bold=True, spacing=52)
    return art


def main():
    folder = WORK / "artes"
    folder.mkdir(parents=True, exist_ok=True)
    for date, offer in OFFER_COPY.items():
        day = date[-2:]
        for index, slot in enumerate((5, 6), 1):
            photo = WORK / "midia" / f"{day}dez-story-{index}-foto-base.png"
            filename = f"{date}-story-{index}.png"
            art = render(photo, offer, slot)
            art.save(folder / filename, compress_level=3)


if __name__ == "__main__":
    main()
