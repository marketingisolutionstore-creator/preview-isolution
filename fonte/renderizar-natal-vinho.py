"""Renderiza as artes do Natal iSolution de 10 a 25/12."""

import json
from functools import lru_cache
from pathlib import Path
from random import Random
from runpy import run_path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "midia" / "natal-vinho"
OUTPUT = ROOT / "artes" / "natal-vinho"
CASE_SCENES = json.loads(Path(__file__).with_name("cenas-capinhas-natal.json").read_text(encoding="utf-8-sig"))
CASE_CONTOURS = json.loads(Path(__file__).with_name("contornos-capinhas-natal.json").read_text(encoding="utf-8"))
STYLE = run_path(str(Path(__file__).with_name("diagramar.py")))
FONT = STYLE["font"]
WIDTH = 1080
CENTER = WIDTH // 2
RESAMPLE = Image.Resampling.LANCZOS
CREAM = "#FFF2DE"
GOLD = "#FFD28C"
SECONDARY = "#E7CFC7"
FLOOR = "#190911"
BUBBLE = "#28101D"
BUTTON = "#176346"
CTA = "Fale com a gente pelo WhatsApp"
COMPATIBILITY = "Capas para as famílias iPhone 14 e iPhone 15."
OFFERS = {
    "70": ("R$", "Em compras de", "R$ 300", "em produtos ou serviços."),
    "100": ("R$", "Em compras de", "R$ 600", "em produtos ou serviços."),
    "50": ("%", "Na compra de uma", "película Zeus.", ""),
}


@lru_cache(maxsize=1)
def wordmark():
    with Image.open(ASSETS / "natal-isolution.png") as image:
        return image.convert("RGBA")


@lru_cache(maxsize=1)
def greenery():
    with Image.open(ASSETS / "pinheiro.png") as image:
        branch = image.convert("RGBA")
    return branch.crop(branch.getchannel("A").point(lambda alpha: 255 if alpha >= 96 else 0).getbbox())


def add_greenery(canvas):
    top = ImageOps.contain(greenery(), (350, 225), RESAMPLE)
    lower = ImageOps.contain(ImageOps.mirror(greenery()).rotate(25, resample=Image.Resampling.BICUBIC, expand=True),
                              (235, 280), RESAMPLE)
    canvas.paste(top, (WIDTH - top.width + 48, -39), top)
    canvas.paste(lower, (-107, canvas.height - 198), lower)


def scene(name, *, feed):
    spec = CASE_SCENES["cenas"][name]
    scale = 4 if spec.get("contorno_suave") else 1
    with Image.open(ASSETS / "capinhas-10dez" / spec["arquivo"]) as image:
        backdrop = ImageOps.fit(image.convert("RGB"), (WIDTH, 1920), RESAMPLE)
        foreground = Image.new("L", (image.width * scale, image.height * scale))
    mask_draw = ImageDraw.Draw(foreground)

    def draw_contour(points, color):
        vertices = [(round(x * scale), round(y * scale)) for x, y in points]
        mask_draw.polygon(vertices, fill=color)

    for exterior, *camera_openings in CASE_CONTOURS[name]:
        draw_contour(exterior, 255)
        for opening in camera_openings:
            draw_contour(opening, 0)
    if scale == 1:
        foreground = foreground.filter(ImageFilter.MaxFilter(3))
    foreground = ImageOps.fit(foreground, (WIDTH, 1920), RESAMPLE)
    height = 1350 if feed else 1920
    shift = spec["deslocamento"]["feed" if feed else "story"]
    canvas = Image.new("RGB", (WIDTH, height), FLOOR)
    canvas.paste(backdrop, (0, -shift))
    fade_start, fade_end = (985, 1215) if feed else (1300, 1565)
    fade = Image.new("L", (1, height - fade_start))
    ramp = [min(1, row / (fade_end - fade_start)) for row in range(fade.height)]
    fade.putdata([round(255 * pos * pos * (3 - 2 * pos)) for pos in ramp])
    canvas.paste(FLOOR, (0, fade_start, WIDTH, height), fade.resize((WIDTH, fade.height)))
    add_greenery(canvas)
    return canvas, foreground.crop((0, shift, WIDTH, height + shift))


def ornaments(draw, variant, *, feed):
    random = Random(174 + variant)
    for side in range(2):
        for _ in range(11):
            x = random.randint(27, 60)
            if side:
                x = WIDTH - x
            y = random.randint(150, 405 if feed else 680)
            r = random.choice((2, 3, 4))
            draw.ellipse((x - r, y - r, x + r, y + r), fill=random.choice(("#8C4830", "#B77940", "#D89D5B")))
    for x, y in ((66, 212), (1027, 333)) if feed else ((69, 336), (1027, 457)):
        STYLE["sparkle"](draw, x, y, 10, "#DDA764")


