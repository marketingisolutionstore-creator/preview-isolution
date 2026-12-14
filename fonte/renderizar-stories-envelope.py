"""Diagrama os dois Stories de produto de 10/12 sobre as fotos recuperadas."""

from pathlib import Path
from runpy import run_path

from PIL import Image, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parents[1]
STYLE = run_path(str(Path(__file__).with_name("diagramar.py")))
SIZE = (1080, 1920)


def render(index, title, description, ink, accent, call=""):
    source = ROOT / "midia" / f"P14-capa-notebook-story-{index}.png"
    with Image.open(source) as photo:
        art = ImageOps.fit(photo.convert("RGB"), SIZE, Image.Resampling.LANCZOS)

    draw = ImageDraw.Draw(art)
    lines = STYLE["lines"]
    lines(draw, "CAPA ENVELOPE IWILL", 231, 34, ink, bold=True)
    y = lines(draw, title, 307, 76, ink, bold=True, spacing=82)
    STYLE["divider"](draw, y + 32, accent, length=82)
    y = lines(draw, description, y + 75, 43, ink, spacing=55)
    if call:
        lines(draw, call, y + 36, 34, accent, bold=True, spacing=46)

    filename = f"2026-12-10-envelope-{index}.png"
    art.save(ROOT / "artes" / filename, compress_level=5)


if __name__ == "__main__":
    render(1, "Pronta para\nlevar.", "Ajuda a proteger o notebook\nde arranhões e poeira\ndurante o transporte.", "#302119", "#8A4F24")
    render(2, "Até 16\npolegadas.", "Para notebooks e tablets compatíveis.\nConfira as medidas e a espessura\ncom a @isolution.", "#FFF6E9", "#FFDEB1",
           "Toque no link e fale com a gente\nno WhatsApp.")
