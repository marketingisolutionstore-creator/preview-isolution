"""Recompõe materiais de Natal com as fotos e a diagramação recuperadas."""

from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "midia"
ARTS = ROOT / "artes"
FEED_LAYOUT = run_path(str(Path(__file__).with_name("renderizar-feed.py")))
FEED = FEED_LAYOUT["render"]
STORIES = run_path(str(Path(__file__).with_name("renderizar-stories.py")))["render"]
OFFERS = {
    "70": ("R$ 70", "Em compras de R$ 300\nem produtos ou serviços."),
    "100": ("R$ 100", "Em compras de R$ 600\nem produtos ou serviços."),
    "50": ("50%", "Na compra de uma película Zeus."),
}
SCENES = {
    7: [("70", "O01-feed-marfim-foto-base.png", 490), ("70", "O01-story-marfim-foto-base.png", 0)],
    10: [("70", "O01-story-marfim-foto-base.png", 0)],
    12: [("100", "story-foto-base-azul-creme.png", 0)],
    13: [("70", "O01-feed-marfim-foto-base.png", 490), ("70", "O07-feed-foto-base.png", 510)],
    14: [("50", "11dez-story-1-foto-base.png", 57)],
    15: [("100", "story-foto-base-trio.png", 0), ("100", "story-foto-base-azul-creme.png", 0)],
    16: [("70", "O01-feed-marfim-foto-base.png", 515)],
    17: [("50", "11dez-story-2-foto-base.png", 0), ("50", "O03-feed-marfim-foto-base.png", 478)],
    18: [("100", "story-foto-base-marinho-creme.png", 0)],
    19: [("70", "O01-feed-marfim-foto-base.png", 490), ("70", "O01-story-marfim-foto-base.png", 99)],
    20: [("50", "11dez-story-2-foto-base.png", 56)],
    21: [("100", "O05-feed-foto-base.png", 520), ("100", "story-foto-base-marinho-creme.png", 0)],
    22: [("70", "O07-feed-foto-base.png", 510)],
    23: [("50", "O06-feed-foto-base.png", 520), ("50", "11dez-story-2-foto-base.png", 56)],
    24: [("100", "story-foto-base-trio.png", 0)],
    25: [("70", "O01-story-marfim-foto-base.png", 0), ("50", "11dez-story-1-foto-base.png", 52)],
}
FEED_SOURCES = {
    "O04": ("O07", "O01-feed-marfim-foto-base.png"),
    "O05": ("O05", "O05-feed-foto-base.png"),
    "O06": ("O06", "O06-feed-foto-base.png"),
    "O07": ("O07", "O07-feed-foto-base.png"),
    "O08": ("O05", "O05-feed-foto-base.png"),
    "O09": ("O06", "O03-feed-marfim-foto-base.png"),
}


def story_text(discount, companion):
    amount, condition = OFFERS[discount]
    lines = ["Promoção de Natal · TechMoove"]
    if companion:
        lines.append("Já está no nosso feed.")
    lines.extend([
        f"{amount} de desconto na capa",
        condition,
        "Capas TechMoove para as famílias\niPhone 14 e iPhone 15.",
    ])
    if not companion:
        lines.append("Fale com a iSolution no WhatsApp.")
    return {"texto": "\n\n".join(lines)}


def save(art, name, size):
    dest = ARTS / name
    if not dest.exists():
        art.save(dest, compress_level=5)
    with Image.open(dest) as file:
        assert file.size == size, name
        file.verify()
    print(name)


def offers_summary():
    with Image.open(MEDIA / "O01-feed-marfim-foto-base.png") as source:
        art = ImageOps.fit(source.convert("RGB"), (1080, 1350), Image.Resampling.LANCZOS)
    FEED_LAYOUT["header"](art, False)
    draw = ImageDraw.Draw(art)
    draw.text((104, 184), "Descontos nas capinhas",
              font=FEED_LAYOUT["FONT"](47, True), fill=FEED_LAYOUT["INK"], anchor="lt")
    for y, offer in zip((276, 361, 446), ("70", "100", "50")):
        amount, condition = OFFERS[offer]
        amount_font = FEED_LAYOUT["FONT"](48, True)
        if offer == "50":
            top = y + amount_font.getbbox(amount, anchor="lm")[1]
            FEED_LAYOUT["LAYOUT"]["raised_digits"](art, amount, 104, top, amount_font.size, dark=False)
        else:
            draw.text((104, y), amount, font=amount_font, fill=FEED_LAYOUT["RED"], anchor="lm")
        draw.text((344, y), condition.replace("\n", " "), font=FEED_LAYOUT["FONT"](28),
                  fill=FEED_LAYOUT["INK"], anchor="lm")
    draw.text((104, 524), "Capas TechMoove para as famílias iPhone 14 e iPhone 15.",
              font=FEED_LAYOUT["FONT"](27), fill=FEED_LAYOUT["INK"], anchor="lt")
    return art


def main():
    ARTS.mkdir(exist_ok=True)
    for post, (template, source) in FEED_SOURCES.items():
        save(FEED(template, MEDIA / source), f"{post}-feed.png", (1080, 1350))
    save(offers_summary(), "O10-feed.png", (1080, 1350))
    for day, scenes in SCENES.items():
        for index, (discount, photo, shift) in enumerate(scenes, 1):
            companion = len(scenes) == 2 and index == 1
            art = STORIES(story_text(discount, companion), MEDIA / photo, shift)
            save(art, f"2026-12-{day:02d}-story-{index}.png", (1080, 1920))


if __name__ == "__main__":
    main()