def text(draw, value, y, size, color=CREAM, *, x=CENTER, anchor="mt", bold=False):
    face = FONT(size, bold)
    start, _, end, _ = draw.textbbox((x, y), value, font=face, anchor=anchor)
    assert 65 <= start and end <= WIDTH - 65, value
    draw.text((x, y), value, font=face, fill=color, anchor=anchor)


def headline(canvas, draw, foreground, *, feed, product_top=None):
    brand = ImageOps.contain(wordmark(), (284, 66) if feed else (328, 80), RESAMPLE)
    canvas.paste(brand, (CENTER - brand.width // 2, 41 if feed else 130), brand)
    face = FONT(147 if feed else 158, True)
    height = face.getbbox("PROMO", anchor="mt")[3]
    if product_top is None:
        product_top = foreground.getbbox()[1]
    last_y = product_top + (48 if feed else 60) - height
    gap = height + 9
    first_y = last_y - gap * (1 if feed else 2)
    super_y = first_y - (45 if feed else 53)
    super_size, step = (36, 45) if feed else (48, 57)
    for index, letter in enumerate("SUPER"):
        text(draw, letter, super_y, super_size, bold=True, x=CENTER + (index - 2) * step)
    star_y = super_y + round(super_size * .36)
    for side in (-1, 1):
        STYLE["sparkle"](draw, CENTER + side * step * 3, star_y, 9 if feed else 12, GOLD)
    draw.text((CENTER, first_y), "PROMO", font=face, fill="#FFD288", anchor="mt")
    outline_y = last_y if feed else last_y - gap
    promo_row(canvas, foreground, face, height, outline_y, "#DCAD7E", outline=True)
    if not feed:
        promo_row(canvas, foreground, face, height, last_y, "#DEA058")


def promo_row(canvas, foreground, face, height, y, color, *, outline=False):
    stroke = 4 if outline else 0
    mask = Image.new("L", (WIDTH, height + stroke * 2 + 1))
    ImageDraw.Draw(mask).text((CENTER, stroke), "PROMO", font=face, anchor="mt", fill=0 if outline else 255,
                              stroke_width=stroke, stroke_fill=255)
    bounds = (0, y - stroke, WIDTH, y - stroke + mask.height)
    visible = ImageChops.multiply(mask, ImageOps.invert(foreground.crop(bounds)))
    canvas.paste(color, bounds, visible)


def amount(canvas, offer, y, size, *, center):
    symbol = OFFERS[offer][0]
    numeral = FONT(size, True).getlength(offer)
    unit_size = round(size * .47)
    unit = FONT(unit_size, True).getlength(symbol)
    gap = round(size * .07)
    x = round(center - (numeral + unit + gap) / 2 - 4)
    if symbol == "%":
        STYLE["raised_digits"](canvas, offer, x, y, size, dark=True)
        STYLE["raised_digits"](canvas, symbol, round(x + numeral + gap), y + round(size * .09), unit_size, dark=True)
    else:
        STYLE["raised_digits"](canvas, symbol, x, y + round(size * .29), unit_size, dark=True)
        STYLE["raised_digits"](canvas, offer, round(x + unit + gap), y, size, dark=True)


def offer_bubble(draw, top, bottom):
    edge = "#C38F61"
    draw.rounded_rectangle((77, top, 1003, bottom), radius=36, fill=BUBBLE, outline=edge, width=2)
    points = ((CENTER - 22, top + 2), (CENTER, top - 18), (CENTER + 22, top + 2))
    draw.polygon(points, fill=BUBBLE)
    draw.line(points, fill=edge, width=2)


def whatsapp_button(draw, top, *, feed):
    height = 63 if feed else 75
    size = 32 if feed else 37
    face = FONT(size, True)
    width = round(face.getlength(CTA)) + 96
    left = CENTER - width // 2
    draw.rounded_rectangle((left, top, left + width, top + height), radius=height // 2, fill=BUTTON)
    draw.text((CENTER, top + height / 2), CTA, font=face, fill="white", anchor="mm")


def summary(canvas, draw, top):
    text(draw, "Descontos nas capas TechMoove", top + 27, 39, bold=True)
    for x in (389, 691):
        draw.line((x, top + 89, x, top + 228), fill="#74505A", width=2)
    for offer, center in (("70", 238), ("100", CENTER), ("50", 842)):
        amount(canvas, offer, top + 86, 88, center=center)
        _, intro, condition, detail = OFFERS[offer]
        text(draw, intro, top + 166, 25, SECONDARY, x=center)
        text(draw, condition, top + 199, 30, x=center, bold=True)
        if detail:
            text(draw, detail, top + 236, 22, SECONDARY, x=center)
    text(draw, COMPATIBILITY, top + 271, 28, SECONDARY)


def offer_details(canvas, draw, offer, top, *, feed):
    text(draw, "Capas TechMoove", top + 27, 39 if feed else 43, bold=True)
    split = 530
    draw.line((split, top + 96, split, top + 229), fill="#74505A", width=2)
    amount(canvas, offer, top + 88, 145 if feed else 150, center=314)
    text(draw, "DE DESCONTO", top + 215, 25, GOLD, x=314, bold=True)

    _, intro, condition, detail = OFFERS[offer]
    condition_center = 757
    if detail:
        text(draw, intro, top + 91, 30, SECONDARY, x=condition_center)
        text(draw, condition, top + 129, 53 if feed else 57, x=condition_center, bold=True)
        text(draw, detail, top + 192, 28, SECONDARY, x=condition_center)
    else:
        text(draw, intro, top + 119, 30, SECONDARY, x=condition_center)
        text(draw, condition, top + 160, 41 if feed else 44, x=condition_center, bold=True)
    text(draw, COMPATIBILITY, top + (258 if feed else 273), 30 if feed else 32, SECONDARY)


def render(offer, scene_name, variant, *, feed, story_file=None):
    canvas, foreground = scene(scene_name, feed=feed)
    product_top = CASE_SCENES["cenas"][scene_name].get("topo_produto")
    adjustment = CASE_SCENES.get("ajustes_stories", {}).get(story_file)
    if adjustment:
        product_top = product_top if product_top is not None else foreground.getbbox()[1]
        if "cena" in adjustment:
            canvas, foreground = scene(adjustment["cena"], feed=False)
        contour_box = tuple(adjustment["area_contorno"])
        mask_scale = 4
        mask = Image.new("L", (canvas.width * mask_scale, canvas.height * mask_scale))
        contour_draw = ImageDraw.Draw(mask)
        for exterior, *openings in CASE_CONTOURS[adjustment["contorno"]]:
            for polygon, value in [(exterior, 255), *((hole, 0) for hole in openings)]:
                contour_draw.polygon([(round(x * mask_scale), round(y * mask_scale)) for x, y in polygon],
                                     fill=value)
        foreground.paste(mask.resize(canvas.size, RESAMPLE).crop(contour_box), contour_box)
    draw = ImageDraw.Draw(canvas)
    ornaments(draw, variant, feed=feed)
    headline(canvas, draw, foreground, feed=feed, product_top=product_top)
    top, bottom = (935, 1321) if feed else (1284, 1711)
    offer_bubble(draw, top, bottom)
    button_top = bottom - (83 if feed else 97)
    if offer == "resumo":
        summary(canvas, draw, top)
        button_top += 8
    else:
        offer_details(canvas, draw, offer, top, feed=feed)
    whatsapp_button(draw, button_top, feed=feed)
    return canvas


def offer_from(text):
    return next(code for marker, code in (("50%", "50"), ("R$ 100", "100"), ("R$ 70", "70")) if marker in text)


def write(art, path):
    art.save(path, compress_level=5)
    with Image.open(path) as saved:
        assert saved.size == art.size and saved.mode == "RGB", path
        saved.verify()


def main():
    source = (ROOT / "dados.js").read_text(encoding="utf-8").split("=", 1)[1].strip().removesuffix(";")
    schedule = json.loads(source)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    feed_count, story_count = 0, 0
    for date, day in schedule.items():
        scenes = CASE_SCENES["datas"].get(date)
        if not scenes or day.get("published"):
            continue
        variant = int(date[-2:])
        if len(scenes) != len(day["stories"]):
            raise ValueError(f"O número de cenas de {date} deve corresponder ao número de Stories promocionais.")
        if day["offer"]:
            feed = day["feed"]
            offer = "resumo" if date == "2026-12-25" else offer_from(feed["title"])
            write(render(offer, scenes[0], variant, feed=True), OUTPUT / Path(feed["art"]).name)
            feed_count += 1
        for story, scene_name in zip(day["stories"], scenes):
            offer = offer_from(story["title"])
            story_file = Path(story["art"]).name
            write(render(offer, scene_name, variant, feed=False, story_file=story_file), OUTPUT / story_file)
            story_count += 1
    print(f"{feed_count} posts de Natal e {story_count} Stories renderizados.")


if __name__ == "__main__":
    main()
